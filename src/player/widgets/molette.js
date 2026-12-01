// Étape « molette » : saisie d'un nombre au pouce (ou avec des gants).
// Glisser verticalement sur la molette, ou − / +, ou un raccourci, puis OK.
import { $, $$ } from '../../lib/dom.js';

const STEP_PX = 26; // déplacement vertical pour changer d'une unité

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

  root.innerHTML = `
    <div class="molette-wrap">
      <button class="btn-choice molette-pm" data-d="-1">−</button>
      <div class="molette" tabindex="0" aria-label="Molette">
        <div class="molette-strip"></div>
      </div>
      <button class="btn-choice molette-pm" data-d="1">+</button>
      <div class="molette-side">
        <div class="seg">${(def.raccourcis ?? []).map((n) => `<button class="btn-choice" data-n="${n}">${n}</button>`).join('')}</div>
        <div class="seg">
          ${def.inconnu ? '<button class="btn-choice" data-unknown>INCONNU</button>' : ''}
          <button class="btn-choice molette-ok" data-ok>OK ✓</button>
        </div>
      </div>
    </div>`;

  const strip = $('.molette-strip', root);
  const draw = () => {
    strip.innerHTML = [-2, -1, 0, 1, 2].map((d) => {
      const v = value - d * pas; // valeurs plus grandes en haut
      const ok = v >= min && v <= max;
      return `<div class="molette-item ${d === 0 ? 'current' : ''}">${ok ? v : ''}${d === 0 && def.unite ? ` <small>${def.unite}</small>` : ''}</div>`;
    }).join('');
  };
  const set = (v) => {
    const nv = clamp(v);
    if (nv !== value) navigator.vibrate?.(8);
    value = nv;
    draw();
  };
  draw();

  // Glisser vertical (pointeur : doigt, souris, stylet)
  const wheel = $('.molette', root);
  let startY = null;
  let startV = value;
  wheel.addEventListener('pointerdown', (e) => {
    startY = e.clientY;
    startV = value;
    wheel.setPointerCapture(e.pointerId);
  });
  wheel.addEventListener('pointermove', (e) => {
    if (startY === null) return;
    set(startV + Math.round((startY - e.clientY) / STEP_PX) * pas);
  });
  const end = () => { startY = null; };
  wheel.addEventListener('pointerup', end);
  wheel.addEventListener('pointercancel', end);
  wheel.addEventListener('wheel', (e) => {
    e.preventDefault();
    set(value + (e.deltaY < 0 ? pas : -pas));
  }, { passive: false });
  wheel.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp') set(value + pas);
    if (e.key === 'ArrowDown') set(value - pas);
    if (e.key === 'Enter') onDone(value);
  });

  $$('[data-d]', root).forEach((b) => b.addEventListener('click', () => set(value + Number(b.dataset.d) * pas)));
  $$('[data-n]', root).forEach((b) => b.addEventListener('click', () => set(Number(b.dataset.n))));
  $('[data-unknown]', root)?.addEventListener('click', () => onDone(null));
  $('[data-ok]', root).addEventListener('click', () => onDone(value));
}
