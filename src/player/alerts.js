// Alertes à la réception (§5 bis) : son et/ou vibration selon le canal ;
// les PINGS ont leur propre réglage et un son distinct ; les URGENCES
// sonnent et vibrent toujours (vibration longue + alarme).
// Sons synthétisés (Web Audio) : aucun fichier à télécharger.
import { getPrefs } from './prefs.js';

let ctx = null;

/** Le navigateur exige un geste de l'utilisateur pour activer le son. */
export function unlockAudio() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* pas de Web Audio */ }
}
document.addEventListener('pointerdown', unlockAudio, { once: false, passive: true });

/** Joue une suite de bips : [[fréquence Hz, durée s], …] */
function beeps(seq, volume = 0.25) {
  if (!ctx) return;
  let t = ctx.currentTime;
  for (const [freq, dur] of seq) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
    t += dur + 0.04;
  }
}

export const SOUNDS = {
  message: () => beeps([[880, 0.08]]),
  ping: () => beeps([[1320, 0.08], [1760, 0.12]]),
  urgence: () => beeps([[988, 0.25], [659, 0.25], [988, 0.25], [659, 0.25], [988, 0.25], [659, 0.4]], 0.4),
};

/** Le message me vise-t-il directement ? (direct, ou mon indicatif dans le texte) */
export function isPing(msg, player) {
  if (msg.recipient_player_id === player.playerId) return true;
  const cs = player.callsign?.toUpperCase();
  return Boolean(cs && msg.text?.toUpperCase().includes(cs));
}

/**
 * Déclenche l'alerte d'un message reçu en direct.
 * @param {string} key clé de conversation ('c:<canal>' ou 'd:<joueur>')
 */
export function alertFor(msg, key, player) {
  if (msg.priority === 'urgent' || msg.category === 5) {
    navigator.vibrate?.([600, 200, 600, 200, 600]);
    SOUNDS.urgence();
    return 'urgence';
  }
  const prefs = getPrefs();
  const ping = isPing(msg, player);
  const mode = ping ? prefs.ping : (prefs.alerts[key] ?? 'son');
  if (mode === 'silence') return 'silence';
  navigator.vibrate?.(ping ? [120, 80, 120] : 120);
  if (mode === 'son') (ping ? SOUNDS.ping : SOUNDS.message)();
  return ping ? 'ping' : 'message';
}
