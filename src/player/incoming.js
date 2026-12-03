// Réception en direct : alertes (son / vibration) et lecture vocale,
// quel que soit l'écran affiché.
import arbo from '../data/arbo.json';
import { createEngine } from '../engine/composer.js';
import { formatMessage } from '../lib/format.js';
import { oralMessage } from '../lib/oral.js';
import { convKey } from './store.js';
import { alertFor, isPing } from './alerts.js';
import { speak, shouldSpeak } from './speech.js';

let watched = null;

/** Phrase à lire pour un message (champs « oral » de arbo.json si possible). */
export function oralFor(store, msg) {
  const f = formatMessage(msg, { channelsById: store.channelsById, playersById: store.playersById, showCode: false });
  let text = msg.text;
  try {
    if (Array.isArray(msg.segments) && msg.segments.length && msg.category !== 6) {
      const engine = createEngine(arbo, { library: store.library, squads: store.squads });
      text = engine.render(msg.segments, {}, { oral: true }).text || msg.text;
    }
  } catch { /* arborescence différente : texte affiché */ }
  // Message lié à un précédent : annoncé comme une suite
  if (msg.reply_to && msg.category !== 6) text = `Suite. ${text}`;
  return oralMessage({ dest: f.dest, from: f.from, category: f.category, text });
}

/** Branche les alertes sur le store du joueur (une seule fois). */
export function watchIncoming(store) {
  if (watched === store) return;
  watched = store;
  const player = store.player;
  const alerted = new Set();
  store.onChange((msg, live) => {
    if (watched !== store || alerted.has(msg.id)) return;
    const urgentMsg = msg.priority === 'urgent' || msg.category === 5;
    // Une URGENCE récente (< 2 min) non acquittée sonne même si elle arrive avec
    // l'historique (app ouverte juste après l'envoi) : les urgences sonnent toujours.
    const recentUrgent = urgentMsg && !msg.acked_at && msg.sender_player_id !== player.playerId
      && Date.now() - Date.parse(msg.created_at) < 120_000;
    if (!live && !recentUrgent) return;
    alerted.add(msg.id);
    const key = convKey(msg, player.playerId);
    alertFor(msg, key, player);
    if (shouldSpeak(msg, key, isPing(msg, player))) speak(oralFor(store, msg), { urgent: urgentMsg });
  });
}
