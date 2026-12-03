// Alertes à la réception (§5 bis) : son et/ou vibration selon le canal ;
// les PINGS ont leur propre réglage et un son distinct ; les URGENCES
// sonnent et vibrent toujours (vibration longue + alarme).
// Sons synthétisés (Web Audio) : aucun fichier à télécharger.
import { alertConf } from './prefs.js';

let ctx = null;

/** Le navigateur exige un geste de l'utilisateur pour activer le son. */
export function unlockAudio() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* pas de Web Audio */ }
}
document.addEventListener('pointerdown', unlockAudio, { once: false, passive: true });

/** Joue une suite de notes : [[fréquence Hz (0 = silence), durée s], …] */
function beeps(seq, volume = 0.25, type = 'square', gap = 0.04) {
  if (!ctx) return;
  let t = ctx.currentTime;
  for (const [freq, dur] of seq) {
    if (freq) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
    }
    t += dur + gap;
  }
}

/** Souffle radio (bruit blanc filtré) suivi d'un bip de fin d'émission. */
function squelch() {
  if (!ctx) return;
  const len = 0.18;
  const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  src.buffer = buf;
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  gain.gain.value = 0.35;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
  setTimeout(() => beeps([[1200, 0.07]], 0.2, 'sine'), 200);
}

/** Sonneries au choix (par canal et pour les directs / pings). */
export const RINGTONES = {
  bip: { label: 'Bip', play: () => beeps([[880, 0.08]]) },
  double: { label: 'Double bip', play: () => beeps([[880, 0.07], [880, 0.07]], 0.25, 'square', 0.07) },
  ping: { label: 'Ping', play: () => beeps([[1320, 0.08], [1760, 0.12]]) },
  carillon: { label: 'Carillon', play: () => beeps([[523, 0.18], [659, 0.18], [784, 0.3]], 0.3, 'sine', 0.01) },
  radio: { label: 'Radio', play: squelch },
  morse: { label: 'Morse R', play: () => beeps([[750, 0.07], [750, 0.21], [750, 0.07]], 0.22, 'sine', 0.07) },
  sonar: { label: 'Sonar', play: () => beeps([[1046, 0.6]], 0.35, 'sine') },
  grave: { label: 'Grave', play: () => beeps([[330, 0.14], [262, 0.2]], 0.35, 'triangle') },
  trille: { label: 'Trille', play: () => beeps([[1568, 0.04], [1760, 0.04], [1568, 0.04], [1760, 0.04], [1568, 0.04]], 0.18, 'square', 0.01) },
  aucun: { label: 'Aucune', play: () => {} },
};

/** Motifs de vibration au choix. */
export const VIBRATIONS = {
  courte: { label: 'Courte', pattern: [120] },
  double: { label: 'Double', pattern: [120, 80, 120] },
  longue: { label: 'Longue', pattern: [500] },
  triple: { label: 'Triple', pattern: [80, 60, 80, 60, 80] },
  morse: { label: 'Morse R', pattern: [100, 80, 300, 80, 100] },
  pulsation: { label: 'Pulsation', pattern: [200, 100, 200, 100, 200, 100, 200] },
  aucune: { label: 'Aucune', pattern: null },
};

export const SOUNDS = {
  message: () => RINGTONES.bip.play(),
  ping: () => RINGTONES.ping.play(),
  urgence: () => beeps([[988, 0.25], [659, 0.25], [988, 0.25], [659, 0.25], [988, 0.25], [659, 0.4]], 0.4),
};

/** Essai d'une sonnerie / d'une vibration (écran des réglages). */
export function preview({ son, vib }) {
  unlockAudio();
  if (son) RINGTONES[son]?.play();
  if (vib && VIBRATIONS[vib]?.pattern) navigator.vibrate?.(VIBRATIONS[vib].pattern);
}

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
  const ping = isPing(msg, player);
  const { son, vib } = alertConf(ping ? 'ping' : key);
  if (son === 'aucun' && vib === 'aucune') return 'silence';
  const pattern = VIBRATIONS[vib]?.pattern;
  if (pattern) navigator.vibrate?.(pattern);
  (RINGTONES[son] ?? RINGTONES.bip).play();
  return ping ? 'ping' : 'message';
}
