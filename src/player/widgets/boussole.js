// Étape « boussole » : azimut en pointant le téléphone puis « Verrouiller ».
// Repli automatique : 8 boutons N · NE · E · SE · S · SO · O · NO.
import { $, $$ } from '../../lib/dom.js';
import { cardinal, pad3 } from '../../engine/composer.js';

const FALLBACK = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SO', 225], ['O', 270], ['NO', 315]];

let cleanup = null;

/** Arrête l'écoute du capteur (à appeler en quittant l'étape). */
export function stopBoussole() {
  cleanup?.();
  cleanup = null;
}

/** @param {(deg:number) => void} onDone */
export function renderBoussole(root, onDone) {
  stopBoussole();
  root.innerHTML = `
    <div class="boussole-wrap">
      <div class="rose-box">
        <div class="rose" id="rose">
          <span class="rose-n">N</span><span class="rose-e">E</span><span class="rose-s">S</span><span class="rose-o">O</span>
        </div>
        <div class="rose-needle"></div>
      </div>
      <div class="boussole-side">
        <div class="azimut-read" id="azimut">---°</div>
        <button class="btn-choice" id="enable">Activer la boussole</button>
        <button class="act act-ok" id="lock" disabled>VERROUILLER</button>
        <p class="hint" id="compass-msg">Pointez le haut du téléphone vers la direction. Éloignez-le des objets métalliques. Précision indicative ±10-15°.</p>
        <div class="fallback">${FALLBACK.map(([l, d], i) => `<button class="btn-choice" data-deg="${d}">${i + 1}. ${l}</button>`).join('')}</div>
      </div>
    </div>`;

  const msg = $('#compass-msg', root);
  const read = $('#azimut', root);
  const rose = $('#rose', root);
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
    rose.style.transform = `rotate(${-heading}deg)`;
    lock.disabled = false;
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
      msg.textContent = 'Boussole refusée : choisissez une direction approximative ci-dessous.';
      return;
    }
    const evt = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    window.addEventListener(evt, onOrientation);
    cleanup = () => window.removeEventListener(evt, onOrientation);
    // Aucun capteur au bout de 2 s : repli
    setTimeout(() => {
      if (heading === null && cleanup) msg.textContent = 'Capteur absent ou instable : choisissez une direction ci-dessous.';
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
