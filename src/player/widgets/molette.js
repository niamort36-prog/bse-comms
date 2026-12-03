// Étape « molette » : saisie d'un nombre au pouce (ou avec des gants).
// À gauche : molette (glisser haut / bas) encadrée de − / +.
// À droite : raccourcis directs, « Inconnu » et un OK qui rappelle la valeur.
import { $, $$ } from '../../lib/dom.js';

const STEP_PX = 24; // déplacement vertical pour changer d'une unité
const SHORTCUTS = [1, 2, 3, 5, 8, 10, 15, 20, 30, 50];

/**
 * @param {HTMLElement} root
 * @param {{min,max,pas,defaut,raccourcis,unite,inconnu}} def
 * @param {(n:number|null) => void} onDone null = « Inconnu »
 */
export function renderMolette(root, def, onDone) {
  const min = def.min ?? 0;
  const max = def.max ?? 99;
  const pas = def.pas ?? 1;
  let value = def.defaut ?? min;
  const clamp = (v) => Math.min(max, Math.max(min, v));
  const unite = def.unite ? ` ${def.unite}` : '';
  const shortcuts = [...new Set([...(def.raccourcis ?? []), ...SHORTCUTS])].filter((n) => n >= min && n <= max)
    .sort((a, b) => a - b).slice(0, 8);

  root.innerHTML = `
    <div class="nb-wrap">
      <div class="nb-wheel-col">
        <button class="btn-choice nb-pm" data-d="-1" aria-label="Moins">−</button>
        <div class="molette" tabindex="0" aria-label="Molette : glisser vers le haut ou le bas">
          <div class="molette-strip"></div>
        </div>
        <button class="btn-choice nb-pm" data-d="1" aria-label="Plus">+</button>
      </div>
      <div class="nb-grid">${shortcuts.map((n) => `<button class="btn-choice" data-n="${n}">${n}</button>`).join('')}</div>
      <div class="nb-actions">
        ${def.inconnu ? '<button class="btn-choice nb-unknown" data-unknown>? INCONNU</button>' : ''}
        <button class="btn-choice nb-ok" data-ok></button>
      </div>
    </div>`;

  const strip = $('.molette-strip', root);
  const okBtn = $('[data-ok]', root);
  const draw = () => {
    strip.innerHTML = [1, 0, -1].map((d) => {
      const v = value + d * pas; // valeurs plus grandes en haut
      const ok = v >= min && v <= max;
      return `<div class="molette-item ${d === 0 ? 'current' : ''}">${ok ? v : ''}</div>`;
    }).join('');
    okBtn.textContent = `OK ✓ ${value}${unite}`.toUpperCase();
    $$('[data-n]', root).forEach((b) => b.classList.toggle('selected', Number(b.dataset.n) === value));
  };
  const set = (v) => {
    const nv = clamp(v);
    if (nv !== value) navigator.vibrate?.(8);
    value = nv;
    draw();
  };
  draw();

  // Glisser vertical (doigt, souris, stylet) et molette de souris
  const wheel = $('.molette', root);
  let startY = null;
  let startV = value;
  wheel.addEventListener('pointerdown', (e) => {
    startY = e.clientY;
    startV = value;
    wheel.setPointerCapture(e.pointerId);
  });
  wheel.addEventListener('pointermove', (e) => {
    if (startY !== null) set(startV + Math.round((startY - e.clientY) / STEP_PX) * pas);
  });
  const end = () => { startY = null; };
  wheel.addEventListener('pointerup', end);
  wheel.addEventListener('pointercancel', end);
  wheel.addEventListener('wheel', (e) => { e.preventDefault(); set(value + (e.deltaY < 0 ? pas : -pas)); }, { passive: false });
  wheel.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp') set(value + pas);
    if (e.key === 'ArrowDown') set(value - pas);
    if (e.key === 'Enter') onDone(value);
  });

  $$('[data-d]', root).forEach((b) => b.addEventListener('click', () => set(value + Number(b.dataset.d) * pas)));
  // Raccourci : un appui choisit la valeur, un second appui sur la même valide
  $$('[data-n]', root).forEach((b) => b.addEventListener('click', () => {
    const n = Number(b.dataset.n);
    if (n === value) onDone(value);
    else set(n);
  }));
  $('[data-unknown]', root)?.addEventListener('click', () => onDone(null));
  okBtn.addEventListener('click', () => onDone(value));
}
