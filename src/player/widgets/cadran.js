// Écrans « cadran » (curseur circulaire + compteur bien visible au centre) :
//   DIRECTION : secteur horaire (12 H) OU point cardinal (12 points), deux cadrans côte à côte
//   HEURE     : heures (0-23) puis minutes (0-59), deux cadrans côte à côte
// On touche ou on fait glisser le doigt autour du cadran ; OK (vert) rappelle la valeur.
import { $, $$ } from '../../lib/dom.js';
import { CARDINAUX_12, cardinal12, pad3 } from '../../engine/composer.js';
import { watchHeading, stopBoussole } from './boussole.js';

const R = 100; // rayon du cadran (viewBox 240 × 240, centre 120)

/** SVG d'un cadran à `n` positions ; `labels[i]` affiché tous les `every` crans. */
function dialSvg(id, n, labels, every = 1) {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2;
    const x = 120 + R * Math.cos(a);
    const y = 120 + R * Math.sin(a);
    // Cadran fin (heures / minutes) : libellés à l'intérieur de l'anneau, petits points sur l'anneau
    const lr = every === 1 ? R : R - 22;
    const lx = 120 + lr * Math.cos(a);
    const ly = 120 + lr * Math.sin(a);
    const lab = i % every === 0
      ? `<text x="${lx.toFixed(1)}" y="${(ly + 5).toFixed(1)}" class="dial-lab">${labels[i]}</text>` : '';
    return `<g class="dial-pt" data-i="${i}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${every === 1 ? 17 : 4}"/>${lab}</g>`;
  }).join('');
  return `
    <svg class="dial" data-dial="${id}" viewBox="0 0 240 240" role="slider" aria-label="${id}">
      <circle cx="120" cy="120" r="${R}" class="dial-ring"/>
      <line class="dial-hand" x1="120" y1="72" x2="120" y2="${120 - R + 12}"/>
      ${pts}
      <text x="120" y="134" class="dial-val" data-val>—</text>
    </svg>`;
}

/** Glisser / toucher sur un cadran → index de la position la plus proche. */
function bindDial(svg, n, onPick) {
  const pick = (e) => {
    const r = svg.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2);
    const y = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(x, y) < r.width * 0.12) return; // centre : pas de choix
    const a = (Math.atan2(y, x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI);
    onPick(Math.round((a / (2 * Math.PI)) * n) % n);
  };
  svg.addEventListener('pointerdown', (e) => { svg.setPointerCapture(e.pointerId); pick(e); });
  svg.addEventListener('pointermove', (e) => { if (svg.hasPointerCapture(e.pointerId)) pick(e); });
}

function setDial(svg, n, i, text) {
  const on = i === null ? null : Math.round(i) % n; // i peut être fractionnaire (boussole)
  $$('.dial-pt', svg).forEach((p) => p.classList.toggle('on', Number(p.dataset.i) === on));
  const hand = $('.dial-hand', svg);
  hand.style.display = i === null ? 'none' : '';
  if (i !== null) hand.setAttribute('transform', `rotate(${(i / n) * 360} 120 120)`);
  $('[data-val]', svg).textContent = text;
}

/** DIRECTION → onDone(3) pour « 3H », onDone('NNE'), ou onDone({ azimut: 45 }) avec la boussole. */
export function renderDirection(root, onDone) {
  const hours = Array.from({ length: 12 }, (_, i) => (i === 0 ? 12 : i));
  root.innerHTML = `
    <div class="dial-wrap">
      <div class="dial-col"><div class="dial-title">SECTEUR HORAIRE</div>${dialSvg('heures', 12, hours.map((h) => `${h}H`))}</div>
      <div class="dial-col"><div class="dial-title">POINTS CARDINAUX</div>${dialSvg('cardinaux', 12, CARDINAUX_12)}</div>
      <div class="dial-actions">
        <button class="btn-choice dial-compass" data-compass>🧭 ACTIVER LA BOUSSOLE</button>
        <button class="btn-choice dial-ok" data-ok disabled>Choisir une direction</button>
      </div>
    </div>`;
  const svgH = $('[data-dial="heures"]', root);
  const svgC = $('[data-dial="cardinaux"]', root);
  const ok = $('[data-ok]', root);
  const compassBtn = $('[data-compass]', root);
  let value = null; // 3 (→ 3H), 'NNE', ou { azimut } (boussole)
  const label = (v) => (typeof v === 'number' ? `${v}H` : typeof v === 'string' ? v : `${pad3(v.azimut)}° ${cardinal12(v.azimut)}`);
  const draw = (h, c, cText) => {
    setDial(svgH, 12, h, h === null ? '—' : `${hours[h]}H`);
    setDial(svgC, 12, c, c === null ? '—' : (cText ?? CARDINAUX_12[c]));
    ok.disabled = value === null;
    ok.textContent = value === null ? 'Choisir une direction' : `OK ✓ ${label(value)}`;
  };
  let last = null;
  const vib = (k) => { if (k !== last) navigator.vibrate?.(8); last = k; };
  // Toucher un cadran reprend la main sur la boussole
  const manual = () => { stopBoussole(); compassBtn.textContent = '🧭 ACTIVER LA BOUSSOLE'; compassBtn.classList.remove('selected'); };
  bindDial(svgH, 12, (i) => { manual(); value = hours[i]; vib(`h${i}`); draw(i, null); });
  bindDial(svgC, 12, (i) => { manual(); value = CARDINAUX_12[i]; vib(`c${i}`); draw(null, i); });
  // Boussole : pointer le haut du téléphone vers la cible ; l'aiguille du cadran cardinal suit, OK verrouille l'azimut
  compassBtn.addEventListener('click', () => {
    navigator.vibrate?.(15);
    compassBtn.textContent = '🧭 POINTEZ LA CIBLE…';
    compassBtn.classList.add('selected');
    watchHeading((deg) => {
      value = { azimut: Math.round(deg) % 360 };
      compassBtn.textContent = '🧭 BOUSSOLE ACTIVE · OK pour verrouiller';
      draw(null, deg / 30, `${pad3(deg)}°`);
    }, (msg) => { manual(); compassBtn.textContent = `⚠ ${msg}`; });
  });
  ok.addEventListener('click', () => { if (value === null) return; stopBoussole(); onDone(value); });
  draw(null, null);
}

/** HEURE → onDone(h, m). Valeur de départ : heure actuelle arrondie à 5 mn. */
export function renderHeure(root, onDone) {
  const now = new Date();
  let h = now.getHours();
  let m = Math.round(now.getMinutes() / 5) * 5;
  if (m === 60) { m = 0; h = (h + 1) % 24; }
  const two = (v) => String(v).padStart(2, '0');
  root.innerHTML = `
    <div class="dial-wrap">
      <div class="dial-col"><div class="dial-title">HEURES</div>${dialSvg('h', 24, Array.from({ length: 24 }, (_, i) => i), 2)}</div>
      <div class="dial-col"><div class="dial-title">MINUTES</div>${dialSvg('m', 60, Array.from({ length: 60 }, (_, i) => two(i)), 5)}</div>
      <button class="btn-choice dial-ok" data-ok></button>
    </div>`;
  const svgH = $('[data-dial="h"]', root);
  const svgM = $('[data-dial="m"]', root);
  const ok = $('[data-ok]', root);
  const draw = () => {
    setDial(svgH, 24, h, two(h));
    setDial(svgM, 60, m, two(m));
    ok.textContent = `OK ✓ ${two(h)}h${two(m)}`;
  };
  bindDial(svgH, 24, (i) => { if (i !== h) navigator.vibrate?.(8); h = i; draw(); });
  bindDial(svgM, 60, (i) => { if (i !== m) navigator.vibrate?.(8); m = i; draw(); });
  ok.addEventListener('click', () => onDone(h, m));
  draw();
}
