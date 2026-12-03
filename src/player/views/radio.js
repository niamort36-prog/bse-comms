// Docu → RÉGLAGES RADIO : choix du modèle, choix de l'action, puis animation pas
// à pas sur un schéma de la radio (touche à presser + écran après l'appui).
import { $, $$, esc } from '../../lib/dom.js';
import { RADIOS } from '../../radio/models/index.js';
import { radioSvg, lcdNested, highlightSvg } from '../../radio/radio-svg.js';
import { PMR446 } from '../../radio/models/uv5r.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tap = () => navigator.vibrate?.(15);
const KEY_NAMES = { '*': '✱ SCAN', '#': '#', VOL: 'VOLUME', '▲': '▲', '▼': '▼' };

let run = 0; // jeton d'animation : toute nouvelle action annule la précédente

export function renderRadio(main, view = { screen: 'modeles' }) {
  run++;
  if (view.screen === 'modeles') return drawModels(main);
  if (view.screen === 'actions') return drawActions(main, view.model);
  return drawPlayer(main, view.model, view.action, view.step ?? 0);
}

function drawModels(main) {
  main.innerHTML = `
    <h1 class="screen-title">Réglages radio</h1>
    <p class="hint">Choisissez votre modèle de radio.</p>
    <div class="choices">${RADIOS.map((r, i) => `
      <button class="btn-choice radio-model" data-model="${i}">${i + 1}. ${esc(r.marque)} ${esc(r.nom)}
        <small>${esc(r.description)}</small></button>`).join('')}
      <button class="btn-choice" disabled>Autres modèles<small>bientôt</small></button>
    </div>
    <div class="actions"><a class="act act-back" href="#/docu" style="display:grid;place-items:center;text-decoration:none">← Docu</a></div>`;
  $$('[data-model]', main).forEach((b) => b.addEventListener('click', () => {
    tap();
    renderRadio(main, { screen: 'actions', model: RADIOS[Number(b.dataset.model)] });
  }));
}

function drawActions(main, model) {
  const groups = [...new Set(model.actions.map((a) => a.groupe))];
  main.innerHTML = `
    <h1 class="screen-title">${esc(model.marque)} ${esc(model.nom)} — que voulez-vous faire ?</h1>
    ${groups.map((g) => `
      <h2 class="step-title">${esc(g)}</h2>
      <div class="choices">${model.actions.filter((a) => a.groupe === g).map((a) => `
        <button class="btn-choice radio-action" data-action="${a.id}">${esc(a.titre)}</button>`).join('')}</div>`).join('')}
    ${model.id === 'uv5r' ? `
      <h2 class="step-title">Fréquences PMR446</h2>
      <table class="pmr-table"><tr><th>Canal</th>${PMR446.map((_, i) => `<th>${i + 1}</th>`).join('')}</tr>
        <tr><td>MHz</td>${PMR446.map(([f, m]) => `<td>${f}${m}</td>`).join('')}</tr>
        <tr><td>Saisie</td>${PMR446.map(([f, m]) => `<td>${roundUp(f, m)}</td>`).join('')}</tr></table>` : ''}
    <p class="hint radio-warn">⚠ ${esc(model.avertissement)}</p>
    <div class="actions">
      <button class="act act-back" data-back>← Modèles</button>
      <a class="act act-cancel" href="#/docu" style="display:grid;place-items:center;text-decoration:none">✖ Quitter</a>
    </div>`;
  $$('[data-action]', main).forEach((b) => b.addEventListener('click', () => {
    tap();
    renderRadio(main, { screen: 'player', model, action: model.actions.find((a) => a.id === b.dataset.action), step: 0 });
  }));
  $('[data-back]', main).addEventListener('click', () => renderRadio(main, { screen: 'modeles' }));
}

/** Chiffres à taper : 3 décimales, arrondies au-dessus (ex. 446.00625 → 446.007). */
function roundUp(f, m) {
  const [mhz, dec] = f.split('.');
  return m && m !== '00' ? `${mhz}.${String(Number(dec) + 1).padStart(3, '0')}` : f;
}

function drawPlayer(main, model, action, index) {
  const steps = action.steps();
  const step = steps[index];
  const last = index === steps.length - 1;
  const myRun = ++run;

  main.innerHTML = `
    <div class="radio-player">
      <div class="radio-figure">${radioSvg(model, step.before)}</div>
      <div class="radio-side">
        <div class="radio-head">${esc(model.nom)} · ${esc(action.titre)}</div>
        ${action.note && index === 0 ? `<p class="hint">ℹ ${esc(action.note)}</p>` : ''}
        <div class="radio-count">ÉTAPE ${index + 1} / ${steps.length}</div>
        <p class="radio-text">${esc(step.texte)}</p>
        <div class="radio-keys">${step.actions.map((a, i) => `
          <span class="radio-key" data-i="${i}">${esc(KEY_NAMES[a.key] ?? a.key)}${a.press === 'long' ? ' (long)' : ''}</span>`).join('<span class="sep">→</span>')}
        </div>
        <div class="actions radio-btns">
          <button class="act act-skip" data-replay>↻ Rejouer</button>
          <button class="act act-ok" data-next>${last ? 'Terminé ✓' : 'Étape suivante ▶'}</button>
          <button class="act act-cancel" data-quit>✖ Quitter</button>
        </div>
      </div>
    </div>`;

  const svg = $('.radio-svg', main);
  const hl = $('#rk-hl', svg);
  const slot = $('#lcd-slot', svg);

  async function play() {
    const token = ++run;
    slot.innerHTML = lcdNested(step.before);
    hl.innerHTML = '';
    $$('.radio-key', main).forEach((k) => k.classList.remove('done', 'now'));
    await sleep(500);
    for (const [i, a] of step.actions.entries()) {
      if (token !== run || !svg.isConnected) return;
      const chip = $(`.radio-key[data-i="${i}"]`, main);
      chip?.classList.add('now');
      hl.innerHTML = highlightSvg(model, a.key, a.press);
      $(`[data-key="${CSS.escape(a.key)}"]`, svg)?.classList.add('pressed');
      await sleep(a.press === 'long' ? 2000 : a.press === 'tourner' ? 1300 : 750);
      if (token !== run) return;
      $(`[data-key="${CSS.escape(a.key)}"]`, svg)?.classList.remove('pressed');
      slot.innerHTML = lcdNested(a.screen);
      navigator.vibrate?.(10);
      chip?.classList.replace('now', 'done');
      await sleep(step.actions.length > 3 ? 420 : 650);
    }
    // Dernière touche laissée en évidence pour mémoire
    if (token === run && step.actions.length) {
      const lastA = step.actions.at(-1);
      hl.innerHTML = highlightSvg(model, lastA.key, lastA.press).replace('hl-ring', 'hl-ring hl-static');
    }
  }
  if (myRun === run) play();

  $('[data-replay]', main).addEventListener('click', () => { tap(); play(); });
  $('[data-next]', main).addEventListener('click', () => {
    tap();
    if (last) renderRadio(main, { screen: 'actions', model });
    else renderRadio(main, { screen: 'player', model, action, step: index + 1 });
  });
  $('[data-quit]', main).addEventListener('click', () => { tap(); renderRadio(main, { screen: 'actions', model }); });
}
