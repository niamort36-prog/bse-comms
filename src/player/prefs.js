// Préférences propres au joueur dans sa partie (localStorage, par joueur) :
// ordre / masquage des onglets, alertes par canal et ping, lecture vocale.
import { getPlayer } from './session.js';

const DEFAULTS = {
  order: [],          // ids de canaux dans l'ordre choisi ('directs' inclus)
  hidden: [],         // ids de canaux masqués (ils reçoivent quand même)
  alerts: {},         // clé de conversation → 'son' | 'vibration' | 'silence'
  ping: 'son',        // alerte des pings (prioritaire sur le canal)
  tts: 'off',         // off | pings | canaux | tout
  ttsChannels: [],    // canaux lus en mode « canaux »
  ttsRate: 1,         // vitesse de lecture
  split: false,       // vue combinée : directs affichés à côté du canal
};

const key = () => `bse.prefs.${getPlayer()?.playerId ?? 'none'}`;

export function getPrefs() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(key()) || '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function setPref(name, value) {
  const p = getPrefs();
  p[name] = value;
  localStorage.setItem(key(), JSON.stringify(p));
}

/** Trie et filtre les canaux selon les préférences (onglets). */
export function orderedChannels(channels, { includeHidden = false } = {}) {
  const { order, hidden } = getPrefs();
  const rank = (id) => {
    const i = order.indexOf(id);
    return i === -1 ? 1000 : i;
  };
  return [...channels]
    .filter((c) => includeHidden || !hidden.includes(c.id))
    .sort((a, b) => rank(a.id) - rank(b.id));
}
