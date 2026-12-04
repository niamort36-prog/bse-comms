// Mise en forme d'un message pour l'affichage (pur JS, testé).
// Format (§5) : > 14h12 / ALPHA de ZULU-2 [1-2-1-L03-4-1] — SITREP : texte

/** Libellés des catégories (le texte détaillé vient de arbo.json en phase 4). */
export const CATEGORIES = { 1: 'SITREP', 2: 'RENS', 3: 'ORDRE', 4: 'REQUÊTE', 5: 'URGENCE', 6: 'RÉPONSE', 7: 'MARSHAL', 9: 'CUSTOM' };

const CERTITUDES = { vu: 'vu', entendu: 'entendu', suppose: 'supposé', rapporte: 'rapporté' };

/** Heure locale au format radio « 14h12 ». */
export function formatTime(iso) {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}h${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Nom du destinataire à la radio : canal ou indicatif du joueur visé. */
export function destinationName(message, channelsById, playersById) {
  if (message.recipient_player_id) return playersById[message.recipient_player_id]?.callsign ?? 'DIRECT';
  if (!message.channel_id) return 'TOUS'; // urgence générale
  const ch = channelsById[message.channel_id];
  if (!ch) return '?';
  if (ch.type === 'faction') return 'FACTION';
  return ch.name.toUpperCase();
}

/**
 * Découpe un message en morceaux affichables.
 * @returns {{time:string, dest:string, from:string, code:string|null, category:string, text:string}}
 */
export function formatMessage(message, { channelsById = {}, playersById = {}, showCode = true } = {}) {
  return {
    time: formatTime(message.created_at || message.client_created_at || Date.now()),
    dest: destinationName(message, channelsById, playersById),
    from: message.sender_callsign,
    code: showCode && message.code ? message.code : null,
    category: CATEGORIES[message.category] ?? 'MESSAGE',
    // Certitude d'un RENS affichée après le texte : « … (vu) »
    text: message.certainty ? `${message.text} (${CERTITUDES[message.certainty]})` : message.text,
  };
}

/** Version texte sur une ligne (export, tests, lecture). */
export function messageLine(message, ctx) {
  const m = formatMessage(message, ctx);
  return `> ${m.time} / ${m.dest} de ${m.from}${m.code ? ` [${m.code}]` : ''} — ${m.category} : ${m.text}`;
}
