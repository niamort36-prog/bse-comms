// Écran CANAUX (§5) : onglets des canaux + Directs, fil temps réel, non-lus.
// Bouton « Message… » : ouvre le composeur avec le canal courant pré-sélectionné.
import { $, $$, esc } from '../../lib/dom.js';
import { startCompose } from './composer.js';
import arbo from '../../data/arbo.json';
import { formatTime } from '../../lib/format.js';
import { repliesFor, buildReply } from '../../engine/replies.js';
import { orderedChannels } from '../prefs.js';
import { speak, speechSupported } from '../speech.js';
import { oralFor } from '../incoming.js';
import { formatMessage } from '../../lib/format.js';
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
    <div class="feed" id="feed-wrap">
      <div id="feed"></div>
      <button class="btn-message" id="write">Message …</button>
    </div>`;
  const root = main.firstElementChild;

  const draw = () => {
    drawPins(main, store);
    drawFeed(main, store); // d'abord : marque la conversation affichée comme lue
    drawTabs(main, store);
  };

  // URGENCES épinglées : acquittement par l'ORGA
  $('#pins', main).addEventListener('click', async (e) => {
    const id = e.target.closest('[data-ack]')?.dataset.ack;
    if (!id) return;
    navigator.vibrate?.(30);
    try { await store.ack(id); } catch (err) { alert(`Acquittement impossible : ${err.message}`); }
    draw();
  });
  draw();

  $('#tabs', main).addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]')?.dataset.tab;
    if (!tab) return;
    navigator.vibrate?.(15);
    activeTab = tab;
    activeDirect = null;
    if (tab === 'directs') refreshPlayers(store).then(draw);
    draw();
  });

  $('#feed', main).addEventListener('click', (e) => {
    const direct = e.target.closest('[data-direct]')?.dataset.direct;
    if (direct) {
      navigator.vibrate?.(15);
      activeDirect = direct === 'back' ? null : direct;
      draw();
      return;
    }
    const retry = e.target.closest('[data-retry]')?.dataset.retry;
    if (retry) return store.retry(retry);
    // Appui court sur un message : le relire à voix haute
    const msgEl = e.target.closest('[data-id]');
    if (msgEl && !longPressed && speechSupported) speak(oralFor(store, store.get(msgEl.dataset.id)));
  });

  // Appui long sur un message reçu : réponses rapides
  let pressTimer = null;
  let longPressed = false;
  $('#feed', main).addEventListener('pointerdown', (e) => {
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
  ['pointerup', 'pointerleave', 'pointercancel', 'scroll'].forEach((ev) =>
    $('#feed', main).addEventListener(ev, cancelPress, { passive: true }));
  $('#feed', main).addEventListener('contextmenu', (e) => { if (e.target.closest('[data-id]')) e.preventDefault(); });

  $('#write', main).addEventListener('click', () => {
    const target = currentTarget(store);
    if (!target) return;
    navigator.vibrate?.(15);
    startCompose({ target: target.channelId ? { channelId: target.channelId } : { playerId: target.playerId } });
  });

  // Mise à jour en direct ; on se désabonne quand l'écran est quitté
  // (les alertes son / vibration / voix sont gérées par incoming.js)
  const off = store.onChange(() => {
    if (!root.isConnected) return off();
    draw();
  });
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
  $('#tabs', main).innerHTML = [
    ...orderedChannels(store.channels).map((c) => {
      const key = `c:${c.id}`;
      return `<button class="chan-tab ${key === activeTab ? 'active' : ''}" data-tab="${key}">
        ${esc(tabLabel(c))}${key === activeTab ? '' : badge(store.unread(key))}</button>`;
    }),
    `<button class="chan-tab ${activeTab === 'directs' ? 'active' : ''}" data-tab="directs">
      Directs${badge(store.unreadDirects())}</button>`,
  ].join('');
}

function drawFeed(main, store) {
  const feed = $('#feed', main);
  const write = $('#write', main);

  // Onglet Directs sans conversation ouverte : liste des joueurs de la faction, par escouade
  if (activeTab === 'directs' && !activeDirect) {
    write.hidden = true;
    // Tri par escouade (ordre de l'admin) puis par indicatif
    const squad = (p) => store.squadsById[p.squad_id];
    const sorted = [...store.players].sort((a, b) =>
      (squad(a)?.sort ?? 999) - (squad(b)?.sort ?? 999) || a.callsign.localeCompare(b.callsign));
    feed.innerHTML = sorted.length
      ? `<div class="direct-list">${sorted.map((p) => `
          <button class="btn-choice" data-direct="${p.id}">${esc(p.callsign)} <small>${esc(squad(p)?.name || (p.role === 'orga' ? 'ORGA' : ''))}</small>${badge(store.unread(`d:${p.id}`))}</button>`).join('')}</div>`
      : '<div class="muted-line">Aucun autre joueur de votre faction connecté pour l\'instant.</div>';
    return;
  }

  write.hidden = false;
  const key = activeTab === 'directs' ? `d:${activeDirect}` : activeTab;
  const showCode = getSettings().showCode;
  const ctx = { channelsById: store.channelsById, playersById: store.playersById, showCode };
  const me = store.player.playerId;
  const header = activeTab === 'directs'
    ? `<button class="direct-back" data-direct="back">← Directs / ${esc(store.playersById[activeDirect]?.callsign || '?')}</button>`
    : '';
  const lines = store.list(key).map((m) => {
    const f = formatMessage(m, ctx);
    const status = m.sender_player_id !== me ? ''
      : m._status === 'pending' ? ' <span title="En attente">⏳</span>'
        : m._status === 'error' ? ` <button class="retry" data-retry="${m.id}" title="${esc(m._error)}">✗ Renvoyer</button>`
          : ' <span title="Envoyé">✓</span>';
    const orig = m.reply_to && store.get(m.reply_to);
    const reply = orig ? ` <span class="reply-ref">↩ ${formatTime(orig.created_at)} ${esc(orig.sender_callsign)}</span>` : '';
    return `<div class="msg ${m.sender_player_id === me ? 'mine' : ''} ${m.priority === 'urgent' ? 'urgent' : ''}" data-id="${m.id}">
      &gt; ${f.time} / ${esc(f.dest)} de ${esc(f.from)}${f.code ? ` <span class="code">[${esc(f.code)}]</span>` : ''}
      — <strong>${esc(f.category)}</strong> : ${esc(f.text)}${reply}${status}</div>`;
  });
  feed.innerHTML = header + (lines.join('') || '<div class="muted-line">Aucun message.</div>');
  store.markRead(key);
  // Défilement automatique vers le plus récent
  feed.scrollTop = feed.scrollHeight;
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
