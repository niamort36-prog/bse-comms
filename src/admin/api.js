// Accès aux données côté ADMIN. Toutes les requêtes passent par la RLS :
// l'organisateur ne voit et ne modifie que les parties qu'il a créées.
import { supabase } from '../lib/supabase.js';
import { nextNatoNames } from '../lib/nato.js';

/** Lève l'erreur Supabase éventuelle, sinon renvoie les données. */
function check({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

/** Clé aléatoire (base64, 16 octets) pour le futur canal Meshtastic (phase 6). */
function newLoraKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

// ---------------------------------------------------------------- Auth
export const auth = {
  session: async () => (await supabase.auth.getSession()).data.session,
  login: async (email, password) =>
    check(await supabase.auth.signInWithPassword({ email, password })),
  logout: () => supabase.auth.signOut(),
};

// ---------------------------------------------------------------- Parties
export async function listGames() {
  return check(await supabase.from('games').select('*').order('created_at', { ascending: false }));
}

export async function getGame(id) {
  return check(await supabase.from('games').select('*').eq('id', id).single());
}

/** Crée une partie avec son canal ORGA et son QR ORGA. */
export async function createGame(fields) {
  const game = check(await supabase.from('games').insert(fields).select().single());
  check(await supabase.from('channels').insert([
    { game_id: game.id, type: 'orga', name: 'ORGA' },
    { game_id: game.id, type: 'marshal', name: 'MARSHAL' }, // commun à toutes les factions
  ]));
  check(await supabase.from('join_codes').insert({ game_id: game.id, faction_id: null }));
  return game;
}

export async function updateGame(id, fields) {
  return check(await supabase.from('games').update(fields).eq('id', id).select().single());
}

export async function deleteGame(id) {
  check(await supabase.from('games').delete().eq('id', id));
}

/**
 * Duplique une partie complète (factions, escouades, canaux, accès d'escouade,
 * vocabulaire Custom). Les joueurs et messages ne sont pas copiés ;
 * de nouveaux codes QR sont générés.
 */
export async function duplicateGame(id) {
  const src = await getFullGame(id);
  const { id: _id, created_at, owner_id, ...gameFields } = src.game;
  const game = await createGame({ ...gameFields, name: `${src.game.name} (copie)`, status: 'preparation', archived: false });

  const factionMap = {};
  for (const f of src.factions) {
    const nf = await createFaction(game.id, { name: f.name, color: f.color, callsign: f.callsign, sort: f.sort });
    factionMap[f.id] = nf.id;
  }
  const squadMap = {};
  for (const s of src.squads) {
    const ns = check(await supabase.from('squads')
      .insert({ game_id: game.id, faction_id: factionMap[s.faction_id], name: s.name, sort: s.sort })
      .select().single());
    squadMap[s.id] = ns.id;
  }
  const channelMap = {};
  for (const c of src.channels.filter((c) => c.type !== 'orga' && c.type !== 'marshal')) {
    const nc = check(await supabase.from('channels').insert({
      game_id: game.id, type: c.type, name: c.name, sort: c.sort,
      faction_id: factionMap[c.faction_id], squad_id: c.squad_id ? squadMap[c.squad_id] : null,
    }).select().single());
    channelMap[c.id] = nc.id;
  }
  // Seuls les accès par escouade sont copiés (les joueurs changent d'une partie à l'autre)
  const members = src.members.filter((m) => m.squad_id && channelMap[m.channel_id]);
  if (members.length) {
    check(await supabase.from('channel_members').insert(
      members.map((m) => ({ channel_id: channelMap[m.channel_id], squad_id: squadMap[m.squad_id] }))));
  }
  if (src.library.length) {
    check(await supabase.from('game_library').insert(src.library.map((l) => ({
      game_id: game.id, type: l.type, num: l.num, label: l.label, text: l.text, grid: l.grid,
      branches: l.branches,
      faction_ids: l.faction_ids ? l.faction_ids.map((fid) => factionMap[fid]).filter(Boolean) : null,
    }))));
  }
  return game;
}

/** Charge toutes les données d'une partie en parallèle. */
export async function getFullGame(id) {
  const [game, factions, squads, channels, codes, library, players] = await Promise.all([
    getGame(id),
    supabase.from('factions').select('*').eq('game_id', id).order('sort').order('created_at').then(check),
    supabase.from('squads').select('*').eq('game_id', id).order('sort').order('name').then(check),
    supabase.from('channels').select('*').eq('game_id', id).order('sort').order('name').then(check),
    supabase.from('join_codes').select('*').eq('game_id', id).then(check),
    supabase.from('game_library').select('*').eq('game_id', id).order('type').order('num').then(check),
    supabase.from('players').select('*').eq('game_id', id).order('callsign').then(check),
  ]);
  const channelIds = channels.map((c) => c.id);
  const members = channelIds.length
    ? check(await supabase.from('channel_members').select('*').in('channel_id', channelIds))
    : [];
  return { game, factions, squads, channels, codes, library, players, members };
}

// ---------------------------------------------------------------- Factions
/** Crée une faction et son QR de connexion. */
export async function createFaction(gameId, fields) {
  const faction = check(await supabase.from('factions').insert({ game_id: gameId, ...fields }).select().single());
  check(await supabase.from('join_codes').insert({ game_id: gameId, faction_id: faction.id, lora_key: newLoraKey() }));
  return faction;
}

export async function updateFaction(id, fields) {
  check(await supabase.from('factions').update(fields).eq('id', id));
}

export async function deleteFaction(id) {
  check(await supabase.from('factions').delete().eq('id', id));
}

/**
 * « Générer les canaux » : crée le Canal Faction s'il manque, puis `count`
 * nouvelles escouades (noms OTAN suivants), chacune avec son canal.
 */
export async function generateChannels(gameId, faction, existingSquads, count) {
  const { data: fc } = await supabase.from('channels').select('id')
    .eq('faction_id', faction.id).eq('type', 'faction').maybeSingle();
  if (!fc) {
    check(await supabase.from('channels').insert({
      game_id: gameId, faction_id: faction.id, type: 'faction', name: 'Canal Faction', sort: 0,
    }));
  }
  const names = nextNatoNames(existingSquads.map((s) => s.name), count);
  let sort = existingSquads.reduce((m, s) => Math.max(m, s.sort), 0);
  for (const name of names) {
    sort += 1;
    await addSquad(gameId, faction.id, name, sort);
  }
}

export async function addSquad(gameId, factionId, name, sort = 0) {
  const squad = check(await supabase.from('squads')
    .insert({ game_id: gameId, faction_id: factionId, name, sort }).select().single());
  check(await supabase.from('channels').insert({
    game_id: gameId, faction_id: factionId, squad_id: squad.id, type: 'squad', name, sort: 10 + sort,
  }));
  return squad;
}

/** Renomme une escouade et son canal d'escouade. */
export async function renameSquad(squadId, name) {
  check(await supabase.from('squads').update({ name }).eq('id', squadId));
  check(await supabase.from('channels').update({ name }).eq('squad_id', squadId).eq('type', 'squad'));
}

export async function deleteSquad(squadId) {
  check(await supabase.from('squads').delete().eq('id', squadId)); // canal supprimé en cascade
}

export async function addExtraChannel(gameId, factionId, name) {
  check(await supabase.from('channels').insert({
    game_id: gameId, faction_id: factionId, type: 'extra', name, sort: 100,
  }));
}

export async function renameChannel(id, name) {
  check(await supabase.from('channels').update({ name }).eq('id', id));
}

export async function deleteChannel(id) {
  check(await supabase.from('channels').delete().eq('id', id));
}

/** Remplace la liste des accès supplémentaires d'un canal. */
export async function setChannelMembers(channelId, squadIds, playerIds) {
  check(await supabase.from('channel_members').delete().eq('channel_id', channelId));
  const rows = [
    ...squadIds.map((squad_id) => ({ channel_id: channelId, squad_id })),
    ...playerIds.map((player_id) => ({ channel_id: channelId, player_id })),
  ];
  if (rows.length) check(await supabase.from('channel_members').insert(rows));
}

// ---------------------------------------------------------------- Codes QR
/** Régénère un code : l'ancien cesse immédiatement de fonctionner. */
export async function regenerateCode(code) {
  check(await supabase.from('join_codes').delete().eq('id', code.id));
  return check(await supabase.from('join_codes').insert({
    game_id: code.game_id, faction_id: code.faction_id, lora_key: code.faction_id ? newLoraKey() : null,
  }).select().single());
}

export async function setCodeRevoked(id, revoked) {
  check(await supabase.from('join_codes').update({ revoked }).eq('id', id));
}

// ---------------------------------------------------------------- Custom
export async function saveLibraryEntry(gameId, entry, existing) {
  const { id, ...fields } = entry;
  if (id) {
    check(await supabase.from('game_library').update(fields).eq('id', id));
  } else {
    // n stable : max + 1 pour ce type, jamais réutilisé tant que l'entrée existe
    const num = existing.filter((e) => e.type === fields.type).reduce((m, e) => Math.max(m, e.num), 0) + 1;
    check(await supabase.from('game_library').insert({ game_id: gameId, num, ...fields }));
  }
}

export async function deleteLibraryEntry(id) {
  check(await supabase.from('game_library').delete().eq('id', id));
}

// ---------------------------------------------------------------- Joueurs
/** Modifie un joueur (équipe, escouade, expulsion). La RLS réserve cela à l'organisateur. */
export async function updatePlayer(id, fields) {
  check(await supabase.from('players').update(fields).eq('id', id));
}
