// Liste des parties de l'organisateur : créer, ouvrir, dupliquer, archiver.
import { $, $$, esc, attempt, modal, formData } from '../../lib/dom.js';
import { listGames, createGame, duplicateGame, updateGame } from '../api.js';

export const STATUS_LABELS = { preparation: 'Préparation', en_cours: 'En cours', terminee: 'Terminée' };

let showArchived = false;

export async function renderGames(main) {
  main.innerHTML = '<p class="muted">Chargement…</p>';
  const games = (await attempt(listGames)) || [];
  const visible = games.filter((g) => g.archived === showArchived);

  main.innerHTML = `
    <div class="row">
      <h1>${showArchived ? 'Parties archivées' : 'Parties'}</h1><span class="spacer"></span>
      <button class="btn" id="toggle-archived">${showArchived ? 'Voir les parties actives' : 'Voir les archives'}</button>
      <button class="btn btn-ok" id="new-game">+ Nouvelle partie</button>
    </div>
    ${visible.length ? '' : '<p class="hint">Aucune partie.</p>'}
    ${visible.map((g) => `
      <div class="card">
        <div class="card-head">
          <h2 style="margin:0">${esc(g.name)}</h2>
          <span class="badge badge-${g.status}">${STATUS_LABELS[g.status]}</span>
          <span class="muted">${g.game_date ? new Date(g.game_date).toLocaleDateString('fr-FR') : 'Date non fixée'}</span>
          <span class="spacer"></span>
          <a class="btn btn-primary" href="#/game/${g.id}/partie">Ouvrir</a>
          <button class="btn" data-dup="${g.id}">Dupliquer</button>
          <button class="btn" data-archive="${g.id}">${g.archived ? 'Désarchiver' : 'Archiver'}</button>
        </div>
        ${g.description ? `<p class="muted">${esc(g.description)}</p>` : ''}
      </div>`).join('')}`;

  $('#toggle-archived', main).addEventListener('click', () => {
    showArchived = !showArchived;
    renderGames(main);
  });
  $('#new-game', main).addEventListener('click', () => openGameForm(main));
  $$('[data-dup]', main).forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    b.textContent = 'Copie…';
    const game = await attempt(() => duplicateGame(b.dataset.dup), 'Partie dupliquée');
    if (game) location.hash = `#/game/${game.id}/partie`;
    else renderGames(main);
  }));
  $$('[data-archive]', main).forEach((b) => b.addEventListener('click', async () => {
    const g = games.find((x) => x.id === b.dataset.archive);
    await attempt(() => updateGame(g.id, { archived: !g.archived }), g.archived ? 'Partie désarchivée' : 'Partie archivée');
    renderGames(main);
  }));
}

function openGameForm() {
  modal('Nouvelle partie', `
    <form>
      <label class="field">Nom<input name="name" required maxlength="80"></label>
      <label class="field">Date<input name="game_date" type="date"></label>
      <label class="field">Description<textarea name="description"></textarea></label>
      <button class="btn btn-ok" type="submit">Créer</button>
    </form>`, (root, close) => {
    $('input', root).focus();
    $('form', root).addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = formData(e.target);
      const game = await attempt(() => createGame({
        name: f.name, game_date: f.game_date || null, description: f.description || null,
      }), 'Partie créée');
      if (game) {
        close();
        location.hash = `#/game/${game.id}/partie`;
      }
    });
  });
}
