// Saisie d'une référence de grille : lettre puis chiffre (2 gros boutons),
// avec une mini-carte du terrain qui montre la sélection. On peut aussi
// toucher directement une case de la mini-carte (1 seule touche).
import { $, $$, esc } from '../../lib/dom.js';

/**
 * @param {{cols:string, rows:number}} grid grille du terrain (admin)
 * @param {(letter:string, digit:number) => void} onDone
 */
export function renderGrille(root, grid, onDone) {
  const cols = [...grid.cols];
  const rows = Array.from({ length: grid.rows }, (_, i) => i + 1);
  let letter = null;

  const draw = () => {
    const keys = letter ? rows.map(String) : cols;
    root.innerHTML = `
      <div class="grd-wrap">
        <div class="grd-keys-col">
          <p class="hint">${letter ? `Colonne <strong>${esc(letter)}</strong> → touchez la <strong>ligne</strong>` : 'Touchez la <strong>colonne</strong> (lettre)'}</p>
          <div class="grid-keys">${keys.map((k) => `<button class="btn-choice" data-k="${k}">${esc(k)}</button>`).join('')}</div>
          ${letter ? '<button class="btn-choice grd-back" data-reset>← Autre colonne</button>' : ''}
        </div>
        <table class="grd-map" aria-label="Carte du terrain">
          <tr><th></th>${cols.map((c) => `<th class="${c === letter ? 'on' : ''}">${c}</th>`).join('')}</tr>
          ${rows.map((r) => `<tr><th>${r}</th>${cols.map((c) =>
            `<td data-cell="${c}${r}" class="${c === letter ? 'on' : ''}"></td>`).join('')}</tr>`).join('')}
        </table>
      </div>`;

    $$('[data-k]', root).forEach((b) => b.addEventListener('click', () => {
      navigator.vibrate?.(15);
      if (!letter) {
        letter = b.dataset.k;
        draw();
      } else onDone(letter, Number(b.dataset.k));
    }));
    $('[data-reset]', root)?.addEventListener('click', () => { letter = null; draw(); });
    // Toucher directement une case de la carte
    $$('[data-cell]', root).forEach((td) => td.addEventListener('click', () => {
      navigator.vibrate?.(15);
      const ref = td.dataset.cell;
      onDone(ref[0], Number(ref.slice(1)));
    }));
  };
  draw();
}
