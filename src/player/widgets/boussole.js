// Étape « boussole » : azimut en pointant le téléphone puis « Verrouiller ».
// À gauche : rose des vents graduée qui suit le capteur.
// À droite : pavé de 8 directions disposé comme une boussole (repli sans capteur),
// le centre affiche l'azimut mesuré et sert de bouton VERROUILLER.
import { $, $$ } from '../../lib/dom.js';
import { cardinal, pad3 } from '../../engine/composer.js';

// Pavé 3 × 3 : position de chaque direction (null = centre)
const PAD = [['NO', 315], ['N', 0], ['NE', 45], ['O', 270], null, ['E', 90], ['SO', 225], ['S', 180], ['SE', 135]];

let cleanup = null;

/** Arrête l'écoute du capteur (à appeler en quittant l'étape). */
export function stopBoussole() {
  cleanup?.();
  cleanup = null;
}

/** Rose des vents graduée (SVG). */
function roseSvg() {
  let ticks = '';
  for (let d = 0; d < 360; d += 10) {
    const major = d % 45 === 0;
    const r1 = major ? 78 : 84;
    const a = (d * Math.PI) / 180;
    ticks += `<line x1="${100 + Math.sin(a) * r1}" y1="${100 - Math.cos(a) * r1}" x2="${100 + Math.sin(a) * 92}" y2="${100 - Math.cos(a) * 92}"
      stroke="currentColor" stroke-width="${major ? 3 : 1.5}"/>`;
  }
  const labels = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SO', 225], ['O', 270], ['NO', 315]].map(([l, d]) => {
    const a = (d * Math.PI) / 180;
    const r = d % 90 ? 58 : 62;
    return `<text x="${100 + Math.sin(a) * r}" y="${100 - Math.cos(a) * r + 6}" text-anchor="middle"
      class="${l === 'N' ? 'rose-n' : d % 90 ? 'rose-minor' : 'rose-major'}">${l}</text>`;
  }).join('');
  return `<svg viewBox="0 0 200 200" class="rose-svg"><circle cx="100" cy="100" r="96" class="rose-bg"/>
    <g id="rose-dial">${ticks}${labels}</g>
    <path d="M100 6 l9 18 h-18 z" class="rose-index"/></svg>`;
}

/** @param {(deg:number) => void} onDone */
/**
 * Écoute le cap du téléphone (lissé), pour les cadrans de l'écran DIRECTION.
 * À appeler après un appui (autorisation iPhone). stopBoussole() arrête l'écoute.
 * @param {(deg:number) => void} onHeading
 * @param {(msg:string) => void} onStatus message d'erreur (refus, capteur absent)
 */
export async function watchHeading(onHeading, onStatus) {
  stopBoussole();
  let sx = 0;
  let sy = 0;
  let got = false;
  const onOrientation = (e) => {
    let h = null;
    if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading; // iPhone
    else if (e.absolute && typeof e.alpha === 'number') h = 360 - e.alpha; // Android (absolu)
    if (h === null) return;
    const angle = screen.orientation?.angle ?? window.orientation ?? 0;
    h = (h + angle + 360) % 360;
    const r = (h * Math.PI) / 180;
    sx = sx * 0.8 + Math.sin(r) * 0.2;
    sy = sy * 0.8 + Math.cos(r) * 0.2;
    got = true;
    onHeading(((Math.atan2(sx, sy) * 180) / Math.PI + 360) % 360);
  };
  try {
    if (typeof DeviceOrientationEvent?.requestPermission === 'function') {
      const state = await DeviceOrientationEvent.requestPermission();
      if (state !== 'granted') throw new Error('refus');
    }
  } catch {
    onStatus('Boussole refusée : touchez la direction sur un cadran.');
    return;
  }
  const evt = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  window.addEventListener(evt, onOrientation);
  cleanup = () => window.removeEventListener(evt, onOrientation);
  setTimeout(() => { if (!got && cleanup) onStatus('Capteur absent ou instable : touchez la direction sur un cadran.'); }, 2000);
}

export function renderBoussole(root, onDone) {
  stopBoussole();
  root.innerHTML = `
    <div class="cmp-wrap">
      <div class="cmp-left">
        <div class="cmp-rose">${roseSvg()}</div>
        <button class="btn-choice cmp-enable" id="enable">📡 Activer la boussole</button>
      </div>
      <div class="cmp-side">
        <div class="cmp-pad">${PAD.map((p) => (p
          ? `<button class="btn-choice" data-deg="${p[1]}">${p[0]}</button>`
          : '<button class="btn-choice cmp-lock" id="lock" disabled><span id="azimut">---°</span><small>VERROUILLER</small></button>')).join('')}
        </div>
        <p class="hint" id="compass-msg">Pointez le haut du téléphone vers la cible, puis touchez le centre. Loin du métal · ±10-15°.</p>
      </div>
    </div>`;

  const msg = $('#compass-msg', root);
  const read = $('#azimut', root);
  const dial = $('#rose-dial', root);
  const lock = $('#lock', root);
  let heading = null;
  // Lissage (moyenne des sinus / cosinus, robuste au passage 359° → 0°)
  let sx = 0;
  let sy = 0;

  function onOrientation(e) {
    let h = null;
    if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading; // iPhone
    else if (e.absolute && typeof e.alpha === 'number') h = 360 - e.alpha; // Android (absolu)
    if (h === null) return;
    // L'app est tenue en paysage : on compense l'orientation de l'écran
    const angle = screen.orientation?.angle ?? window.orientation ?? 0;
    h = (h + angle + 360) % 360;
    const r = (h * Math.PI) / 180;
    sx = sx * 0.8 + Math.sin(r) * 0.2;
    sy = sy * 0.8 + Math.cos(r) * 0.2;
    heading = ((Math.atan2(sx, sy) * 180) / Math.PI + 360) % 360;
    read.textContent = `${pad3(heading)}° ${cardinal(heading)}`;
    dial.setAttribute('transform', `rotate(${-heading} 100 100)`);
    lock.disabled = false;
    $$('[data-deg]', root).forEach((b) => b.classList.toggle('selected', cardinal(heading) === b.textContent));
  }

  async function enable() {
    $('#enable', root).hidden = true;
    try {
      // iOS 13+ : autorisation explicite, uniquement après un appui
      if (typeof DeviceOrientationEvent?.requestPermission === 'function') {
        const state = await DeviceOrientationEvent.requestPermission();
        if (state !== 'granted') throw new Error('refus');
      }
    } catch {
      msg.textContent = 'Boussole refusée : touchez la direction approximative.';
      return;
    }
    const evt = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    window.addEventListener(evt, onOrientation);
    cleanup = () => window.removeEventListener(evt, onOrientation);
    setTimeout(() => {
      if (heading === null && cleanup) msg.textContent = 'Capteur absent ou instable : touchez la direction approximative.';
    }, 2000);
  }

  $('#enable', root).addEventListener('click', enable);
  // Android ne demande pas d'autorisation : démarrage direct
  if (typeof DeviceOrientationEvent?.requestPermission !== 'function') enable();

  lock.addEventListener('click', () => {
    if (heading === null) return;
    navigator.vibrate?.(40);
    const deg = Math.round(heading) % 360;
    stopBoussole();
    onDone(deg);
  });
  $$('[data-deg]', root).forEach((b) => b.addEventListener('click', () => {
    stopBoussole();
    onDone(Number(b.dataset.deg));
  }));
}
