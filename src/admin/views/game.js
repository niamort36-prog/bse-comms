// Écran d'une partie : onglets Partie · Factions & canaux · Custom · QR codes.
import { $, esc, attempt, formData } from '../../lib/dom.js';
import { getFullGame, updateGame, deleteGame } from '../api.js';
import { STATUS_LABELS } from './games.js';
import { renderFactions } from './factions.js';
import { renderCustom } from './custom.js';
import { renderQr } from './qr.js';
import { renderSupervision } from './supervision.js';
import { renderPlayers } from './players.js';

const TABS = [
  ['partie', 'Partie'],
  ['factions', 'Factions & canaux'],
  ['custom', 'Custom'],
  ['qr', 'QR codes'],
  ['joueurs', '👥 Joueurs'],
  ['supervision', '⚠ Supervision'],
];

export async function renderGame(main, gameId, tab) {
  main.innerHTML = '<p class="muted">Chargement…</p>';
  const data = await attempt(() => getFullGame(gameId));
  if (!data) {
    main.innerHTML = '<p>Partie introuvable.</p><a class="btn" href="#/">Retour</a>';
    return;
  }
  main.innerHTML = `
    <nav class="tabs">
      <a class="tab" href="#/">← Parties</a>
      ${TABS.map(([id, label]) =>
        `<a class="tab ${id === tab ? 'active' : ''}" href="#/game/${gameId}/${id}">${label}</a>`).join('')}
    </nav>
    <h1>${esc(data.game.name)}</h1>
    <section id="tab-content"></section>`;

  const content = $('#tab-content', main);
  // Recharge les données puis ré-affiche l'onglet courant (après une modification)
  const reload = () => renderGame(main, gameId, tab);
  const views = { partie: renderGeneral, factions: renderFactions, custom: renderCustom, qr: renderQr, joueurs: renderPlayers, supervision: renderSupervision };
  (views[tab] || renderGeneral)(content, data, reload);
}

/** Onglet « Partie » : informations générales, statut, grille du terrain. */
function renderGeneral(root, { game }, reload) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const nCols = game.grid_cols.length;
  root.innerHTML = `
    <form class="card" id="general">
      <div class="grid-2">
        <label class="field">Nom<input name="name" value="${esc(game.name)}" required maxlength="80"></label>
        <label class="field">Date<input name="game_date" type="date" value="${game.game_date || ''}"></label>
        <label class="field">Statut
          <select name="status">${Object.entries(STATUS_LABELS).map(([v, l]) =>
            `<option value="${v}" ${v === game.status ? 'selected' : ''}>${l}</option>`).join('')}</select>
        </label>
      </div>
      <label class="field">Description<textarea name="description">${esc(game.description || '')}</textarea></label>
      <h2>Grille du terrain</h2>
      <p class="hint">Références de grille utilisées dans les messages : lettre (colonne) puis chiffre (ligne), ex. B3.</p>
      <div class="grid-2">
        <label class="field">Colonnes : A →
          <select name="cols">${[...letters.slice(1, 12)].map((l, i) =>
            `<option value="${i + 2}" ${i + 2 === nCols ? 'selected' : ''}>${l}</option>`).join('')}</select>
        </label>
        <label class="field">Lignes : 1 →
          <select name="rows">${Array.from({ length: 11 }, (_, i) => i + 2).map((n) =>
            `<option ${n === game.grid_rows ? 'selected' : ''}>${n}</option>`).join('')}</select>
        </label>
      </div>
      <div id="grid-preview"></div>
      <div class="row">
        <button class="btn btn-ok" type="submit">Enregistrer</button>
        <span class="spacer"></span>
        <button class="btn btn-danger" type="button" id="delete">Supprimer la partie</button>
      </div>
    </form>`;

  const form = $('#general', root);
  const preview = () => {
    const f = formData(form);
    const cols = letters.slice(0, Number(f.cols));
    $('#grid-preview', root).innerHTML = `<table style="width:auto;margin-bottom:12px"><tr><th></th>${
      [...cols].map((c) => `<th>${c}</th>`).join('')}</tr>${
      Array.from({ length: Number(f.rows) }, (_, r) =>
        `<tr><th>${r + 1}</th>${[...cols].map((c) => `<td class="muted">${c}${r + 1}</td>`).join('')}</tr>`).join('')}</table>`;
  };
  form.addEventListener('change', preview);
  preview();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = formData(form);
    const ok = await attempt(() => updateGame(game.id, {
      name: f.name, game_date: f.game_date || null, description: f.description || null,
      status: f.status, grid_cols: letters.slice(0, Number(f.cols)), grid_rows: Number(f.rows),
    }), 'Partie enregistrée');
    if (ok) reload();
  });

  $('#delete', root).addEventListener('click', async () => {
    const typed = prompt(`Suppression DÉFINITIVE de la partie, de ses joueurs et de ses messages.\nTapez le nom de la partie pour confirmer :`);
    if (typed !== game.name) return;
    const ok = await attempt(() => deleteGame(game.id).then(() => true), 'Partie supprimée');
    if (ok) location.hash = '#/';
  });
}
