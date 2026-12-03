// Écran CANAUX (§5) : onglets des canaux + Directs, fil temps réel, non-lus.
// Chaque message est une carte lisible (catégorie en couleur, émetteur → destinataire,
// heure, code). Barre du canal : lecture vocale on/off, mode de notification, vue
// combinée (canal + directs côte à côte). « Message… » ouvre le composeur.
import { $, $$, esc } from '../../lib/dom.js';
import { startCompose } from './composer.js';
import arbo from '../../data/arbo.json';
import { formatMessage, formatTime } from '../../lib/format.js';
import { repliesFor, buildReply } from '../../engine/replies.js';
import { orderedChannels, getPrefs, setPref } from '../prefs.js';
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
const NOTIF = {
  son: { icon: '🔔', label: 'Son + vibr.', next: 'vibration' },
  vibration: { icon: '📳', label: 'Vibration', next: 'silence' },
  silence: { icon: '🔕', label: 'Silencieux', next: 'son' },
};

/** Lecture vocale active pour ce canal ? */
function ttsOn(key) {
  const p = getPrefs();
  return p.tts === 'tout' || (p.tts === 'canaux' && p.ttsChannels.includes(key));
}

/** Active / coupe la lecture vocale d'un canal (bouton permanent de la barre du canal). */
function toggleTts(key, allKeys) {
  const p = getPrefs();
  if (ttsOn(key)) {
    // « Tout » devient « canaux choisis » : tous sauf celui-ci
    const list = p.tts === 'tout' ? allKeys.filter((k) => k !== key) : p.ttsChannels.filter((k) => k !== key);
    setPref('ttsChannels', list);
    setPref('tts', 'canaux');
  } else {
    setPref('ttsChannels', [...new Set([...p.ttsChannels, key])]);
    if (p.tts !== 'tout') setPref('tts', 'canaux');
  }
}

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
      <div class="feed" id="feed-wrap"><div id="feed"></div></div>
      <aside class="feed side-directs" id="side"><div class="side-head">✉ DIRECTS</div><div id="side-feed"></div></aside>
    </div>
    <button class="btn-message" id="write">✎ Message…</button>`;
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

  $('#tabs', main).addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]')?.dataset.tab;
    if (!tab) return;
    navigator.vibrate?.(15);
    activeTab = tab;
    activeDirect = null;
    if (tab === 'directs') refreshPlayers(store).then(draw);
    draw();
  });

  // Barre du canal : voix, notification, vue combinée
  $('#chanbar', main).addEventListener('click', (e) => {
    const act = e.target.closest('[data-bar]')?.dataset.bar;
    if (!act) return;
    navigator.vibrate?.(15);
    const key = currentKey();
    if (act === 'tts') toggleTts(key, orderedChannels(store.channels, { includeHidden: true }).map((c) => `c:${c.id}`));
    if (act === 'notif') {
      const p = getPrefs();
      if (activeTab === 'directs') setPref('ping', NOTIF[p.ping]?.next ?? 'son');
      else setPref('alerts', { ...p.alerts, [key]: NOTIF[p.alerts[key] ?? 'son'].next });
    }
    if (act === 'split') setPref('split', !getPrefs().split);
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
  $('#tabs', main).innerHTML = [
    ...orderedChannels(store.channels).map((c) => {
      const key = `c:${c.id}`;
      // Petits témoins sur l'onglet : voix active, notification non sonore
      const marks = `${ttsOn(key) ? '<i>🔊</i>' : ''}${(prefs.alerts[key] ?? 'son') !== 'son' ? `<i>${NOTIF[prefs.alerts[key]].icon}</i>` : ''}`;
      return `<button class="chan-tab ${key === activeTab ? 'active' : ''}" data-tab="${key}">
        ${esc(tabLabel(c))}${marks}${key === activeTab ? '' : badge(store.unread(key))}</button>`;
    }),
    `<button class="chan-tab ${activeTab === 'directs' ? 'active' : ''}" data-tab="directs">
      ✉ Directs${badge(store.unreadDirects())}</button>`,
  ].join('');
}

/** Barre du canal courant : nom + boutons permanents voix / notification / vue combinée. */
function drawBar(main, store) {
  const prefs = getPrefs();
  const isDirects = activeTab === 'directs';
  const key = currentKey();
  const title = isDirects
    ? (activeDirect ? `✉ ${store.playersById[activeDirect]?.callsign ?? '?'}` : '✉ Messages directs')
    : tabLabel(store.channelsById[activeTab.slice(2)]);
  const mode = isDirects ? prefs.ping : (prefs.alerts[key] ?? 'son');
  const n = NOTIF[mode] ?? NOTIF.son;
  $('#chanbar', main).innerHTML = `
    ${isDirects && activeDirect ? '<button class="bar-btn" data-direct-back>←</button>' : ''}
    <span class="bar-title">${esc(title)}</span>
    ${isDirects ? '' : `<button class="bar-btn ${ttsOn(key) ? 'on' : ''}" data-bar="tts" title="Lecture vocale de ce canal">
      ${ttsOn(key) ? '🔊' : '🔇'}<span>Voix ${ttsOn(key) ? 'ON' : 'OFF'}</span></button>`}
    <button class="bar-btn" data-bar="notif" title="Notification">${n.icon}<span>${isDirects ? 'Pings : ' : ''}${n.label}</span></button>
    ${isDirects ? '' : `<button class="bar-btn ${prefs.split ? 'on' : ''}" data-bar="split" title="Afficher les directs à côté">⧉<span>+ Directs</span></button>`}`;
  $('[data-direct-back]', main)?.addEventListener('click', () => { activeDirect = null; renderAgain(main, store); });
  // Vue combinée : panneau des directs à droite (uniquement sur un canal)
  $('#body', main).classList.toggle('split', Boolean(prefs.split) && !isDirects);
}

function renderAgain(main, store) {
  drawFeed(main, store);
  drawSide(main, store);
  drawTabs(main, store);
  drawBar(main, store);
}

const CAT_CLASS = { 1: 'sitrep', 2: 'rens', 3: 'ordre', 4: 'requete', 5: 'urgence', 6: 'reponse', 9: 'custom' };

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
  const cards = store.list(key).map((m) => card(m, store, { withDest: activeTab !== 'directs' })).join('');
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
    <div class="compose-free">
      <div class="hint">Réponse rapide à <strong>${esc(msg.sender_callsign)}</strong> — « ${esc(msg.text)} »</div>
      <div class="choices">${choices.map((c) => `
        <button class="btn-choice" data-c="${c.code}">${c.code}. ${esc(c.bouton)}</button>`).join('')}</div>
      <div class="actions"><button class="act act-cancel" data-cancel>Annuler</button></div>
    </div>`;
  const close = () => overlay.remove();
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('[data-cancel]')) return close();
    const code = e.target.closest('[data-c]')?.dataset.c;
    if (!code) return;
    navigator.vibrate?.(30);
    close();
    const choice = choices.find((c) => String(c.code) === code);
    store.send(target, buildReply(arbo, msg, choice)).catch(() => {});
  });
  document.body.append(overlay);
}

