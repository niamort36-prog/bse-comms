// Transport « Réseau mobile (4G/5G) » : envoi / réception via Supabase.
// Interface commune à tous les transports (§9 bis) :
//   send(row) → Promise · onMessage(cb) · onStatus(cb) · status · start() · stop()
// Le reste de l'app ne sait pas quel transport est utilisé (LoRa en phase 6).
import { supabase } from '../lib/supabase.js';

export function createSupabaseTransport(gameId) {
  const messageListeners = new Set();
  const statusListeners = new Set();
  let channel = null;
  let lastSeen = null; // horodatage du dernier message reçu (rattrapage)

  const transport = {
    status: 'down', // ok | down

    /** Envoie un message (ligne de la table messages, id généré côté client). */
    async send(row) {
      const { error } = await supabase.from('messages').insert(row);
      // Doublon d'id = message déjà reçu par le serveur (renvoi après coupure) : succès
      if (error && error.code !== '23505') throw new Error(error.message);
    },

    onMessage(cb) {
      messageListeners.add(cb);
      return () => messageListeners.delete(cb);
    },

    onStatus(cb) {
      statusListeners.add(cb);
      return () => statusListeners.delete(cb);
    },

    /** Charge l'historique puis s'abonne au temps réel. */
    async start(limit = 300) {
      const { data, error } = await supabase.from('messages').select('*')
        .eq('game_id', gameId).order('created_at', { ascending: false }).limit(limit);
      if (error) throw new Error(error.message);
      data.reverse().forEach(emit);
      subscribe();
    },

    stop() {
      if (channel) supabase.removeChannel(channel);
      channel = null;
    },
  };

  function emit(msg) {
    if (!lastSeen || Date.parse(msg.created_at) > Date.parse(lastSeen)) lastSeen = msg.created_at;
    messageListeners.forEach((cb) => cb(msg));
  }

  function setStatus(s) {
    transport.status = s;
    statusListeners.forEach((cb) => cb(s));
  }

  /** Rattrape les messages manqués pendant une coupure. */
  async function catchUp() {
    if (!lastSeen) return;
    const { data } = await supabase.from('messages').select('*')
      .eq('game_id', gameId).gt('created_at', lastSeen).order('created_at');
    data?.forEach(emit);
  }

  function subscribe() {
    // La RLS s'applique au temps réel : on ne reçoit que ce qu'on a le droit de lire
    channel = supabase.channel(`game-${gameId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `game_id=eq.${gameId}` },
        (payload) => emit(payload.new))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `game_id=eq.${gameId}` },
        (payload) => emit(payload.new))
      .subscribe((state) => {
        if (state === 'SUBSCRIBED') {
          setStatus('ok');
          catchUp();
        } else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT' || state === 'CLOSED') {
          setStatus('down');
        }
      });
  }

  // Retour au premier plan / du réseau : rattrapage (le client Realtime se reconnecte seul)
  window.addEventListener('online', catchUp);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') catchUp();
  });

  return transport;
}
