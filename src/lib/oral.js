// Texte « radio » destiné à la synthèse vocale (§5 ter) — pur JS, testé.
// « Alpha de Zulu 2. SITREP. En mouvement vers Objectif. E.T.A. 10 minutes. … »
// Le code du message n'est JAMAIS lu.

const CARDINAUX = {
  N: 'nord', NE: 'nord-est', E: 'est', SE: 'sud-est', S: 'sud', SO: 'sud-ouest', O: 'ouest', NO: 'nord-ouest',
};
const CATEGORIES_ORAL = { SITREP: 'Sitrep', RENS: 'Rens', ORDRE: 'Ordre', 'REQUÊTE': 'Requête', URGENCE: 'Urgence', CUSTOM: 'Message', 'RÉPONSE': 'Réponse' };

/** « ZULU-2 » → « Zulu 2 » (évite que la voix épelle les majuscules). */
export function oralCallsign(cs) {
  return String(cs ?? '')
    .split(/[-_\s]+/)
    .map((w) => (/^\d+$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(' ');
}

/** Développe les abréviations d'un texte de message. */
export function expandAbbreviations(text) {
  return String(text ?? '')
    .replace(/\((N|NE|E|SE|S|SO|O|NO)\)/g, (_, c) => CARDINAUX[c])
    .replace(/(\d+)\s?°/g, '$1 degrés')
    // (?![\wÀ-ÿ]) : fin de mot, lettres accentuées comprises (« \b » les ignore)
    .replace(/(\d+)\s?mn(?![\wÀ-ÿ])/g, '$1 minutes')
    .replace(/(\d+)-(\d+)\s?m(?![\wÀ-ÿ])/g, '$1 à $2 mètres')
    .replace(/(\d+)\s?m(?![\wÀ-ÿ])/g, '$1 mètres')
    .replace(/(\d+)\s?%/g, '$1 pour cent')
    .replace(/(\d+)\s?pax\b/g, '$1 personnes')
    .replace(/\bETA\b/g, 'E.T.A.')
    .replace(/\bRAS\b/g, 'R.A.S.')
    .replace(/\bHRP\b/g, 'H.R.P.')
    .replace(/\bFOB\b/g, 'F.O.B.')
    .replace(/\b([A-L])(\d{1,2})\b/g, '$1 $2') // grille : « B3 » → « B 3 »
    .replace(/\s*,\s*/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Phrase complète à lire.
 * @param {{dest:string, from:string, category:string, text:string}} parts
 */
export function oralMessage({ dest, from, category, text }) {
  const cat = CATEGORIES_ORAL[category] ?? category;
  const body = expandAbbreviations(text).replace(/\.?$/, '.');
  return `${oralCallsign(dest)} de ${oralCallsign(from)}. ${cat}. ${body}`;
}
