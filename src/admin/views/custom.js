// Onglet « Custom » : vocabulaire spécifique à la partie (POI, unités, VIP, objets).
// Ces entrées s'injectent dans l'arborescence des joueurs, avant les choix génériques.
import { $, $$, esc, attempt, modal, formData } from '../../lib/dom.js';
import { LIBRARY_TYPES, LIBRARY_BRANCHES, libraryCode } from '../../lib/library.js';
import { saveLibraryEntry, deleteLibraryEntry } from '../api.js';

export function renderCustom(root, data, reload) {
  const { game, factions, library } = data;
  const factionName = (id) => factions.find((f) => f.id === id)?.name || '?';
  const branchLabel = (id) => LIBRARY_BRANCHES.find((b) => b.id === id)?.label || id;

  root.innerHTML = `
    <div class="row">
      <p class="hint" style="flex:1">Noms propres à la partie, proposés dans le composeur des joueurs :
        les <strong>POI</strong> (lieux, objectifs) dans les écrans « Liste POI », les <strong>unités</strong> dans les écrans « Liste UNIT »
        (sans unité Custom, les joueurs voient les escouades de leur faction).
        Au-delà de 8 boutons, le joueur dispose d'un bouton « Suite ».</p>
      <button class="btn btn-ok" id="add-entry">+ Nouvelle entrée</button>
    </div>
    ${Object.entries(LIBRARY_TYPES).map(([type, t]) => {
      const rows = library.filter((l) => l.type === type);
      return `
        <h2>${t.pluriel} <span class="muted">(${rows.length})</span></h2>
        ${rows.length ? `
        <table>
          <tr><th>Code</th><th>Bouton</th><th>Texte inséré</th><th>Grille</th><th>Visible par</th><th>Branches</th><th></th></tr>
          ${rows.map((l) => `
            <tr>
              <td><code>${libraryCode(l)}</code></td>
              <td><strong>${esc(l.label)}</strong></td>
              <td>${esc(l.text)}</td>
              <td>${esc(l.grid || '—')}</td>
              <td>${l.faction_ids?.length ? esc(l.faction_ids.map(factionName).join(', ')) : 'Toutes'}</td>
              <td class="muted">${esc((l.branches || t.branches).map(branchLabel).join(' · '))}</td>
              <td style="white-space:nowrap">
                <button class="btn btn-sm" data-edit="${l.id}">Modifier</button>
                <button class="btn btn-sm btn-danger" data-del="${l.id}">✖</button>
              </td>
            </tr>`).join('')}
        </table>` : `<p class="hint">Aucun. Exemple : « ${esc(t.exemple)} ».</p>`}`;
    }).join('')}`;

  $('#add-entry', root).addEventListener('click', () => entryForm(game, factions, library, null, reload));
  $$('[data-edit]', root).forEach((b) => b.addEventListener('click', () =>
    entryForm(game, factions, library, library.find((l) => l.id === b.dataset.edit), reload)));
  $$('[data-del]', root).forEach((b) => b.addEventListener('click', async () => {
    const l = library.find((x) => x.id === b.dataset.del);
    if (!confirm(`Supprimer « ${l.label} » ?`)) return;
    await attempt(() => deleteLibraryEntry(l.id), 'Entrée supprimée');
    reload();
  }));
}

/** Formulaire de création / modification d'une entrée Custom. */
function entryForm(game, factions, library, entry, reload) {
  const type = entry?.type || 'lieu';
  const grids = [...game.grid_cols].flatMap((c) =>
    Array.from({ length: game.grid_rows }, (_, r) => `${c}${r + 1}`));

  modal(entry ? `Modifier ${libraryCode(entry)}` : 'Nouvelle entrée Custom', `
    <form>
      <label class="field">Type
        <select name="type" ${entry ? 'disabled' : ''}>${Object.entries(LIBRARY_TYPES).map(([v, t]) =>
          `<option value="${v}" ${v === type ? 'selected' : ''}>${t.label}</option>`).join('')}</select>
      </label>
      <div class="grid-2">
        <label class="field">Libellé court (bouton)
          <input name="label" required maxlength="24" value="${esc(entry?.label || '')}"></label>
        <label class="field">Référence de grille (optionnel)
          <select name="grid"><option value="">—</option>${grids.map((g) =>
            `<option ${g === entry?.grid ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
      </div>
      <label class="field">Texte inséré dans le message (vide = libellé)
        <input name="text" maxlength="80" value="${esc(entry?.text || '')}"></label>
      <h3>Visible par</h3>
      <p class="hint">Aucune case cochée = toutes les factions (un objectif secret peut n'être visible que d'une faction).</p>
      <div class="checks">${factions.map((f) => `
        <label><input type="checkbox" name="factions" data-multi="1" value="${f.id}"
          ${entry?.faction_ids?.includes(f.id) ? 'checked' : ''}>${esc(f.name)}</label>`).join('')
        || '<span class="muted">Aucune faction créée.</span>'}</div>
      <h3>Apparaît dans les branches</h3>
      <div class="checks" id="branches"></div>
      <button class="btn btn-ok" type="submit">${entry ? 'Enregistrer' : 'Créer'}</button>
    </form>`, (root, close) => {
    const form = $('form', root);
    // Cases des branches : valeurs de l'entrée, sinon défaut du type choisi
    const drawBranches = () => {
      const t = form.type.value;
      const selected = entry?.branches || LIBRARY_TYPES[t].branches;
      $('#branches', root).innerHTML = LIBRARY_BRANCHES.map((b) => `
        <label><input type="checkbox" name="branches" data-multi="1" value="${b.id}"
          ${selected.includes(b.id) ? 'checked' : ''}>${esc(b.label)}</label>`).join('');
    };
    form.type.addEventListener('change', drawBranches);
    drawBranches();
    form.label.focus();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = formData(form);
      if (!f.branches?.length) return alert('Cochez au moins une branche.');
      const t = entry?.type || f.type;
      const isDefault = [...f.branches].sort().join() === [...LIBRARY_TYPES[t].branches].sort().join();
      const fields = {
        id: entry?.id,
        type: t,
        label: f.label.toUpperCase(),
        text: f.text || f.label,
        grid: f.grid || null,
        faction_ids: f.factions?.length ? f.factions : null,
        branches: isDefault ? null : f.branches, // null = défaut du type
      };
      const ok = await attempt(() => saveLibraryEntry(game.id, fields, library).then(() => true),
        entry ? 'Entrée modifiée' : 'Entrée créée');
      if (ok) { close(); reload(); }
    });
  });
}
