// Écran RÉGLAGES du joueur (§5 bis). Réglages mémorisés en localStorage.
// Affichage, transmission, code, canaux affichés, alertes, voix, écran allumé, session.
import { $, $$, esc } from '../../lib/dom.js';
import { getSettings, setSetting } from '../../lib/settings.js';
import { linkStatus, loraSupported, isIOS, refreshLink } from '../../lib/link.js';
import { setWakeLock, wakeLockSupported } from '../../lib/wakelock.js';
import { leaveGame } from '../session.js';
import { getStore } from '../store.js';
import { getPrefs, setPref, orderedChannels } from '../prefs.js';
import { SOUNDS, unlockAudio } from '../alerts.js';
import { speak, speechSupported } from '../speech.js';

const tabLabel = (c) => (c.type === 'squad' ? `Canal ${c.name}` : c.name);
const ALERT_MODES = [['son', 'SON + VIBR.'], ['vibration', 'VIBRATION'], ['silence', 'SILENCIEUX']];

/** Rangée de boutons segmentés ; `options` = [[valeur, libellé, désactivé?]] */
function seg(name, current, options, attr = 'set') {
  return `<div class="seg">${options.map(([v, label, disabled], i) => `
    <button class="btn-choice ${String(v) === String(current) ? 'selected' : ''}" data-${attr}="${name}"
      data-value="${v}" ${disabled ? 'disabled' : ''}>${i + 1}. ${label}</button>`).join('')}</div>`;
}

export async function renderSettings(main, player, onLeft) {
  const store = getStore(player);
  try { await store.ready; } catch { /* hors ligne : réglages des canaux indisponibles */ }
  const prefs = getPrefs();
  const chans = orderedChannels(store.channels, { includeHidden: true });
  const s = getSettings();
  const link = linkStatus();
  const loraNote = isIOS
    ? "Indisponible sur iPhone : Safari ne gère pas le Bluetooth (Web Bluetooth)."
    : loraSupported ? 'Boîtier Meshtastic : arrive dans une prochaine version.'
      : 'Ce navigateur ne gère ni Web Bluetooth ni Web Serial (utilisez Chrome Android).';

  main.innerHTML = `
    <h1 class="screen-title">Réglages</h1>

    <section class="set-group">
      <h2>Affichage</h2>
      ${seg('theme', s.theme, [['dark', 'Sombre'], ['light', 'Clair'], ['night', 'Nuit']])}
    </section>

    <section class="set-group">
      <h2>Mode de transmission</h2>
      ${seg('transport', s.transport, [['mobile', 'Réseau mobile 4G/5G'], ['lora', 'LoRa (mesh) — bientôt', true]])}
      <p class="hint">État : <strong>${esc(link.label)}</strong> — ${esc(link.detail)}.
        Le téléphone choisit lui-même 4G ou 5G. ${esc(loraNote)}</p>
    </section>

    <section class="set-group">
      <h2>Code des messages</h2>
      ${seg('showCode', s.showCode, [[true, 'Afficher'], [false, 'Masquer']])}
    </section>

    <section class="set-group">
      <h2>Canaux affichés</h2>
      <p class="hint">Un canal masqué continue de recevoir ses messages (réaffichez-le pour les lire).</p>
      ${chans.map((c, i) => `
        <div class="set-row">
          <span class="set-name">${esc(tabLabel(c))}</span>
          <button class="btn-choice ${prefs.hidden.includes(c.id) ? '' : 'selected'}" data-vis="${c.id}">
            ${prefs.hidden.includes(c.id) ? 'MASQUÉ' : 'AFFICHÉ'}</button>
          <button class="btn-choice" data-move="${c.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>▲</button>
          <button class="btn-choice" data-move="${c.id}" data-dir="1" ${i === chans.length - 1 ? 'disabled' : ''}>▼</button>
        </div>`).join('') || '<p class="hint">Canaux indisponibles hors ligne.</p>'}
    </section>

    <section class="set-group">
      <h2>Alertes</h2>
      <p class="hint">Les URGENCES sonnent et vibrent toujours.</p>
      ${chans.map((c) => `
        <div class="set-row">
          <span class="set-name">${esc(tabLabel(c))}</span>
          ${ALERT_MODES.map(([v, l]) => `<button class="btn-choice ${(prefs.alerts[`c:${c.id}`] ?? 'son') === v ? 'selected' : ''}"
            data-alert="c:${c.id}" data-value="${v}">${l}</button>`).join('')}
        </div>`).join('')}
      <div class="set-row">
        <span class="set-name"><strong>PING</strong> <small>(direct ou mon indicatif)</small></span>
        ${ALERT_MODES.map(([v, l]) => `<button class="btn-choice ${prefs.ping === v ? 'selected' : ''}" data-ping="${v}">${l}</button>`).join('')}
      </div>
      <div class="row-btns">
        <button class="btn-choice" data-sound="message">♪ MESSAGE</button>
        <button class="btn-choice" data-sound="ping">♪ PING</button>
        <button class="btn-choice" data-sound="urgence">♪ URGENCE</button>
      </div>
    </section>

    <section class="set-group">
      <h2>Lecture vocale</h2>
      ${speechSupported ? `
        ${seg('tts', prefs.tts, [['off', 'Désactivée'], ['pings', 'Pings + urgences'], ['canaux', 'Canaux choisis'], ['tout', 'Tout']], 'pref')}
        ${prefs.tts === 'canaux' ? `<div class="checks-big">${chans.map((c) => `
          <label><input type="checkbox" data-ttsch="c:${c.id}" ${prefs.ttsChannels.includes(`c:${c.id}`) ? 'checked' : ''}>${esc(tabLabel(c))}</label>`).join('')}</div>` : ''}
        ${seg('ttsRate', prefs.ttsRate, [[0.8, 'Lente'], [1, 'Normale'], [1.2, 'Rapide'], [1.5, 'Très rapide']], 'pref')}
        <div class="row-btns"><button class="btn-choice" id="tts-test">▶ TESTER LA VOIX</button></div>
        <p class="hint">Une Web App ne parle pas écran éteint : activez « Écran toujours allumé ». Appui sur un message = le relire.</p>`
        : '<p class="hint">Synthèse vocale non disponible sur ce navigateur.</p>'}
    </section>

    <section class="set-group">
      <h2>Écran toujours allumé</h2>
      ${seg('wakeLock', s.wakeLock, [[true, 'Oui', !wakeLockSupported], [false, 'Non']])}
      <p class="hint">${wakeLockSupported
        ? 'Recommandé pendant la partie : une Web App ne reçoit ni ne lit les messages écran éteint.'
        : 'Non pris en charge par ce navigateur.'}</p>
    </section>

    <section class="set-group">
      <h2>Ma session</h2>
      <div class="kv">Indicatif : <strong>${esc(player.callsign)}</strong></div>
      <div class="kv">Faction : <strong style="color:${esc(player.factionColor)}">${esc(player.factionName)}</strong></div>
      <div class="kv">Escouade : <strong>${esc(player.squadName || '—')}</strong></div>
      <div class="kv">Partie : <strong>${esc(player.gameName)}</strong></div>
      <div class="actions"><button class="act act-cancel" id="leave">Quitter la partie</button></div>
    </section>`;

  const redraw = () => renderSettings(main, player, onLeft);
  const keep = () => { const y = main.scrollTop; redraw().then(() => { main.scrollTop = y; }); };
  $$('[data-pref]', main).forEach((b) => b.addEventListener('click', () => {
    navigator.vibrate?.(15);
    const raw = b.dataset.value;
    setPref(b.dataset.pref, Number.isNaN(Number(raw)) ? raw : Number(raw));
    keep();
  }));
  $$('[data-vis]', main).forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.vis;
    const hidden = getPrefs().hidden;
    setPref('hidden', hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id]);
    keep();
  }));
  $$('[data-move]', main).forEach((b) => b.addEventListener('click', () => {
    const ids = chans.map((c) => c.id);
    const i = ids.indexOf(b.dataset.move);
    const j = i + Number(b.dataset.dir);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setPref('order', ids);
    keep();
  }));
  $$('[data-alert]', main).forEach((b) => b.addEventListener('click', () => {
    setPref('alerts', { ...getPrefs().alerts, [b.dataset.alert]: b.dataset.value });
    keep();
  }));
  $$('[data-ping]', main).forEach((b) => b.addEventListener('click', () => { setPref('ping', b.dataset.ping); keep(); }));
  $$('[data-sound]', main).forEach((b) => b.addEventListener('click', () => { unlockAudio(); SOUNDS[b.dataset.sound](); }));
  $$('[data-ttsch]', main).forEach((el) => el.addEventListener('change', () => {
    const list = getPrefs().ttsChannels.filter((k) => k !== el.dataset.ttsch);
    setPref('ttsChannels', el.checked ? [...list, el.dataset.ttsch] : list);
  }));
  $('#tts-test', main)?.addEventListener('click', () =>
    speak(`Alpha de ${player.callsign.replace('-', ' ')}. Sitrep. En mouvement vers Objectif. E.T.A. dix minutes.`));

  $$('[data-set]', main).forEach((b) => b.addEventListener('click', () => {
    navigator.vibrate?.(15);
    const raw = b.dataset.value;
    const value = raw === 'true' ? true : raw === 'false' ? false : raw;
    setSetting(b.dataset.set, value);
    if (b.dataset.set === 'wakeLock') setWakeLock(value);
    if (b.dataset.set === 'transport') refreshLink();
    renderSettings(main, player, onLeft);
  }));

  $('#leave', main).addEventListener('click', async () => {
    if (!confirm('Quitter la partie ? Il faudra rescanner le QR code pour revenir.')) return;
    await leaveGame();
    onLeft();
  });
}
