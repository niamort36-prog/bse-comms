// Session joueur : conservée en localStorage + session anonyme Supabase.
// En rouvrant l'app, le joueur revient directement dans sa partie.
import { supabase } from '../lib/supabase.js';

const KEY = 'bse.player';

/** @returns {null | {gameId, gameName, playerId, callsign, role, factionId, factionName, factionColor, squadId, squadName}} */
export function getPlayer() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

function savePlayer(p) {
  localStorage.setItem(KEY, JSON.stringify(p));
}

/** Garantit une session Supabase anonyme (création au premier lancement). */
export async function ensureAnonymousSession() {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;
  const { data: signed, error } = await supabase.auth.signInAnonymously();
  if (error) {
    if (error.code === 'anonymous_provider_disabled') {
      throw new Error("Connexion anonyme désactivée côté serveur : l'organisateur doit l'activer dans Supabase.");
    }
    throw new Error(error.message);
  }
  return signed.session;
}

/** Infos d'un code QR (partie, faction, escouades) avant inscription. */
export async function previewCode(code) {
  await ensureAnonymousSession();
  const { data, error } = await supabase.rpc('preview_join', { p_code: code });
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Code inconnu ou révoqué.');
  return data;
}

/** Inscription dans la partie ; mémorise la session localement. */
export async function joinGame(code, callsign, squad, preview) {
  const { data, error } = await supabase.rpc('join_game', {
    p_code: code, p_callsign: callsign, p_squad_id: squad?.id ?? null,
  });
  if (error) throw new Error(error.message);
  const player = {
    gameId: data.game_id,
    gameName: preview.game.name,
    playerId: data.id,
    callsign: data.callsign,
    role: data.role,
    factionId: data.faction_id,
    factionName: preview.faction?.name ?? 'ORGA',
    factionColor: preview.faction?.color ?? '#111111',
    squadId: data.squad_id,
    squadName: squad?.name ?? null,
  };
  savePlayer(player);
  return player;
}

/**
 * Vérifie au lancement que le joueur existe toujours (non expulsé, partie
 * non supprimée). Hors ligne, on garde la session locale.
 * @returns {Promise<'ok'|'gone'|'offline'>}
 */
export async function verifyPlayer(player) {
  if (!navigator.onLine) return 'offline';
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return 'gone';
  const { data, error } = await supabase.from('players')
    .select('id, kicked, callsign, squad_id').eq('id', player.playerId).maybeSingle();
  if (error) return 'offline';
  if (!data || data.kicked) return 'gone';
  supabase.rpc('touch_player', { p_game: player.gameId }); // présence (sans attendre)
  return 'ok';
}

/** « Quitter la partie » : oublie la session locale et la session anonyme. */
export async function leaveGame() {
  localStorage.removeItem(KEY);
  await supabase.auth.signOut();
}
