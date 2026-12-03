// Étape « jauge » (distance) : on fait glisser le doigt de gauche à droite sur la jauge.
// Échelle progressive : fine de près (5 m), plus large au loin (50 m).
// − / + pour ajuster d'un cran, OK (vert) rappelle la valeur.
import { $, $$ } from '../../lib/dom.js';

/** Crans de la jauge entre min et max : 5 m → 100, 10 m → 300, 25 m → 500, 50 m au-delà. */
export function jaugeValues(min = 0, max = 1000) {
  const out = [];
  for (let v = 0; v <= max; v += v < 100 ? 5 : v < 300 ? 10 : v < 500 ? 25 : 50) if (v >= min) out.push(v);
  return out;
}

const MARKS = [0, 25, 50, 100, 200, 300, 500, 1000];

/**
 * @param {HTMLElement} root
 * @param {{min,max,defaut,unite}} def
 * @param {(m:number) => void} onDone
 */
export function renderJauge(root, def, onDone) {
  const values = jaugeValues(def.min ?? 0, def.max ?? 1000);
  const unite = def.unite ?? 'm';
  const nearest = (v) => values.reduce((b, x, i) => (Math.abs(x - v) < Math.abs(values[b] - v) ? i : b), 0);
  let idx = nearest(def.defaut ?? 50);
  const pos = (i) => (i / (values.length - 1)) * 100;

  root.innerHTML = `
    <div class="jauge-wrap">
      <div class="jauge-value"><span data-v></span> <small>${unite}</small></div>
      <div class="jauge-row">
        <button class="btn-choice jauge-pm" data-d="-1" aria-label="Moins">−</button>
        <div class="jauge" tabindex="0" aria-label="Distance : glisser de gauche à droite">
          <div class="jauge-track"><div class="jauge-fill"></div></div>
          <div class="jauge-thumb"></div>
          ${MARKS.filter((m) => m >= values[0] && m <= values.at(-1)).map((m) =>
            `<span class="jauge-mark" style="left:${pos(nearest(m))}%">${m}</span>`).join('')}
        </div>
        <button class="btn-choice jauge-pm" data-d="1" aria-label="Plus">+</button>
      </div>
      <button class="btn-choice jauge-ok" data-ok></button>
    </div>`;

  const bar = $('.jauge', root);
  const draw = () => {
    $('[data-v]', root).textContent = values[idx];
    $('.jauge-fill', root).style.width = `${pos(idx)}%`;
    $('.jauge-thumb', root).style.left = `${pos(idx)}%`;
    $('[data-ok]', root).textContent = `OK ✓ ${values[idx]} ${unite}`.toUpperCase();
  };
  const set = (i) => {
    const ni = Math.max(0, Math.min(values.length - 1, i));
    if (ni !== idx) navigator.vibrate?.(6);
    idx = ni;
    draw();
  };
  draw();

  // Glisser horizontal (doigt, souris, stylet) : la position du doigt donne la valeur
  const fromX = (x) => {
    const r = $('.jauge-track', root).getBoundingClientRect();
    set(Math.round(((x - r.left) / r.width) * (values.length - 1)));
  };
  let dragging = false;
  bar.addEventListener('pointerdown', (e) => { dragging = true; bar.setPointerCapture(e.pointerId); fromX(e.clientX); });
  bar.addEventListener('pointermove', (e) => { if (dragging) fromX(e.clientX); });
  const end = () => { dragging = false; };
  bar.addEventListener('pointerup', end);
  bar.addEventListener('pointercancel', end);
  bar.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') set(idx + 1);
    if (e.key === 'ArrowLeft') set(idx - 1);
    if (e.key === 'Enter') onDone(values[idx]);
  });
  $$('[data-d]', root).forEach((b) => b.addEventListener('click', () => set(idx + Number(b.dataset.d))));
  $('[data-ok]', root).addEventListener('click', () => onDone(values[idx]));
}
