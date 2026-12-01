// État de la liaison (indicateur permanent de la barre latérale, §5 bis).
// vert = connecté · orange = file d'attente · rouge = aucune liaison
import { getSettings } from './settings.js';

const listeners = new Set();
let pending = 0; // messages en file d'attente (alimenté en phase 5)

/** true si iOS/iPadOS (Safari ne gère pas Web Bluetooth → LoRa impossible). */
export const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** LoRa disponible sur ce navigateur ? (Web Bluetooth ou Web Serial) */
export const loraSupported = !isIOS && ('bluetooth' in navigator || 'serial' in navigator);

/** Type de réseau fourni par navigator.connection (Chrome Android), sinon null. */
export function networkType() {
  const c = navigator.connection;
  return c?.effectiveType ? c.effectiveType.toUpperCase() : null;
}

/** @returns {{mode:'mobile'|'lora', level:'ok'|'queue'|'down', label:string, detail:string}} */
export function linkStatus() {
  const mode = getSettings().transport;
  if (mode === 'lora') {
    // Le transport LoRa arrive en phase 6 : pas encore de liaison
    return { mode, level: 'down', label: 'LoRa', detail: 'Boîtier non appairé (bientôt disponible)' };
  }
  if (!navigator.onLine) return { mode, level: 'down', label: 'Hors ligne', detail: 'Aucune connexion Internet' };
  if (pending > 0) return { mode, level: 'queue', label: `${pending} en attente`, detail: 'Envoi en cours' };
  const type = networkType();
  return { mode, level: 'ok', label: type || 'En ligne', detail: type ? `Réseau ${type}` : 'Connecté' };
}

export function setPending(n) {
  pending = n;
  notify();
}

export function onLinkChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function notify() {
  const s = linkStatus();
  listeners.forEach((cb) => cb(s));
}

window.addEventListener('online', notify);
window.addEventListener('offline', notify);
navigator.connection?.addEventListener?.('change', notify);
export { notify as refreshLink };
