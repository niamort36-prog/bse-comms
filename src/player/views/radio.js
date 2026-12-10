// Docu → RÉGLAGES RADIO : choix du modèle, choix de l'action, puis animation pas
// à pas sur un schéma de la radio (touche à presser + écran après l'appui).
import { $, $$, esc } from '../../lib/dom.js';
import { RADIOS } from '../../radio/models/index.js';
import { highlightSvg } from '../../radio/radio-svg.js';
import { FAQ } from '../../radio/faq.js';
import { PMR446 } from '../../radio/models/uv5r.js';
import { analyse, offset, CTCSS } from '../../radio/freq.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tap = () => navigator.vibrate?.(15);
const KEY_NAMES = { 'J◄': 'JOYSTICK ◄', 'J►': 'JOYSTICK ►', 'J▲': 'JOYSTICK ▲', 'J▼': 'JOYSTICK ▼', 'J●': 'JOYSTICK (appui)', 'PRE▲': 'PRE ▲', 'PRE▼': 'PRE ▼', 'VOL▲': 'VOL ▲', 'VOL▼': 'VOL ▼', '*': '✱', '#': '#', VOL: 'VOLUME', CH: 'SÉLECTEUR', MENU: 'MENU / OK', BACK: '↩ RETOUR', '▲': '▲', '▼': '▼', 'PRE+': 'PRE +', 'PRE-': 'PRE −', 'VOL+': 'VOL +', 'VOL-': 'VOL −', KNOB: 'BOUTON MULTIFONCTION', CHK: 'BOUTON CANAL', 'A▲': '▲ (côté)', 'B▼': '▼ (côté)', MONI: 'MONI A/B' };

let run = 0; // jeton d'animation : toute nouvelle action annule la précédente
const lastValues = {}; // derniers paramètres saisis, par action

export function renderRadio(main, view = { screen: 'modeles' }) {
  run++;
  if (view.screen === 'modeles') return drawModels(main);
  if (view.screen === 'actions') return drawActions(main, view.model);
  if (view.screen === 'support') return drawSupport(main, view.model, view.action);
  if (view.screen === 'params') return drawParams(main, view.model, view.action, view.via ?? 'radio');
  return drawPlayer(main, view.model, view.action, view.step ?? 0, view.values ?? {}, view.via ?? 'radio');
}

/** Vignette de la radio (écran d'accueil de sa première procédure). */
function thumb(model) {
  try {
    return model.figure(model.actions[0].steps()[0].before);
  } catch {
    return '';
  }
}

function drawModels(main) {
  main.innerHTML = `
    <h1 class="screen-title">Réglages radio</h1>
    <p class="hint">Choisissez votre modèle de radio.</p>
    <div class="choices">${RADIOS.map((r, i) => `
      <button class="btn-choice radio-model" data-model="${i}">
        <span class="rm-thumb" aria-hidden="true">${thumb(r)}</span>
        <span class="rm-text">${i + 1}. ${esc(r.marque)} ${esc(r.nom)}<small>${esc(r.description)}</small></span></button>`).join('')}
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
    ${['uv5r', 'uv82'].includes(model.id) ? `
      <h2 class="step-title">Fréquences PMR446</h2>
      <table class="pmr-table"><tr><th>Canal</th>${PMR446.map((_, i) => `<th>${i + 1}</th>`).join('')}</tr>
        <tr><td>MHz</td>${PMR446.map(([f, m]) => `<td>${f}${m}</td>`).join('')}</tr>
        <tr><td>Saisie</td>${PMR446.map(([f, m]) => `<td>${roundUp(f, m)}</td>`).join('')}</tr></table>` : ''}
    ${FAQ[model.id]?.length ? `
      <h2 class="step-title">FAQ — ${esc(model.marque)} ${esc(model.nom)}</h2>
      <div class="faq">${FAQ[model.id].map(([q, r]) => `
        <details class="faq-item"><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join('')}</div>` : ''}
    <p class="hint radio-warn">⚠ ${esc(model.avertissement)}</p>
    <div class="actions">
      <button class="act act-back" data-back>← Modèles</button>
      <a class="act act-cancel" href="#/docu" style="display:grid;place-items:center;text-decoration:none">✖ Quitter</a>
    </div>`;
  $$('[data-action]', main).forEach((b) => b.addEventListener('click', () => {
    tap();
    const action = model.actions.find((a) => a.id === b.dataset.action);
    const sup = action.supports ?? ['radio'];
    if (model.kdu && sup.includes('radio') && sup.includes('kdu')) renderRadio(main, { screen: 'support', model, action });
    else openAction(main, model, action, sup[0]);
  }));
  $('[data-back]', main).addEventListener('click', () => renderRadio(main, { screen: 'modeles' }));
}

function openAction(main, model, action, via) {
  renderRadio(main, action.params ? { screen: 'params', model, action, via } : { screen: 'player', model, action, step: 0, via });
}

/** Réglage possible sur la radio ou sur le panneau déporté (KDU) : choix de l'appareil. */
function drawSupport(main, model, action) {
  const fig = (dev, via) => {
    try { return dev.figure(action.steps(undefined, via)[0].before); } catch { return ''; }
  };
  main.innerHTML = `
    <h1 class="screen-title">${esc(model.nom)} — ${esc(action.titre)}</h1>
    <p class="hint">Ce réglage se fait sur la radio ou sur le panneau déporté KDU. Sur quoi voulez-vous le faire ?</p>
    <div class="choices support-choices">
      <button class="btn-choice support-btn" data-via="radio"><span class="sp-fig" style="aspect-ratio:${model.ratio}">${fig(model, 'radio')}</span>📻 SUR LA RADIO</button>
      <button class="btn-choice support-btn" data-via="kdu"><span class="sp-fig" style="aspect-ratio:${model.kdu.ratio}">${fig(model.kdu, 'kdu')}</span>🎛 SUR LE KDU</button>
    </div>
    <div class="actions"><button class="act act-back" data-back>← Actions</button></div>`;
  $$('[data-via]', main).forEach((b) => b.addEventListener('click', () => { tap(); openAction(main, model, action, b.dataset.via); }));
  $('[data-back]', main).addEventListener('click', () => renderRadio(main, { screen: 'actions', model }));
}

/** Chiffres à taper : 3 décimales, arrondies au-dessus (ex. 446.00625 → 446.007). */
function roundUp(f, m) {
  const [mhz, dec] = f.split('.');
  return m && m !== '00' ? `${mhz}.${String(Number(dec) + 1).padStart(3, '0')}` : f;
}

function drawPlayer(main, model, action, index, values, via = 'radio') {
  const steps = action.steps(values, via);
  const dev = via === 'kdu' && model.kdu ? model.kdu : model; // appareil dessiné
  const step = steps[index];
  const last = index === steps.length - 1;
  const myRun = ++run;

  main.innerHTML = `
    <div class="radio-player">
      <div class="radio-figure ${dev === model ? '' : 'kdu-figure'}" style="aspect-ratio:${dev.ratio}">${dev.figure(step.before)}</div>
      <div class="radio-side">
        <div class="radio-head">${esc(model.nom)}${dev === model ? '' : ' · KDU'} · ${esc(action.titre)}</div>
        ${action.note && index === 0 ? `<p class="hint">ℹ ${esc(action.note)}</p>` : ''}
        <div class="radio-count">ÉTAPE ${index + 1} / ${steps.length}</div>
        <p class="radio-text">${esc(step.texte)}</p>
        <div class="radio-keys">${step.actions.map((a, i) => `
          <span class="radio-key" data-i="${i}">${esc(KEY_NAMES[a.key] ?? a.key)}${a.press === 'long' ? ' (long)' : ''}${a.repeat > 1 ? ` ×${a.repeat}` : ''}</span>`).join('<span class="sep">→</span>')}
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
    slot.innerHTML = dev.nested(step.before);
    hl.innerHTML = '';
    $$('.radio-key', main).forEach((k) => k.classList.remove('done', 'now'));
    await sleep(500);
    for (const [i, a] of step.actions.entries()) {
      if (token !== run || !svg.isConnected) return;
      const chip = $(`.radio-key[data-i="${i}"]`, main);
      chip?.classList.add('now');
      hl.innerHTML = highlightSvg(dev, a.key, a.press, a.repeat);
      $(`[data-key="${CSS.escape(a.key)}"]`, svg)?.classList.add('pressed');
      await sleep(a.press === 'long' ? 2000 : a.press === 'tourner' ? 1300 : 600 + 220 * Math.min((a.repeat ?? 1) - 1, 10));
      if (token !== run) return;
      $(`[data-key="${CSS.escape(a.key)}"]`, svg)?.classList.remove('pressed');
      slot.innerHTML = dev.nested(a.screen);
      navigator.vibrate?.(10);
      chip?.classList.replace('now', 'done');
      await sleep(step.actions.length > 3 ? 420 : 650);
    }
    // Dernière touche laissée en évidence pour mémoire
    if (token === run && step.actions.length) {
      const lastA = step.actions.at(-1);
      hl.innerHTML = highlightSvg(dev, lastA.key, lastA.press, lastA.repeat).replace('hl-ring', 'hl-ring hl-static');
    }
  }
  if (myRun === run) play();

  $('[data-replay]', main).addEventListener('click', () => { tap(); play(); });
  $('[data-next]', main).addEventListener('click', () => {
    tap();
    if (last) renderRadio(main, { screen: 'actions', model });
    else renderRadio(main, { screen: 'player', model, action, step: index + 1, values, via });
  });
  $('[data-quit]', main).addEventListener('click', () => { tap(); renderRadio(main, { screen: 'actions', model }); });
}

/** Paramètres de l'action (fréquence, canal, CTCSS, nom…) avant l'animation. */
function drawParams(main, model, action, via = 'radio') {
  const values = { ...Object.fromEntries(action.params.map((p) => [p.id, p.default])), ...lastValues[action.id] };
  const field = (p) => {
    const v = values[p.id];
    if (p.type === 'freq') {
      return `<div class="pfield" data-p="${p.id}">
        <label>${esc(p.label)}</label>
        <div class="pmr-chips">${PMR446.map(([f, m], i) => `<button type="button" class="btn-choice chip" data-set="${f}${m}">PMR ${i + 1}</button>`).join('')}</div>
        <input class="field-big" inputmode="decimal" value="${esc(v)}" placeholder="446.00625" data-input>
        <div class="pmsg" data-msg></div></div>`;
    }
    if (p.type === 'channel') {
      return `<div class="pfield" data-p="${p.id}"><label>${esc(p.label)}</label>
        <div class="pnum"><button type="button" class="btn-choice" data-step="-1">−</button>
        <input class="field-big" inputmode="numeric" value="${esc(v)}" data-input>
        <button type="button" class="btn-choice" data-step="1">+</button></div><div class="pmsg" data-msg></div></div>`;
    }
    if (p.type === 'tone') {
      return `<div class="pfield" data-p="${p.id}"><label>${esc(p.label)}</label>
        <select class="field-big" data-input>${['OFF', ...CTCSS].map((t) => `<option ${t === v ? 'selected' : ''} value="${t}">${t === 'OFF' ? 'Aucun (OFF)' : `${t} Hz`}</option>`).join('')}</select></div>`;
    }
    if (p.type === 'select') {
      return `<div class="pfield" data-p="${p.id}"><label>${esc(p.label)}</label>
        <div class="seg">${p.options.map((o) => `<button type="button" class="btn-choice ${o === v ? 'selected' : ''}" data-opt="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`;
    }
    return `<div class="pfield" data-p="${p.id}"><label>${esc(p.label)}</label>
      <input class="field-big" maxlength="${p.max ?? 12}" value="${esc(v)}" autocapitalize="characters" data-input></div>`;
  };

  main.innerHTML = `
    <h1 class="screen-title">${esc(model.nom)} — ${esc(action.titre)}</h1>
    ${action.note ? `<p class="hint">ℹ ${esc(action.note)}</p>` : ''}
    <form class="params">${action.params.map(field).join('')}
      <div class="pmsg pglobal" data-global></div>
      <div class="actions">
        <button type="button" class="act act-back" data-back>← Actions</button>
        <button type="submit" class="act act-ok" data-go>▶ LANCER L'ANIMATION</button>
      </div>
    </form>`;

  const form = $('form', main);
  /** Lit les valeurs et vérifie chaque champ. */
  const validate = () => {
    let ok = true;
    for (const p of action.params) {
      const box = $(`[data-p="${p.id}"]`, form);
      const input = $('[data-input]', box);
      if (input) values[p.id] = p.type === 'text' ? input.value.trim().toUpperCase() : input.value.trim();
      const msg = $('[data-msg]', box);
      if (p.type === 'freq') {
        const f = analyse(values[p.id]);
        // Chiffres à taper : UV-5R = 6 chiffres arrondis ; DM-32 = tous les chiffres significatifs
        const typed = model.id === 'prc148tri' ? (f.ok ? `chiffre par chiffre au bouton rotatif, ${f.label}` : '')
          : model.id === 'prc148' ? (f.ok ? `▲▼ ${f.label.slice(0, 6)} puis ${f.label.slice(6)}` : '')
          : model.id === 'fcs152' ? (f.ok ? `${f.label.slice(0, f.label.indexOf('.') + 5).replace('.', '')} puis ENT` : '')
          : ['hd1', 'hd2', 'prc152tri'].includes(model.id) ? (f.ok ? f.label.replace('.', '').padEnd(8, '0').slice(0, 8) : '')
          : model.id === 'uv25' ? (f.ok ? f.label.padEnd(9, '0').slice(0, 9).replace('.', '') : '')
          : ['uv5r', 'uv82'].includes(model.id)
          ? `${f.typed.join('')}${f.step !== '6.25K' ? ` (pas ${f.step})` : ''}`
          : (f.ok ? f.label.replace('.', '').replace(/0+$/, '').padEnd(4, '0') : '');
        msg.textContent = f.ok ? `✓ ${f.label} MHz — ${f.band}, ${model.id.startsWith('prc148') ? 'à régler' : 'à taper'} : ${typed}` : `✗ ${f.error}`;
        msg.classList.toggle('bad', !f.ok);
        ok &&= f.ok;
      }
      if (p.type === 'channel') {
        const n = Number(values[p.id]);
        const max = model.id === 'fcs152' ? 99 : model.id === 'prc152tri' ? 128 : 127;
        const good = Number.isInteger(n) && n >= 0 && n <= max;
        msg.textContent = good ? '' : `✗ Canal de 0 à ${max}`;
        msg.classList.toggle('bad', !good);
        ok &&= good;
      }
    }
    // Relais : affiche le décalage calculé automatiquement
    if (values.rx && values.tx) {
      const o = offset(values.rx, values.tx);
      $('[data-global]', form).textContent = o.ok
        ? (o.dir === 'OFF' ? 'Décalage nul : canal simplex.'
          : `Décalage calculé : ${o.dir} ${o.display} MHz (SFT-D « ${o.dir} »)${o.method === 'split' ? ' — hors pas de 10 kHz : méthode « split » (2 enregistrements).' : ''}`)
        : '';
    }
    $('[data-go]', form).disabled = !ok;
    return ok;
  };

  form.addEventListener('input', validate);
  form.addEventListener('change', validate);
  $$('[data-set]', form).forEach((b) => b.addEventListener('click', () => {
    tap();
    $('[data-input]', b.closest('.pfield')).value = b.dataset.set;
    validate();
  }));
  $$('[data-step]', form).forEach((b) => b.addEventListener('click', () => {
    tap();
    const input = $('[data-input]', b.closest('.pfield'));
    input.value = Math.min(127, Math.max(0, (Number(input.value) || 0) + Number(b.dataset.step)));
    validate();
  }));
  $$('[data-opt]', form).forEach((b) => b.addEventListener('click', () => {
    tap();
    const box = b.closest('.pfield');
    values[box.dataset.p] = b.dataset.opt;
    $$('[data-opt]', box).forEach((x) => x.classList.toggle('selected', x === b));
  }));
  $('[data-back]', form).addEventListener('click', () => renderRadio(main, { screen: 'actions', model }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validate()) return;
    tap();
    const clean = { ...values };
    for (const p of action.params) if (p.type === 'channel') clean[p.id] = Number(values[p.id]);
    lastValues[action.id] = clean;
    renderRadio(main, { screen: 'player', model, action, step: 0, values: clean, via });
  });
  validate();
}
