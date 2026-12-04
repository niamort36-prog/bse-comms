// Écran CANAUX (§5) : onglets des canaux + Directs, fil temps réel, non-lus.
// Chaque message est une carte lisible (catégorie en couleur, émetteur → destinataire,
// heure, code). Barre du canal : lecture vocale on/off, mode de notification, vue
// combinée (canal + directs côte à côte). « Message… » ouvre le composeur.
import { $, $$, esc } from '../../lib/dom.js';
import { startCompose } from './composer.js';
import arbo from '../../data/arbo.json';
import { formatMessage, formatTime } from '../../lib/format.js';
import { repliesFor, buildReply } from '../../engine/replies.js';
import { orderedChannels, getPrefs, setPref, ttsOn, toggleTts, alertConf, setAlertConf, alertMark } from '../prefs.js';
import { RINGTONES, VIBRATIONS, preview } from '../alerts.js';
import { speak, speechSupported } from '../speech.js';
import { oralFor } from '../incoming.js';
import { getSettings } from '../../lib/settings.js';
import { getStore, refreshPlayers } from '../store.js';

// Onglet / conversation directe ouverts (conservés entre deux affichages)
let activeTab = null; // 'c:<canal>' | 'directs'
let activeDirect = null; // id du joueur en conversation directe

/** Ouvre un onglet au prochain affichage ('c:<canal>' ou 'directs' + joueur). */
export function setActiveTab(key, directId = null) {
  activeTab = key;
  activeDirect = directId;
}

const tabLabel = (c) => (c.type === 'squad' ? `Canal ${c.name}` : c.name);

// Modes de notification (cycle au toucher)

export async function renderCanaux(main, player) {
  const store = getStore(player);
  main.innerHTML = '<p class="hint">Chargement des canaux…</p>';
  try {
    await store.ready;
  } catch (err) {
    main.innerHTML = `<p class="hint">Canaux indisponibles : ${esc(err.message)}</p>`;
    return;
  }
  const visible = orderedChannels(store.channels);
  if (!activeTab || (activeTab !== 'directs' && !visible.some((c) => `c:${c.id}` === activeTab))) {
    activeTab = visible[0] ? `c:${visible[0].id}` : 'directs';
  }

  main.innerHTML = `
    <div class="pins" id="pins"></div>
    <nav class="chan-tabs" id="tabs"></nav>
    <div class="chan-bar" id="chanbar"></div>
    <div class="read-body" id="body">
      <div class="feed" id="feed-wrap">
        <button class="btn-message win-write" id="write">✎ Message…</button>
        <div id="feed"></div></div>
      <aside class="feed side-directs" id="side">
        <button class="btn-message win-write" id="write-direct" title="Message direct à un joueur">✎ Message…</button>
        <div class="side-head">✉ DIRECTS</div><div id="side-feed"></div></aside>
    </div>`;
  const root = main.firstElementChild;

  const draw = () => {
    drawPins(main, store);
    drawFeed(main, store); // d'abord : marque la conversation affichée comme lue
    drawSide(main, store);
    drawTabs(main, store);
    drawBar(main, store);
  };

  // URGENCES épinglées : acquittement par l'ORGA
  $('#pins', main).addEventListener('click', async (e) => {
    const id = e.target.closest('[data-ack]')?.dataset.ack;
    if (!id) return;
    navigator.vibrate?.(30);
    try { await store.ack(id); } catch (err) { alert(`Acquittement impossible : ${err.message}`); }
    draw();
  });

  // Onglets : appui court = ouvrir ; appui LONG = menu de réglages du canal
  let tabTimer = null;
  let tabLong = false;
  const tabs = $('#tabs', main);
  tabs.addEventListener('pointerdown', (e) => {
    const tab = e.target.closest('[data-tab]')?.dataset.tab;
    tabLong = false;
    if (!tab || tab === 'more') return;
    tabTimer = setTimeout(() => {
      tabLong = true;
      navigator.vibrate?.(40);
      openTabMenu(store, tab, draw);
    }, 550);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => tabs.addEventListener(ev, () => clearTimeout(tabTimer)));
  tabs.addEventListener('contextmenu', (e) => e.preventDefault());
  tabs.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]')?.dataset.tab;
    if (!tab || tabLong) return;
    navigator.vibrate?.(15);
    if (tab === 'more') return openMoreMenu(store, (key) => { activeTab = key; activeDirect = null; draw(); });
    activeTab = tab;
    activeDirect = null;
    if (tab === 'directs') refreshPlayers(store).then(draw);
    draw();
  });


  // Gestes sur les messages (fil principal et panneau des directs)
  let pressTimer = null;
  let longPressed = false;
  for (const el of [$('#feed', main), $('#side-feed', main)]) {
    el.addEventListener('click', (e) => {
      const direct = e.target.closest('[data-direct]')?.dataset.direct;
      if (direct) {
        navigator.vibrate?.(15);
        activeTab = 'directs';
        activeDirect = direct === 'back' ? null : direct;
        draw();
        return;
      }
      const retry = e.target.closest('[data-retry]')?.dataset.retry;
      if (retry) return store.retry(retry);
      // Appui court : relire le message à voix haute
      const msgEl = e.target.closest('[data-id]');
      if (msgEl && !longPressed && speechSupported) speak(oralFor(store, store.get(msgEl.dataset.id)));
    });
    // Appui long sur un message reçu : réponses rapides
    el.addEventListener('pointerdown', (e) => {
      const msgEl = e.target.closest('[data-id]');
      longPressed = false;
      if (!msgEl) return;
      pressTimer = setTimeout(() => {
        longPressed = true;
        const msg = store.get(msgEl.dataset.id);
        if (msg && msg.sender_player_id !== player.playerId) openReplies(store, msg);
      }, 550);
    });
    const cancelPress = () => clearTimeout(pressTimer);
    ['pointerup', 'pointerleave', 'pointercancel', 'scroll'].forEach((ev) => el.addEventListener(ev, cancelPress, { passive: true }));
    el.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-id]')) e.preventDefault(); });
  }

  $('#write', main).addEventListener('click', () => {
    navigator.vibrate?.(15);
    const target = currentTarget(store);
    // Sans conversation ouverte (liste des directs) : le composeur demandera le destinataire
    startCompose(target ? { target: target.channelId ? { channelId: target.channelId } : { playerId: target.playerId } } : {});
  });
  // Fenêtre des directs (vue combinée) : son propre bouton, le composeur demande le destinataire
  $('#write-direct', main).addEventListener('click', () => { navigator.vibrate?.(15); startCompose({}); });

  draw();
  // Mise à jour en direct ; on se désabonne quand l'écran est quitté
  // (les alertes son / vibration / voix sont gérées par incoming.js)
  const off = store.onChange(() => {
    if (!root.isConnected) return off();
    draw();
  });
}

/** Clé de la conversation affichée. */
function currentKey() {
  return activeTab === 'directs' ? (activeDirect ? `d:${activeDirect}` : 'directs') : activeTab;
}

/** Destinataire du bouton « Message… » selon l'onglet courant. */
function currentTarget(store) {
  if (activeTab === 'directs') {
    if (!activeDirect) return null;
    return { playerId: activeDirect, label: store.playersById[activeDirect]?.callsign };
  }
  const ch = store.channelsById[activeTab.slice(2)];
  return { channelId: ch.id, label: tabLabel(ch) };
}

function badge(n) {
  return n ? `<span class="badge-unread">${n > 99 ? '99+' : n}</span>` : '';
}

function drawTabs(main, store) {
  const prefs = getPrefs();
  const all = orderedChannels(store.channels);
  // Nombre d'onglets limité (Réglages > Mes canaux) : les autres passent dans « ⋯ »
  const max = prefs.maxTabs || all.length;
  let shown = all.slice(0, max);
  const rest = all.slice(max);
  const activeInRest = rest.find((c) => `c:${c.id}` === activeTab);
  if (activeInRest) shown = [...shown, activeInRest];
  const others = rest.filter((c) => c !== activeInRest);
  const restUnread = others.reduce((n, c) => n + store.unread(`c:${c.id}`), 0);
  $('#tabs', main).innerHTML = [
    ...shown.map((c) => {
      const key = `c:${c.id}`;
      // Petits témoins : voix active, notification non sonore
      const marks = `${ttsOn(key) ? '<i>🔊</i>' : ''}${alertMark(key) ? `<i>${alertMark(key)}</i>` : ''}`;
      return `<button class="chan-tab ${key === activeTab ? 'active' : ''}" data-tab="${key}" title="Maintenir pour régler ce canal">
        ${esc(tabLabel(c))}${marks}${key === activeTab ? '' : badge(store.unread(key))}</button>`;
    }),
    others.length ? `<button class="chan-tab more" data-tab="more" title="Autres canaux">⋯ ${others.length}${badge(restUnread)}</button>` : '',
    `<button class="chan-tab ${activeTab === 'directs' ? 'active' : ''}" data-tab="directs" title="Maintenir pour régler les directs">
      ✉ Directs${alertMark('ping') ? `<i>${alertMark('ping')}</i>` : ''}${badge(store.unreadDirects())}</button>`,
  ].join('');
}

/** Barre affichée seulement dans une conversation directe (retour à la liste). */
function drawBar(main, store) {
  const prefs = getPrefs();
  const isDirects = activeTab === 'directs';
  const bar = $('#chanbar', main);
  if (isDirects && activeDirect) {
    bar.hidden = false;
    bar.innerHTML = `<button class="bar-btn" data-direct-back>←</button>
      <span class="bar-title">✉ ${esc(store.playersById[activeDirect]?.callsign ?? '?')}</span>`;
    $('[data-direct-back]', bar).addEventListener('click', () => { activeDirect = null; renderAgain(main, store); });
  } else {
    bar.hidden = true;
    bar.innerHTML = '';
  }
  // Vue combinée : panneau des directs à droite (uniquement sur un canal)
  $('#body', main).classList.toggle('split', Boolean(prefs.split) && !isDirects);
}

/** Fenêtre générique au-dessus de l'écran. */
function sheet(html, onClick) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `<div class="compose-free tab-menu">${html}</div>`;
  const close = () => overlay.remove();
  const openedAt = Date.now();
  overlay.addEventListener('click', (e) => {
    // Le doigt qui se relève après l'appui long ne doit rien déclencher dans la fenêtre
    if (Date.now() - openedAt < 450) return;
    if (e.target === overlay || e.target.closest('[data-close]')) return close();
    onClick(e, close);
  });
  window.getSelection()?.removeAllRanges();
  document.body.append(overlay);
  return close;
}

/** Appui long sur un onglet : réglages de ce canal (notification, voix, position, masquer). */
function openTabMenu(store, key, redraw) {
  const isDirects = key === 'directs';
  const allKeys = orderedChannels(store.channels, { includeHidden: true }).map((c) => `c:${c.id}`);
  const name = isDirects ? '✉ Directs' : tabLabel(store.channelsById[key.slice(2)]);
  const render = () => {
    const p = getPrefs();
    const conf = alertConf(isDirects ? 'ping' : key);
    return `
      <div class="tm-head"><strong>${esc(name)}</strong><button class="btn-icon" data-close>✖</button></div>
      <div class="tm-label">🔔 Sonnerie${isDirects ? ' (messages qui vous visent)' : ''} · appui = écouter</div>
      <div class="seg tm-grid">${Object.entries(RINGTONES).map(([id, r]) => `
        <button class="btn-choice ${id === conf.son ? 'selected' : ''}" data-son="${id}">${r.label}</button>`).join('')}</div>
      <div class="tm-label">📳 Vibration · appui = essayer</div>
      <div class="seg tm-grid">${Object.entries(VIBRATIONS).map(([id, v]) => `
        <button class="btn-choice ${id === conf.vib ? 'selected' : ''}" data-vib="${id}">${v.label}</button>`).join('')}</div>
      ${isDirects ? '' : `
        <div class="tm-label">Lecture vocale de ce canal</div>
        <div class="seg">
          <button class="btn-choice ${ttsOn(key) ? 'selected' : ''}" data-tts="on">🔊 Voix ON</button>
          <button class="btn-choice ${ttsOn(key) ? '' : 'selected'}" data-tts="off">🔇 Voix OFF</button>
        </div>
        <div class="tm-label">Onglet</div>
        <div class="seg">
          <button class="btn-choice" data-move="-1">◀ Avant</button>
          <button class="btn-choice" data-move="1">Après ▶</button>
          <button class="btn-choice" data-hide>Masquer</button>
        </div>`}
      <div class="tm-label">Affichage</div>
      <div class="seg"><button class="btn-choice ${p.split ? 'selected' : ''}" data-split>⧉ Directs à côté du canal : ${p.split ? 'OUI' : 'NON'}</button></div>
      <a class="tm-all" href="#/reglages" data-close>⚙ Tous les réglages des canaux</a>`;
  };
  const close = sheet(render(), (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    navigator.vibrate?.(15);
    const p = getPrefs();
    if (t.dataset.son || t.dataset.vib) {
      const patch = t.dataset.son ? { son: t.dataset.son } : { vib: t.dataset.vib };
      setAlertConf(isDirects ? 'ping' : key, patch);
      preview(patch);
    }
    if (t.dataset.tts && (t.dataset.tts === 'on') !== ttsOn(key)) toggleTts(key, allKeys);
    if (t.dataset.move) {
      const ids = orderedChannels(store.channels, { includeHidden: true }).map((c) => c.id);
      const i = ids.indexOf(key.slice(2));
      const j = i + Number(t.dataset.move);
      if (j >= 0 && j < ids.length) { [ids[i], ids[j]] = [ids[j], ids[i]]; setPref('order', ids); }
    }
    if (t.dataset.hide !== undefined) {
      setPref('hidden', [...new Set([...p.hidden, key.slice(2)])]);
      if (activeTab === key) activeTab = null;
      close();
      redraw();
      return;
    }
    if (t.dataset.split !== undefined) setPref('split', !p.split);
    $('.tab-menu', document).innerHTML = render();
    redraw();
  });
}

/** Onglet « ⋯ » : liste des canaux au-delà du nombre d'onglets choisi. */
function openMoreMenu(store, onPick) {
  const prefs = getPrefs();
  const all = orderedChannels(store.channels);
  const rest = all.slice(prefs.maxTabs || all.length);
  sheet(`
    <div class="tm-head"><strong>Autres canaux</strong><button class="btn-icon" data-close>✖</button></div>
    <div class="choices">${rest.map((c) => `
      <button class="btn-choice" data-pick="c:${c.id}">${esc(tabLabel(c))}${badge(store.unread(`c:${c.id}`))}</button>`).join('')}</div>`,
  (e, close) => {
    const k = e.target.closest('[data-pick]')?.dataset.pick;
    if (!k) return;
    close();
    onPick(k);
  });
}

function renderAgain(main, store) {
  drawFeed(main, store);
  drawSide(main, store);
  drawTabs(main, store);
  drawBar(main, store);
}

const CAT_CLASS = { 1: 'sitrep', 2: 'rens', 3: 'ordre', 4: 'requete', 5: 'urgence', 6: 'reponse', 7: 'marshal', 9: 'custom' };

/** Une carte de message. `withDest` : afficher le destinataire (vue mélangée des directs). */
function card(m, store, { withDest = true } = {}) {
  const me = store.player.playerId;
  const ctx = { channelsById: store.channelsById, playersById: store.playersById, showCode: getSettings().showCode };
  const f = formatMessage(m, ctx);
  const mine = m.sender_player_id === me;
  const status = !mine ? ''
    : m._status === 'pending' ? '<span class="cm-status" title="En attente de réseau">⏳</span>'
      : m._status === 'error' ? `<button class="retry" data-retry="${m.id}" title="${esc(m._error)}">✗ Renvoyer</button>`
        : '<span class="cm-status" title="Envoyé">✓</span>';
  // Lien vers un autre message : réponse rapide (↩) ou message lié (🔗)
  const orig = m.reply_to && store.get(m.reply_to);
  const ref = orig
    ? `<div class="cm-ref">${m.category === 6 ? '↩ réponse à' : '🔗 suite de'} ${formatTime(orig.created_at || orig.client_created_at)} ${esc(orig.sender_callsign)} · « ${esc(orig.text.slice(0, 60))}${orig.text.length > 60 ? '…' : ''} »</div>`
    : '';
  const linked = orig && m.category !== 6;
  return `<div class="cm ${mine ? 'mine' : ''} ${m.priority === 'urgent' ? 'urgent' : ''} ${linked ? 'linked' : ''}" data-id="${m.id}">
    <div class="cm-head">
      <span class="cm-cat cat-${CAT_CLASS[m.category] ?? 'custom'}">${esc(f.category)}</span>
      <span class="cm-who"><b>${esc(f.from)}</b>${withDest ? ` → ${esc(f.dest)}` : ''}</span>
      <span class="cm-time">${f.time}</span>
      ${f.code ? `<span class="cm-code">${esc(f.code)}</span>` : ''}
      ${status}
    </div>
    ${ref}
    <div class="cm-text">${esc(f.text)}</div>
  </div>`;
}

function drawFeed(main, store) {
  const feed = $('#feed', main);
  const write = $('#write', main);

  // Onglet Directs sans conversation ouverte : liste des joueurs de la faction, par escouade
  if (activeTab === 'directs' && !activeDirect) {
    const squad = (p) => store.squadsById[p.squad_id];
    const sorted = [...store.players].sort((a, b) =>
      (squad(a)?.sort ?? 999) - (squad(b)?.sort ?? 999) || a.callsign.localeCompare(b.callsign));
    feed.innerHTML = sorted.length
      ? `<div class="direct-list">${sorted.map((p) => `
          <button class="btn-choice" data-direct="${p.id}">${esc(p.callsign)} <small>${esc(squad(p)?.name || (p.role === 'orga' ? 'ORGA' : ''))}</small>${badge(store.unread(`d:${p.id}`))}</button>`).join('')}</div>`
      : '<div class="muted-line">Aucun autre joueur de votre faction connecté pour l\'instant.</div>';
    write.textContent = '✎ Message…';
    return;
  }

  const key = currentKey();
  write.textContent = '✎ Message…';
  let list = store.list(key);
  if (activeTab !== 'directs') {
    // Réponses (en direct) à un message de ce canal : affichées aussi ici, pour garder le fil
    const chId = key.slice(2);
    const replies = store.all().filter((m) => m.reply_to && m.recipient_player_id && store.get(m.reply_to)?.channel_id === chId);
    // Urgences générales (à toute la partie) : visibles dans chaque canal
    list = [...list, ...replies, ...store.list('u:all')].sort((a, b) =>
      Date.parse(a.created_at || a.client_created_at) - Date.parse(b.created_at || b.client_created_at));
  }
  const cards = list.map((m) => card(m, store, { withDest: activeTab !== 'directs' })).join('');
  feed.innerHTML = cards || '<div class="muted-line">Aucun message sur ce canal.</div>';
  store.markRead(key);
  feed.scrollTop = feed.scrollHeight; // défilement automatique vers le plus récent
}

/** Panneau des directs (vue combinée) : toutes les conversations directes, dans l'ordre. */
function drawSide(main, store) {
  const side = $('#side-feed', main);
  if (!getPrefs().split || activeTab === 'directs') { side.innerHTML = ''; return; }
  const me = store.player.playerId;
  const keys = new Set(store.players.map((p) => `d:${p.id}`));
  const all = [...keys].flatMap((k) => store.list(k))
    .sort((a, b) => Date.parse(a.created_at || a.client_created_at) - Date.parse(b.created_at || b.client_created_at));
  side.innerHTML = all.map((m) => {
    const other = m.sender_player_id === me ? m.recipient_player_id : m.sender_player_id;
    return `${card(m, store)}<button class="side-open" data-direct="${other}">↪ ouvrir</button>`;
  }).join('') || '<div class="muted-line">Aucun message direct.</div>';
  keys.forEach((k) => store.markRead(k));
  side.scrollTop = side.scrollHeight;
}

/** Bandeau rouge des URGENCES non acquittées (bouton ACQUITTER pour l'ORGA). */
function drawPins(main, store) {
  const pins = store.pinnedUrgences();
  const isOrga = store.player.role === 'orga';
  $('#pins', main).innerHTML = pins.map((m) => `
    <div class="pin">
      <span>⚠ ${formatTime(m.created_at || m.client_created_at)} ${esc(m.sender_callsign)} — ${esc(m.text)}</span>
      ${isOrga ? `<button class="pin-ack" data-ack="${m.id}">ACQUITTER</button>` : '<span class="pin-wait">en attente ORGA</span>'}
    </div>`).join('');
}

/** Réponses rapides : nouveau message court, adressé à l'émetteur d'origine. */
function openReplies(store, msg) {
  const choices = repliesFor(arbo, msg.category);
  if (!choices.length) return;
  navigator.vibrate?.(40);
  const sender = store.playersById[msg.sender_player_id];
  // Émetteur de ma faction : message direct ; sinon (ORGA…) : réponse sur le même canal
  const target = sender && (sender.faction_id === store.player.factionId || store.player.role === 'orga')
    ? { playerId: msg.sender_player_id }
    : msg.channel_id ? { channelId: msg.channel_id } : { playerId: msg.sender_player_id };
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="compose-free reply-menu">
      <div class="hint">Réponse rapide à <strong>${esc(msg.sender_callsign)}</strong> — « ${esc(msg.text)} »</div>
      <div class="choices">${choices.map((c) => `
        <button class="btn-choice" data-c="${c.code}">${c.code}. ${esc(c.bouton)}</button>`).join('')}</div>
      <div class="actions"><button class="act act-cancel" data-cancel>Annuler</button></div>
    </div>`;
  const close = () => overlay.remove();
  const openedAt = Date.now();
  overlay.addEventListener('click', (e) => {
    // Ignore le relâchement du doigt de l'appui long (sinon une réponse partait toute seule)
    if (Date.now() - openedAt < 450) return;
    if (e.target === overlay || e.target.closest('[data-cancel]')) return close();
    const code = e.target.closest('[data-c]')?.dataset.c;
    if (!code) return;
    navigator.vibrate?.(30);
    close();
    const choice = choices.find((c) => String(c.code) === code);
    store.send(target, buildReply(arbo, msg, choice)).catch(() => {});
  });
  window.getSelection()?.removeAllRanges(); // annule une éventuelle sélection de texte
  document.body.append(overlay);
}

