// Écran RÉGLAGES du joueur (§5 bis). Réglages mémorisés en localStorage.
// Affichage, transmission, code, canaux affichés, alertes, voix, écran allumé, session.
import { $, $$, esc } from '../../lib/dom.js';
import { getSettings, setSetting } from '../../lib/settings.js';
import { linkStatus, loraSupported, isIOS, refreshLink } from '../../lib/link.js';
import { setWakeLock, wakeLockSupported } from '../../lib/wakelock.js';
import { leaveGame } from '../session.js';
import { getStore } from '../store.js';
import { getPrefs, setPref, orderedChannels, ttsOn, toggleTts, alertConf, setAlertConf } from '../prefs.js';
import { pushState, enablePush, disablePush } from '../push.js';
import { SOUNDS, unlockAudio, RINGTONES, VIBRATIONS, preview } from '../alerts.js';
import { speak, speechSupported } from '../speech.js';

const tabLabel = (c) => (c.type === 'squad' ? `Canal ${c.name}` : c.name);
/** Deux listes : sonnerie et vibration d'une conversation (ou 'ping'). */
const alertSelects = (key) => {
  const c = alertConf(key);
  const opts = (list, cur) => Object.entries(list).map(([id, x]) =>
    `<option value="${id}" ${id === cur ? 'selected' : ''}>${x.label}</option>`).join('');
  return `<select class="mc-sel" data-alert="${key}" data-kind="son" aria-label="Sonnerie">${opts(RINGTONES, c.son)}</select>
    <select class="mc-sel" data-alert="${key}" data-kind="vib" aria-label="Vibration">${opts(VIBRATIONS, c.vib)}</select>`;
};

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
      <h2>Mes canaux</h2>
      <p class="hint">Ordre des onglets (▲ ▼), affichage, notification et voix de chaque canal. Raccourci : maintenez un onglet dans l'écran Canaux.
        Un canal masqué reçoit toujours ses messages. Les URGENCES sonnent et vibrent toujours.</p>
      <div class="mc-list">${chans.map((c, i) => {
        const key = `c:${c.id}`;
        const hidden = prefs.hidden.includes(c.id);
        return `
        <div class="mc-row ${hidden ? 'off' : ''}">
          <span class="mc-move">
            <button class="btn-choice" data-move="${c.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Monter">▲</button>
            <button class="btn-choice" data-move="${c.id}" data-dir="1" ${i === chans.length - 1 ? 'disabled' : ''} aria-label="Descendre">▼</button>
          </span>
          <span class="set-name">${i + 1}. ${esc(tabLabel(c))}</span>
          <button class="btn-choice ${hidden ? '' : 'selected'}" data-vis="${c.id}">${hidden ? '🚫 Masqué' : '👁 Affiché'}</button>
          ${alertSelects(key)}
          <button class="btn-choice ${ttsOn(key) ? 'selected' : ''}" data-ttsch="${key}">${ttsOn(key) ? '🔊 Voix' : '🔇 Voix'}</button>
        </div>`;
      }).join('') || '<p class="hint">Canaux indisponibles hors ligne.</p>'}
        <div class="mc-row">
          <span class="mc-move"></span>
          <span class="set-name">✉ Directs et pings <small>(messages qui me visent)</small></span>
          ${alertSelects('ping')}
        </div>
      </div>
      <h3 class="set-sub">Onglets visibles dans l'écran Canaux</h3>
      ${seg('maxTabs', prefs.maxTabs, [[2, '2'], [3, '3'], [4, '4'], [0, 'Tous']], 'pref')}
      <p class="hint">Les canaux au-delà de ce nombre sont regroupés dans l'onglet « ⋯ ».</p>
      <h3 class="set-sub">Messages directs</h3>
      ${seg('split', prefs.split, [[false, 'Onglet Directs seul'], [true, '⧉ À côté du canal']], 'pref')}
      <div class="row-btns">
        <button class="btn-choice" data-sound="message">♪ MESSAGE</button>
        <button class="btn-choice" data-sound="ping">♪ PING</button>
        <button class="btn-choice" data-sound="urgence">♪ URGENCE</button>
      </div>
    </section>

    <section class="set-group">
      <h2>Notifications écran éteint</h2>
      <div id="push-box"><p class="hint">…</p></div>
    </section>

    <section class="set-group">
      <h2>Lecture vocale</h2>
      ${speechSupported ? `
        ${seg('tts', prefs.tts, [['off', 'Désactivée'], ['pings', 'Pings + urgences'], ['canaux', 'Canaux choisis'], ['tout', 'Tout']], 'pref')}
        <p class="hint">« Canaux choisis » = les canaux dont la voix est activée dans « Mes canaux » (ou par appui long sur l'onglet).</p>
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
  drawPush($('#push-box', main), player);
  const keep = () => { const y = main.scrollTop; redraw().then(() => { main.scrollTop = y; }); };
  $$('[data-pref]', main).forEach((b) => b.addEventListener('click', () => {
    navigator.vibrate?.(15);
    const raw = b.dataset.value;
    setPref(b.dataset.pref, raw === 'true' ? true : raw === 'false' ? false : Number.isNaN(Number(raw)) ? raw : Number(raw));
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
  // Sonnerie / vibration : enregistrées et jouées aussitôt pour essai
  $$('[data-alert]', main).forEach((sel) => sel.addEventListener('change', () => {
    const patch = { [sel.dataset.kind]: sel.value };
    setAlertConf(sel.dataset.alert, patch);
    preview(patch);
  }));
  $$('[data-sound]', main).forEach((b) => b.addEventListener('click', () => { unlockAudio(); SOUNDS[b.dataset.sound](); }));
  $$('[data-ttsch]', main).forEach((el) => el.addEventListener('click', () => {
    navigator.vibrate?.(15);
    toggleTts(el.dataset.ttsch, chans.map((c) => `c:${c.id}`));
    keep();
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

/** Bloc « Notifications écran éteint » (Web Push). */
async function drawPush(box, player) {
  const state = await pushState();
  const isBrave = Boolean(navigator.brave);
  const help = {
    on: `✅ Activées sur ce téléphone : les messages arrivent même écran éteint ou app fermée (vibration du canal, son de notification du téléphone).`,
    off: `Recevez une notification (vibration + son du téléphone) même écran éteint ou app fermée. Les canaux réglés sur « Aucune » sonnerie et « Aucune » vibration restent muets.`,
    denied: `⛔ Notifications bloquées pour ce site : autorisez-les dans les réglages du navigateur (cadenas à gauche de l'adresse → Notifications), puis revenez ici.`,
    unsupported: `Non disponible sur ce navigateur. Sur iPhone : installez d'abord l'app sur l'écran d'accueil (Partager → Sur l'écran d'accueil), iOS 16.4 ou plus.`,
  }[state];
  box.innerHTML = `
    <p class="hint">${help}</p>
    ${state === 'on' || state === 'off' ? `
      <div class="seg">
        <button class="btn-choice ${state === 'on' ? 'selected' : ''}" data-push="on">🔔 Activées</button>
        <button class="btn-choice ${state === 'off' ? 'selected' : ''}" data-push="off">Désactivées</button>
      </div>` : ''}
    ${isBrave ? '<p class="hint">Brave : activez aussi <strong>Réglages Brave → Confidentialité → « Utiliser les services Google pour les notifications push »</strong>, sinon rien n’arrive.</p>' : ''}
    <p class="hint">Gardez la batterie « sans restriction » pour le navigateur (Android : Paramètres → Applications → navigateur → Batterie).</p>`;
  box.querySelectorAll('[data-push]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try {
      if (b.dataset.push === 'on') await enablePush(player);
      else await disablePush();
    } catch (e) {
      alert(e.message);
    }
    drawPush(box, player);
  }));
}
