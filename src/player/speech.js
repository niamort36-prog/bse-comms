// Lecture vocale des messages (Web Speech API, voix française, sans service externe).
// File de lecture : un message après l'autre ; les URGENCES passent devant.
import { getPrefs } from './prefs.js';

const queue = [];
let speaking = false;
const listeners = new Set();

export const speechSupported = 'speechSynthesis' in window;

/** Voix française si disponible. */
function frenchVoice() {
  const voices = speechSynthesis.getVoices();
  return voices.find((v) => v.lang === 'fr-FR') || voices.find((v) => v.lang?.startsWith('fr')) || null;
}

/** Abonnement à l'état « en cours de lecture » (bouton Stop). */
export function onSpeaking(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
const notify = () => listeners.forEach((cb) => cb(speaking || queue.length > 0));

/** Ajoute une phrase à la file. urgent = passe devant. */
export function speak(text, { urgent = false } = {}) {
  if (!speechSupported || !text) return;
  if (urgent) queue.unshift(text);
  else queue.push(text);
  next();
}

function next() {
  if (speaking || !queue.length) return notify();
  const u = new SpeechSynthesisUtterance(queue.shift());
  u.lang = 'fr-FR';
  u.voice = frenchVoice();
  u.rate = getPrefs().ttsRate;
  speaking = true;
  notify();
  u.onend = u.onerror = () => {
    speaking = false;
    next();
  };
  speechSynthesis.speak(u);
}

/** Bouton Stop : vide la file et coupe la lecture en cours. */
export function stopSpeaking() {
  queue.length = 0;
  speaking = false;
  if (speechSupported) speechSynthesis.cancel();
  notify();
}

/**
 * Faut-il lire ce message reçu en direct ?
 * Modes : off · pings (pings + urgences) · canaux (+ canaux cochés) · tout
 */
export function shouldSpeak(msg, key, ping) {
  const { tts, ttsChannels } = getPrefs();
  if (tts === 'off') return false;
  if (msg.priority === 'urgent' || msg.category === 5 || ping) return true;
  if (tts === 'tout') return true;
  return tts === 'canaux' && ttsChannels.includes(key);
}

// iOS / Chrome : la liste des voix arrive de façon asynchrone
if (speechSupported) speechSynthesis.onvoiceschanged = () => {};
