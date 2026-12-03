// État des messages côté joueur : canaux, joueurs, messages, non-lus.
// Une seule instance par partie, partagée par les écrans.
import { supabase } from '../lib/supabase.js';
import { notifyRecipients } from './push.js';
import { createSupabaseTransport } from '../transport/supabase.js';
import { setPending } from '../lib/link.js';
import { verifyPlayer, getPlayer } from './session.js';

const READ_KEY = 'bse.read';

let store = null;

/** Horodatage numérique d'un message (heure serveur, sinon heure de composition). */
const ts = (m) => Date.parse(m.created_at || m.client_created_at);

/** Clé de conversation : 'c:<canal>', 'd:<autre joueur>' pour les directs, 'u:all' pour une urgence générale. */
export function convKey(msg, myId) {
  if (msg.channel_id) return `c:${msg.channel_id}`;
  if (!msg.recipient_player_id) return 'u:all';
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
     * `content` = { category, code, segments, text, certainty?, priority?, grid?, replyTo? }
     * Hors liaison, le message part en FILE D'ATTENTE locale (⏳) et sera envoyé
     * automatiquement au retour du réseau (même id : jamais de doublon).
     */
    async send(target, content) {
      const row = {
        id: content.id ?? crypto.randomUUID(),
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
      outbox.set(row.id, row);
      saveOutbox();
      put({ ...row, _status: 'pending' });
      await deliver(row);
    },

    /** Renvoie un message refusé (même id : pas de doublon). */
    retry(id) {
      const { _status, _error, created_at, ...row } = messages.get(id);
      outbox.set(id, row);
      saveOutbox();
      put({ ...row, _status: 'pending' });
      return deliver(row);
    },

    /** Messages encore en file d'attente. */
    pendingCount: () => outbox.size,

    /** Tous les messages connus (ex. réponses directes à un message d'un canal). */
    all: () => [...messages.values()],

    get: (id) => messages.get(id),

    /** URGENCES non acquittées par l'ORGA (épinglées en haut de l'écran Canaux). */
    pinnedUrgences() {
      return [...messages.values()]
        .filter((m) => (m.priority === 'urgent' || m.category === 5) && !m.acked_at && m._status !== 'error')
        .sort((a, b) => ts(a) - ts(b));
    },

    /** Acquittement d'une URGENCE (rôle ORGA ; la RLS refuse les autres). */
    async ack(id) {
      const { error } = await supabase.from('messages')
        .update({ acked_at: new Date().toISOString(), acked_by: me }).eq('id', id);
      if (error) throw new Error(error.message);
      put({ ...messages.get(id), acked_at: new Date().toISOString(), acked_by: me });
    },
  };

  // ---- File d'attente d'envoi (persistée : survit à la fermeture de l'app) ----
  const OUTBOX_KEY = `bse.outbox.${me}`;
  const outbox = new Map();
  try {
    for (const row of JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]')) outbox.set(row.id, row);
  } catch { /* vide */ }
  function saveOutbox() {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify([...outbox.values()]));
    setPending(outbox.size);
  }

  /** Tente l'envoi d'un message de la file. */
  async function deliver(row) {
    try {
      await transport.send(row);
      notifyRecipients(row.id); // alertes écran éteint des destinataires (Web Push)
      outbox.delete(row.id);
      saveOutbox();
      const current = messages.get(row.id);
      if (current?._status === 'pending') put({ ...current, _status: 'sent' });
    } catch (err) {
      if (err.network) return; // pas de liaison : reste en file (⏳), nouvel essai plus tard
      // Refus du serveur (droits…) : retiré de la file, bouton « Renvoyer »
      outbox.delete(row.id);
      saveOutbox();
      put({ ...messages.get(row.id), _status: 'error', _error: err.message });
    }
  }

  let flushing = false;
  async function flush() {
    if (flushing || !outbox.size || !navigator.onLine) return;
    flushing = true;
    for (const row of [...outbox.values()]) await deliver(row);
    flushing = false;
  }
  window.addEventListener('online', flush);
  setInterval(flush, 15_000);

  /** live = message reçu en direct (alertes, lecture vocale). */
  function put(msg, live = false) {
    messages.set(msg.id, msg);
    listeners.forEach((cb) => cb(msg, live));
  }

  // Message venant du serveur : remplace la version locale (statut confirmé).
  // Émetteur inconnu (arrivé après le chargement) : on recharge la liste des joueurs.
  transport.onMessage((msg, live) => {
    if (msg.sender_player_id !== me && !s.playersById[msg.sender_player_id]) {
      refreshPlayers(s).then(() => put({ ...messages.get(msg.id) }));
    }
    const isNew = !messages.has(msg.id);
    put({ ...msg, _status: 'sent' }, live && isNew && msg.sender_player_id !== me);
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
    // Messages restés en file (app fermée hors réseau) : affichés ⏳ puis renvoyés
    for (const row of outbox.values()) if (!messages.has(row.id)) put({ ...row, _status: 'pending' });
    saveOutbox();
    flush();
    // Présence : signal toutes les minutes tant que l'app est ouverte
    supabase.rpc('touch_player', { p_game: player.gameId });
    // Toutes les minutes : présence + changements faits par l'organisateur.
    // Équipe / escouade modifiée ou expulsion : on recharge l'app (nouveaux canaux, ou fin de session).
    setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      const state = await verifyPlayer(getPlayer() ?? player);
      if (state === 'changed' || state === 'gone') location.reload();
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
