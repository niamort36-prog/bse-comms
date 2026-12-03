// Vues secondaires de l'admin : Réglages, Docu, Supervision (phase 5).
import { $, $$, esc } from '../../lib/dom.js';
import { getSettings, setSetting } from '../../lib/settings.js';
import { auth } from '../api.js';

export function renderSettings(main, session) {
  const theme = getSettings().theme;
  const themes = [['dark', 'Sombre'], ['light', 'Clair'], ['night', 'Nuit']];
  main.innerHTML = `
    <h1>Réglages</h1>
    <h2>Affichage</h2>
    <div class="row">${themes.map(([id, label]) =>
      `<button class="btn ${id === theme ? 'btn-ok' : ''}" data-theme="${id}">${label}</button>`).join('')}</div>
    <h2>Compte</h2>
    <p>Connecté : <strong>${esc(session.user.email)}</strong></p>
    <button class="btn btn-warn" id="logout">Se déconnecter</button>`;
  $$('[data-theme]', main).forEach((b) => b.addEventListener('click', () => {
    setSetting('theme', b.dataset.theme);
    renderSettings(main, session);
  }));
  $('#logout', main).addEventListener('click', async () => {
    await auth.logout();
    location.hash = '#/';
  });
}

export function renderDocu(main) {
  main.innerHTML = `
    <h1>Docu — organisateur</h1>
    <ol style="font-size:19px;line-height:1.5">
      <li><strong>Parties</strong> : créer la partie (nom, date, statut) et régler la grille du terrain.</li>
      <li><strong>Factions &amp; canaux</strong> : ajouter les factions (nom, couleur, indicatif), puis
        « Générer les canaux » pour chacune (Canal Faction + escouades en alphabet OTAN).
        Ajouter si besoin des canaux supplémentaires (Commandement, Logistique…) et leurs accès.</li>
      <li><strong>Custom</strong> : lieux, objectifs, VIP et objets propres à la partie ; ils apparaissent
        en premier dans le composeur des joueurs, dans les branches choisies.</li>
      <li><strong>QR codes</strong> : un QR par faction + un QR ORGA. Afficher en plein écran ou imprimer la planche A4.
        « Régénérer » invalide immédiatement l'ancien code.</li>
    </ol>
    <p><a class="btn btn-primary" href="${import.meta.env.BASE_URL}BSE_COMMS_Guide.pdf" target="_blank" rel="noopener">
      📄 Guide complet (PDF) — à imprimer ou partager aux joueurs</a></p>
    <p class="hint">Format des messages et guide de l'arborescence : dossier <code>docs/</code> du dépôt.
      Après une modification de <code>arbo.json</code>, régénérer le PDF avec <code>npm run guide</code>.</p>`;
}

export function renderSupervision(main) {
  main.innerHTML = `
    <h1>Supervision</h1>
    <p class="hint">Ouvrez une partie puis son onglet « ⚠ Supervision ».</p>
    <a class="btn" href="#/">Retour aux parties</a>`;
}
