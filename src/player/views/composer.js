// COMPOSEUR de messages (§6) : une étape par écran, gros boutons, barre d'action.
// Toute la logique (étapes, codes, texte) est dans src/engine ; ici, l'affichage.
import arbo from '../../data/arbo.json';
import { $, $$, esc } from '../../lib/dom.js';
import { formatTime } from '../../lib/format.js';
import { createEngine } from '../../engine/composer.js';
import { getStore } from '../store.js';
import { setActiveTab } from './canaux.js';
import { renderMolette } from '../widgets/molette.js';
import { renderBoussole, stopBoussole } from '../widgets/boussole.js';
import { renderJauge } from '../widgets/jauge.js';
import { renderGrille } from '../widgets/grille.js';
import { renderDirection, renderHeure } from '../widgets/cadran.js';

const PAGE = 8; // max 8 boutons de choix par écran
const CERTITUDES = [['vu', 'VU'], ['entendu', 'ENTENDU'], ['suppose', 'SUPPOSÉ'], ['rapporte', 'RAPPORTÉ']];

let pending = null;

/** Ouvre le composeur. opts : { target?: {channelId}|{playerId}, urgence?: true } */
export function startCompose(opts = {}) {
  pending = opts;
  location.hash = '#/composer';
}

const tabLabel = (c) => (c.type === 'squad' ? `Canal ${c.name}` : c.type === 'faction' ? 'Canal Faction' : c.name);

export async function renderComposer(main, player, opts = pending ?? {}) {
  pending = null;
  const store = getStore(player);
  main.innerHTML = '<p class="hint">Chargement…</p>';
  try {
    await store.ready;
  } catch (err) {
    main.innerHTML = `<p class="hint">Composeur indisponible : ${esc(err.message)}</p>`;
    return;
  }

  const engine = createEngine(arbo, { library: store.library, squads: store.squads });
  const segs = [];
  const extras = { grid: null, certainty: 'vu', priority: 'normal' };
  let target = opts.target ?? null;
  let mode = 'step'; // step | dest | validation | vgrid
  let sub = null; // 'grid' : saisie de grille au sein d'une étape LIEU
  let page = 0;
  let destReturn = 'step'; // écran à retrouver après le choix du destinataire

  // Raccourci Urgence : catégorie 5, diffusée à TOUTE la partie (toutes factions + ORGA)
  if (opts.urgence) {
    const cat = arbo.categories.find((c) => c.urgence);
    segs.push(engine.choice(engine.step([]), cat));
    target = { all: true };
  }
  if (!target) mode = 'dest';

  // Urgence « Besoin d'un marshal » / « Problème matériel HRP » : catégorie 7 MARSHAL,
  // envoyée dans le canal MARSHAL commun à toutes les factions, sans alerte rouge.
  const marshalCat = arbo.categories.find((c) => c.code === 7);
  const marshalChannel = store.channels.find((c) => c.type === 'marshal');
  const isMarshal = () => segs[0]?.code === '7';
  function toMarshal(choice) {
    const cat0 = engine.step([]);
    segs.length = 0;
    segs.push(engine.choice(cat0, marshalCat));
    target = { channelId: marshalChannel.id };
    push(engine.choice(engine.step(segs), marshalCat.choix.find((c) => c.code === choice.code)));
  }

  const targetLabel = () => {
    if (!target) return '—';
    if (target.all) return 'TOUS';
    if (target.channelId) return tabLabel(store.channelsById[target.channelId] ?? { name: '?' });
    return store.playersById[target.playerId]?.callsign ?? '?';
  };

  main.innerHTML = `
    <div class="composer">
      <div class="compose-zone" id="zone"></div>
      <div class="crumbs" id="crumbs"></div>
      <div class="compose-body" id="cbody"></div>
      <div class="action-bar" id="abar"></div>
    </div>`;
  const root = $('.composer', main);
  const body = $('#cbody', main);
  const abar = $('#abar', main);

  // ------------------------------------------------------------------ actions
  const tap = () => navigator.vibrate?.(15);

  function push(seg) {
    tap();
    stopBoussole();
    segs.push(seg);
    sub = null;
    page = 0;
    draw();
  }

  function back() {
    tap();
    stopBoussole();
    if (mode === 'vgrid') mode = 'validation';
    else if (mode === 'dest') { if (!target) return exit(); mode = destReturn; }
    else if (sub) sub = null;
    else if (mode === 'validation') {
      mode = 'step';
      if (!engine.step(segs)) segs.pop(); // message complet : on revient sur la dernière étape
    } else if (target?.all && segs.length <= 1) return exit(); // urgence : pas d'autre catégorie
    else segs.pop();
    // Retour depuis un choix MARSHAL : on revient à l'écran URGENCE
    if (opts.urgence && isMarshal() && segs.length <= 1) {
      segs.length = 0;
      segs.push(engine.choice(engine.step([]), arbo.categories.find((c) => c.urgence)));
      target = { all: true };
    }
    page = 0;
    draw();
  }

  function exit(tabKey) {
    stopBoussole();
    document.removeEventListener('keydown', onKey);
    if (tabKey) setActiveTab(tabKey);
    location.hash = '#/canaux';
  }

  function manual(step) {
    if (step.etape === 'CATEGORIE') {
      // À l'étape 1, la saisie libre = catégorie 9 CUSTOM + texte
      const custom = arbo.categories.find((c) => c.libre);
      freeTextModal('MESSAGE LIBRE', (text) => {
        segs.push(engine.choice(step, custom));
        push(engine.free(engine.step(segs), text));
      });
      return;
    }
    freeTextModal(step.titre, (text) => push(engine.free(step, text)));
  }

  /** Envoie le message ; linked = enchaîner aussitôt un message lié à celui-ci. */
  async function send(linked = false) {
    const id = crypto.randomUUID();
    const r = engine.render(segs, extras);
    const cat = arbo.categories.find((c) => c.code === r.category);
    const segments = extras.grid && !engine.hasLocation(segs)
      ? [...segs, { etape: 'VALIDATION', code: `G${extras.grid}`, label: extras.grid, texte: extras.grid }]
      : segs;
    navigator.vibrate?.(60);
    const tabKey = target.channelId ? `c:${target.channelId}` : target.all ? null : 'directs';
    store.send(target, {
      id,
      replyTo: opts.linkTo ?? null,
      category: r.category,
      code: r.code,
      segments,
      text: r.text,
      certainty: cat?.certitude ? extras.certainty : null,
      priority: cat?.urgence ? 'urgent' : extras.priority,
      grid: extras.grid ?? segs.find((s) => s.code.startsWith('G'))?.texte ?? null,
    }).catch(() => { /* statut ✗ « Renvoyer » affiché dans le fil */ });
    if (linked) {
      // Nouveau message, même destinataire, rattaché au précédent (🔗)
      stopBoussole();
      document.removeEventListener('keydown', onKey);
      renderComposer(main, player, { target, linkTo: id, linkText: `${r.categoryText} : ${r.text}` });
      return;
    }
    if (target.playerId) setActiveTab('directs', target.playerId);
    exit(target.playerId ? null : tabKey);
  }

  // ------------------------------------------------------------------ affichage
  function drawZone() {
    const r = engine.render(segs, mode === 'validation' ? extras : {});
    const next = mode === 'step' ? engine.step(segs) : null;
    // Texte en cours (sans le point final tant que le message n'est pas validé)
    const text = mode === 'validation' ? r.text : r.text.replace(/\.$/, '');
    let hole = '';
    if (next) {
      const pre = next.liste?.prefixe && text ? `${next.liste.prefixe} ` : '';
      const sep = text && next.etape !== 'INFO' ? (next.liste?.jonction ?? ', ') : ' ';
      const what = next.etape === 'SUJET' ? 'SUJET' : next.titre;
      // Évite « azimut AZIMUT… » : le préfixe suffit quand il répète le titre
      const preShown = pre && pre.trim().toUpperCase() !== what ? pre : '';
      hole = `${esc(sep)}${esc(preShown)}<span class="ph">${esc(what)}…</span>`;
    }
    $('#zone', main).innerHTML = `
      <span class="zone-dest">${esc(targetLabel())} de ${esc(player.callsign)}</span>
      ${opts.linkTo ? '<span class="zone-link">🔗 suite</span>' : ''}
      <span class="zone-msg">${r.categoryText ? `<strong>${esc(r.categoryText)}</strong>${text ? ` : ${esc(text)}` : ' :'}` : ''}${hole}<span class="caret"></span></span>`;
    $('#crumbs', main).textContent = `${opts.linkText ? `🔗 Suite de « ${opts.linkText} » · ` : ''}… / ${r.breadcrumb.join(' / ')}`;
  }

  /** Barre d'action : [9 Saisie] [0 Ignorer] [← Retour] [✖ Annuler] [✓ Valider] */
  function drawActions(step) {
    const hasInfo = segs.length >= 2 && engine.render(segs).text;
    const btn = (cls, act, label, icon, enabled) =>
      `<button class="act ${cls}" data-act="${act}" ${enabled ? '' : 'disabled'}><span class="ico">${icon}</span><span class="lbl">${label}</span></button>`;
    if (mode === 'validation') {
      abar.innerHTML = btn('act-back', 'back', 'Retour', '←', true)
        + btn('act-cancel', 'cancel', 'Annuler', '✖', true)
        + `<button class="act act-manual" data-act="link" ${target && !target.all ? '' : 'disabled'}><span class="ico">🔗</span><span class="lbl">+ Lié</span></button>`
        + `<button class="act act-ok act-send" data-act="send" ${target ? '' : 'disabled'}>ENVOYER ✓</button>`;
    } else {
      abar.innerHTML = btn('act-manual', 'manual', 'Saisie', '⌨', mode === 'step' && !sub && (step?.canFree || step?.etape === 'CATEGORIE'))
        + btn('act-skip', 'skip', 'Ignorer', '⏭', mode === 'step' && step?.canSkip && !sub)
        + btn('act-back', 'back', 'Retour', '←', segs.length > 0 || sub || mode !== 'step')
        + btn('act-cancel', 'cancel', 'Annuler', '✖', true)
        + btn('act-ok', 'ok', 'Valider', '✓', mode === 'step' && Boolean(hasInfo));
    }
    $$('[data-act]', abar).forEach((b) => b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'manual') manual(step);
      if (act === 'skip') push(engine.skip(step));
      if (act === 'back') back();
      if (act === 'cancel') { tap(); exit(); }
      if (act === 'ok') { tap(); stopBoussole(); mode = 'validation'; draw(); }
      if (act === 'send') send();
      if (act === 'link') send(true);
    }));
  }

  function drawChoices(step) {
    const all = step.choices;
    // Plus de 8 choix (vocabulaire Custom) : 7 par page + bouton « Suite »
    const paged = all.length > PAGE;
    const size = paged ? PAGE - 1 : PAGE;
    const pages = Math.ceil(all.length / size) || 1;
    const items = all.slice(page * size, page * size + size);
    body.innerHTML = `
      <div class="choices">
        ${items.map((c, i) => `
          <button class="btn-choice ${c.dynamique ? 'dyn' : ''}" data-i="${page * size + i}" data-code="${esc(c.code)}">
            ${c.dynamique ? '★' : `${c.code}.`} ${esc(c.bouton)}</button>`).join('')}
        ${paged ? `<button class="btn-choice suite" data-next>SUITE ▸ <small>${page + 1}/${pages}</small></button>` : ''}
      </div>
      ${all.length ? '' : '<p class="hint">Aucun choix prédéfini : Saisie = texte libre, Ignorer = passer l’étape.</p>'}`;
    $$('[data-i]', body).forEach((b) => b.addEventListener('click', () => {
      const c = all[Number(b.dataset.i)];
      if (c.grille) { tap(); sub = 'grid'; draw(); return; }
      if (c.marshal && marshalCat && marshalChannel) { toMarshal(c); return; }
      push(engine.choice(step, c));
    }));
    $('[data-next]', body)?.addEventListener('click', () => { tap(); page = (page + 1) % pages; draw(); });
  }

  function drawStep(step) {
    if (sub === 'grid') {
      renderGrille(body, store.grid, (l, d) => push(engine.grid(step, l, d)));
      return;
    }
    if (step.type === 'molette') renderMolette(body, step.liste, (n) => push(engine.number(step, n)));
    else if (step.type === 'boussole') renderBoussole(body, (deg) => push(engine.azimut(step, deg)));
    else if (step.type === 'jauge') renderJauge(body, step.liste, (m) => push(engine.distance(step, m)));
    else if (step.type === 'grille') renderGrille(body, store.grid, (l, d) => push(engine.grid(step, l, d)));
    else if (step.type === 'direction') renderDirection(body, (v) => push(engine.direction(step, v)));
    else if (step.type === 'heure') renderHeure(body, (h, m) => push(engine.heure(step, h, m)));
    else if (step.type === 'texte') {
      body.innerHTML = `
        <form class="free-inline">
          <textarea class="field-big" name="t" maxlength="280" required placeholder="Votre message libre…"></textarea>
          <button class="act act-ok" type="submit">OK ✓</button>
        </form>`;
      $('textarea', body).focus();
      $('form', body).addEventListener('submit', (e) => {
        e.preventDefault();
        const t = e.target.t.value.trim();
        if (t) push(engine.free(step, t));
      });
    } else drawChoices(step);
  }

  function drawDest() {
    const players = [...store.players].sort((a, b) =>
      (store.squadsById[a.squad_id]?.sort ?? 99) - (store.squadsById[b.squad_id]?.sort ?? 99) || a.callsign.localeCompare(b.callsign));
    body.innerHTML = `
      <h2 class="step-title">DESTINATAIRE</h2>
      <div class="choices">${store.channels.map((c, i) => `
        <button class="btn-choice" data-ch="${c.id}">${i + 1}. ${esc(tabLabel(c))}</button>`).join('')}</div>
      ${players.length ? `<h2 class="step-title">DIRECT</h2>
      <div class="choices">${players.map((p) => `
        <button class="btn-choice" data-pl="${p.id}">${esc(p.callsign)} <small>${esc(store.squadsById[p.squad_id]?.name ?? '')}</small></button>`).join('')}</div>` : ''}`;
    const pick = (t) => { tap(); target = t; mode = destReturn; draw(); };
    $$('[data-ch]', body).forEach((b) => b.addEventListener('click', () => pick({ channelId: b.dataset.ch })));
    $$('[data-pl]', body).forEach((b) => b.addEventListener('click', () => pick({ playerId: b.dataset.pl })));
  }

  function drawValidation() {
    const r = engine.render(segs, extras);
    const cat = arbo.categories.find((c) => c.code === r.category);
    const squad = player.squadName ? ` (${player.squadName})` : '';
    body.innerHTML = `
      <div class="validation">
        <div class="kv">Destinataire : <strong>${esc(targetLabel())}</strong>
          ${target?.all ? '<span class="muted">(toutes les factions + ORGA)</span>'
            : isMarshal() ? '<span class="muted">(canal commun à toutes les factions, sans alerte)</span>'
            : '<button class="btn-mini" data-dest>Modifier</button>'}</div>
        <div class="kv">Émetteur : <strong>${esc(player.callsign)}${esc(squad)}</strong> · ${formatTime(new Date().toISOString())}
          · Code <strong>[${esc(r.code)}]</strong></div>
        ${cat?.certitude ? `
          <div class="seg seg-4">${CERTITUDES.map(([v, l]) => `
            <button class="btn-choice ${extras.certainty === v ? 'selected' : ''}" data-cert="${v}">${l}</button>`).join('')}</div>` : ''}
        <div class="seg seg-4">
          <button class="btn-choice ${extras.priority === 'normal' && !cat?.urgence ? 'selected' : ''}" data-prio="normal" ${cat?.urgence ? 'disabled' : ''}>NORMAL</button>
          <button class="btn-choice prio-urgent ${extras.priority === 'urgent' || cat?.urgence ? 'selected' : ''}" data-prio="urgent">URGENT</button>
          ${engine.hasLocation(segs) ? '' : `<button class="btn-choice ${extras.grid ? 'selected' : ''}" data-grid>GRILLE ${esc(extras.grid ?? '—')}</button>`}
        </div>
      </div>`;
    $('[data-dest]', body)?.addEventListener('click', () => { tap(); destReturn = 'validation'; mode = 'dest'; draw(); });
    $$('[data-cert]', body).forEach((b) => b.addEventListener('click', () => { tap(); extras.certainty = b.dataset.cert; draw(); }));
    $$('[data-prio]', body).forEach((b) => b.addEventListener('click', () => { tap(); extras.priority = b.dataset.prio; draw(); }));
    $('[data-grid]', body)?.addEventListener('click', () => {
      tap();
      if (extras.grid) { extras.grid = null; draw(); return; } // second appui : retire la grille
      mode = 'vgrid';
      draw();
    });
  }

  function draw() {
    if (!root.isConnected) return;
    let step = null;
    if (mode === 'step') {
      step = engine.step(segs);
      if (!step) mode = 'validation'; // fin de branche : écran de validation automatique
    }
    drawZone();
    if (mode === 'dest') drawDest();
    else if (mode === 'validation') drawValidation();
    else if (mode === 'vgrid') {
      renderGrille(body, store.grid, (l, d) => { tap(); extras.grid = `${l}${d}`; mode = 'validation'; draw(); });
    } else drawStep(step);
    root.dataset.mode = mode;
    drawActions(step);
  }

  // Clavier physique (tests sur PC) : 1-8 choix, 9 saisie, 0 ignorer, Retour arrière, Échap, Entrée
  function onKey(e) {
    if (!root.isConnected) return document.removeEventListener('keydown', onKey);
    if (e.target.closest('input, textarea')) return;
    const press = (sel) => $(sel, root)?.click();
    if (/^[1-8]$/.test(e.key)) press(`.choices [data-code="${e.key}"]`);
    else if (e.key === '9') press('[data-act="manual"]');
    else if (e.key === '0') press('[data-act="skip"]');
    else if (e.key === 'Backspace') press('[data-act="back"]');
    else if (e.key === 'Escape') press('[data-act="cancel"]');
    else if (e.key === 'Enter') press(mode === 'validation' ? '[data-act="send"]' : '[data-act="ok"]');
  }
  document.addEventListener('keydown', onKey);

  draw();
}

/** Fenêtre de saisie libre (bouton « 9. Saisie manuelle »). */
function freeTextModal(title, onOk) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <form class="compose-free">
      <div class="hint">Saisie manuelle — <strong>${esc(title)}</strong></div>
      <input class="field-big" name="t" maxlength="200" required autocomplete="off" placeholder="Mot ou expression…">
      <div class="actions">
        <button type="button" class="act act-cancel" data-cancel>Annuler</button>
        <button type="submit" class="act act-ok">OK ✓</button>
      </div>
    </form>`;
  const close = () => overlay.remove();
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('[data-cancel]')) close();
  });
  $('form', overlay).addEventListener('submit', (e) => {
    e.preventDefault();
    const t = e.target.t.value.trim();
    if (!t) return;
    close();
    onOk(t);
  });
  document.body.append(overlay);
  $('input', overlay).focus();
}
