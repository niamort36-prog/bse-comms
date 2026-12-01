// État des messages côté joueur : canaux, joueurs, messages, non-lus.
// Une seule instance par partie, partagée par les écrans.
import { supabase } from '../lib/supabase.js';
import { createSupabaseTransport } from '../transport/supabase.js';
import { setPending } from '../lib/link.js';

const READ_KEY = 'bse.read';

let store = null;

/** Horodatage numérique d'un message (heure serveur, sinon heure de composition). */
const ts = (m) => Date.parse(m.created_at || m.client_created_at);

/** Clé de conversation : 'c:<canal>' ou 'd:<autre joueur>' pour les directs. */
export function convKey(msg, myId) {
  if (msg.channel_id) return `c:${msg.channel_id}`;
  return `d:${msg.sender_player_id === myId ? msg.recipient_player_id : msg.sender_player_id}`;
}

export function getStore(player) {
  if (store?.player.playerId === player.playerId) return store;
  store?.transport.stop();
  store = createStore(player);
  return store;
}

function createStore(player) {
  const me = player.playerId;
  const transport = createSupabaseTransport(player.gameId);
  const messages = new Map(); // id → message (+ _status local : pending | error)
  const listeners = new Set();
  let lastRead = {};
  try { lastRead = JSON.parse(localStorage.getItem(`${READ_KEY}.${me}`) || '{}'); } catch { /* vide */ }

  const s = {
    player,
    transport,
    channels: [],
    players: [],
    channelsById: {},
    playersById: {},
    squadsById: {},
    squads: [],       // escouades de la faction (étape UNITÉ)
    library: [],      // vocabulaire Custom visible par la faction
    grid: { cols: 'ABCDEFGH', rows: 8 }, // grille du terrain
    ready: null,

    /** Messages d'une conversation, du plus ancien au plus récent. */
    list(key) {
      return [...messages.values()]
        .filter((m) => convKey(m, me) === key)
        .sort((a, b) => ts(a) - ts(b));
    },

    unread(key) {
      const since = Date.parse(lastRead[key] || 0);
      let n = 0;
      for (const m of messages.values()) {
        if (m.sender_player_id !== me && ts(m) > since && convKey(m, me) === key) n++;
      }
      return n;
    },

    /** Non-lus de tous les messages directs (y compris d'un joueur arrivé depuis). */
    unreadDirects() {
      const keys = new Set();
      for (const m of messages.values()) if (m.recipient_player_id) keys.add(convKey(m, me));
      return [...keys].reduce((n, k) => n + s.unread(k), 0);
    },

    markRead(key) {
      lastRead[key] = new Date().toISOString();
      localStorage.setItem(`${READ_KEY}.${me}`, JSON.stringify(lastRead));
    },

    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },

    /**
     * Envoie un message. `target` = { channelId } ou { playerId }.
     * `content` = { category, code, segments, text, certainty?, priority?, grid? }
     */
    async send(target, content) {
      const row = {
        id: crypto.randomUUID(),
        game_id: player.gameId,
        faction_id: player.factionId,
        channel_id: target.channelId ?? null,
        recipient_player_id: target.playerId ?? null,
        sender_player_id: me,
        sender_callsign: player.callsign,
        category: content.category,
        code: content.code,
        segments: content.segments ?? [],
        text: content.text,
        certainty: content.certainty ?? null,
        priority: content.priority ?? 'normal',
        grid: content.grid ?? null,
        reply_to: content.replyTo ?? null,
        client_created_at: new Date().toISOString(),
      };
      put({ ...row, _status: 'pending' });
      updatePending();
      try {
        await transport.send(row);
        const current = messages.get(row.id);
        if (current?._status === 'pending') put({ ...current, _status: 'sent' });
      } catch (err) {
        put({ ...messages.get(row.id), _status: 'error', _error: err.message });
        throw err;
      } finally {
        updatePending();
      }
    },

    /** Renvoie un message en erreur (même id : pas de doublon). */
    async retry(id) {
      const { _status, _error, created_at, ...row } = messages.get(id);
      put({ ...row, _status: 'pending' });
      updatePending();
      try {
        await transport.send(row);
        put({ ...messages.get(id), _status: 'sent' });
      } catch (err) {
        put({ ...messages.get(id), _status: 'error', _error: err.message });
      } finally {
        updatePending();
      }
    },
  };

  function put(msg) {
    messages.set(msg.id, msg);
    listeners.forEach((cb) => cb(msg));
  }

  function updatePending() {
    setPending([...messages.values()].filter((m) => m._status === 'pending').length);
  }

  // Message venant du serveur : remplace la version locale (statut confirmé).
  // Émetteur inconnu (arrivé après le chargement) : on recharge la liste des joueurs.
  transport.onMessage((msg) => {
    if (msg.sender_player_id !== me && !s.playersById[msg.sender_player_id]) {
      refreshPlayers(s).then(() => put({ ...messages.get(msg.id) }));
    }
    put({ ...msg, _status: 'sent' });
  });

  s.ready = (async () => {
    const [{ data: channels, error: e1 }, { data: players, error: e2 }, { data: squads }] = await Promise.all([
      supabase.from('channels').select('*').eq('game_id', player.gameId).order('sort').order('name'),
      supabase.from('players').select('id, callsign, squad_id, faction_id, role, last_seen, kicked')
        .eq('game_id', player.gameId).eq('kicked', false).order('callsign'),
      supabase.from('squads').select('id, name, sort, faction_id').eq('game_id', player.gameId),
    ]);
    s.squadsById = Object.fromEntries((squads || []).map((q) => [q.id, q]));
    s.squads = (squads || []).filter((q) => !player.factionId || q.faction_id === player.factionId);
    // Vocabulaire Custom (filtré par faction par la RLS) et grille du terrain
    const [{ data: library }, { data: game }] = await Promise.all([
      supabase.from('game_library').select('*').eq('game_id', player.gameId),
      supabase.from('games').select('grid_cols, grid_rows').eq('id', player.gameId).maybeSingle(),
    ]);
    s.library = library || [];
    if (game) s.grid = { cols: game.grid_cols, rows: game.grid_rows };
    if (e1 || e2) throw new Error((e1 || e2).message);
    s.channels = channels;
    s.players = players.filter((p) => p.id !== me);
    s.channelsById = Object.fromEntries(channels.map((c) => [c.id, c]));
    s.playersById = Object.fromEntries(players.map((p) => [p.id, p]));
    await transport.start();
    // Présence : signal toutes les minutes tant que l'app est ouverte
    supabase.rpc('touch_player', { p_game: player.gameId });
    setInterval(() => {
      if (document.visibilityState === 'visible') supabase.rpc('touch_player', { p_game: player.gameId });
    }, 60_000);
  })();

  return s;
}

/** Recharge la liste des joueurs (nouveaux arrivants pour les Directs). */
export async function refreshPlayers(s) {
  const { data } = await supabase.from('players').select('id, callsign, squad_id, faction_id, role, last_seen, kicked')
    .eq('game_id', s.player.gameId).eq('kicked', false).order('callsign');
  if (!data) return;
  s.players = data.filter((p) => p.id !== s.player.playerId);
  s.playersById = Object.fromEntries(data.map((p) => [p.id, p]));
}
