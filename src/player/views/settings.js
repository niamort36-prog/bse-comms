// Écran RÉGLAGES du joueur (§5 bis). Réglages mémorisés en localStorage.
// Phase 2 : affichage, transmission, code des messages, écran allumé, session.
// Canaux affichés, alertes et lecture vocale : ajoutés en phase 5.
import { $, $$, esc } from '../../lib/dom.js';
import { getSettings, setSetting } from '../../lib/settings.js';
import { linkStatus, loraSupported, isIOS, refreshLink } from '../../lib/link.js';
import { setWakeLock, wakeLockSupported } from '../../lib/wakelock.js';
import { leaveGame } from '../session.js';

/** Rangée de boutons segmentés ; `options` = [[valeur, libellé, désactivé?]] */
function seg(name, current, options) {
  return `<div class="seg">${options.map(([v, label, disabled], i) => `
    <button class="btn-choice ${String(v) === String(current) ? 'selected' : ''}" data-set="${name}"
      data-value="${v}" ${disabled ? 'disabled' : ''}>${i + 1}. ${label}</button>`).join('')}</div>`;
}

export function renderSettings(main, player, onLeft) {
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
