// Saisie d'une référence de grille en 2 touches : lettre puis chiffre.
import { $$, esc } from '../../lib/dom.js';

/**
 * @param {{cols:string, rows:number}} grid grille du terrain (admin)
 * @param {(letter:string, digit:number) => void} onDone
 */
export function renderGrille(root, grid, onDone) {
  let letter = null;
  const draw = () => {
    const items = letter
      ? Array.from({ length: grid.rows }, (_, i) => String(i + 1))
      : [...grid.cols];
    root.innerHTML = `
      <p class="hint">${letter ? `Colonne <strong>${esc(letter)}</strong> — choisissez la ligne` : 'Grille : choisissez la colonne (lettre)'}</p>
      <div class="grid-keys">${items.map((k) => `<button class="btn-choice" data-k="${k}">${esc(k)}</button>`).join('')}</div>`;
    $$('[data-k]', root).forEach((b) => b.addEventListener('click', () => {
      navigator.vibrate?.(15);
      if (!letter) {
        letter = b.dataset.k;
        draw();
      } else onDone(letter, Number(b.dataset.k));
    }));
  };
  draw();
}
