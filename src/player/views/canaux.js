// Écran CANAUX (§5) : onglets des canaux + Directs, fil temps réel, non-lus.
// Bouton « Message… » : saisie libre en phase 3 (le composeur arrive en phase 4).
import { $, $$, esc } from '../../lib/dom.js';
import { formatMessage } from '../../lib/format.js';
import { getSettings } from '../../lib/settings.js';
import { getStore, refreshPlayers } from '../store.js';

// Onglet / conversation directe ouverts (conservés entre deux affichages)
let activeTab = null; // 'c:<canal>' | 'directs'
let activeDirect = null; // id du joueur en conversation directe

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
  if (!activeTab || (activeTab !== 'directs' && !store.channelsById[activeTab.slice(2)])) {
    activeTab = store.channels[0] ? `c:${store.channels[0].id}` : 'directs';
  }

  main.innerHTML = `
    <nav class="chan-tabs" id="tabs"></nav>
    <div class="feed" id="feed-wrap">
      <div id="feed"></div>
      <button class="btn-message" id="write">Message …</button>
    </div>`;
  const root = main.firstElementChild;

  const draw = () => {
    drawFeed(main, store); // d'abord : marque la conversation affichée comme lue
    drawTabs(main, store);
  };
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
    if (retry) store.retry(retry);
  });

  $('#write', main).addEventListener('click', () => {
    const target = currentTarget(store);
    if (target) openFreeText(store, target);
  });

  // Mise à jour en direct ; on se désabonne quand l'écran est quitté
  const off = store.onChange((msg) => {
    if (!root.isConnected) return off();
    if (msg._status === 'sent' && msg.sender_player_id !== player.playerId && !msg._seen) {
      msg._seen = true;
      navigator.vibrate?.(40); // alertes réglables en phase 5
    }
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
    ...store.channels.map((c) => {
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
    return `<div class="msg ${m.sender_player_id === me ? 'mine' : ''} ${m.priority === 'urgent' ? 'urgent' : ''}">
      &gt; ${f.time} / ${esc(f.dest)} de ${esc(f.from)}${f.code ? ` <span class="code">[${esc(f.code)}]</span>` : ''}
      — <strong>${esc(f.category)}</strong> : ${esc(f.text)}${status}</div>`;
  });
  feed.innerHTML = header + (lines.join('') || '<div class="muted-line">Aucun message.</div>');
  store.markRead(key);
  // Défilement automatique vers le plus récent
  feed.scrollTop = feed.scrollHeight;
}

/** Saisie libre (message CUSTOM, catégorie 9) vers le destinataire courant. */
function openFreeText(store, target) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <form class="compose-free">
      <div class="hint">Message libre → <strong>${esc(target.label)}</strong></div>
      <textarea class="field-big" name="text" maxlength="280" required placeholder="Votre message…"></textarea>
      <div class="actions">
        <button type="button" class="act act-cancel" data-cancel>Annuler</button>
        <button type="submit" class="act act-ok">Envoyer</button>
      </div>
    </form>`;
  const close = () => overlay.remove();
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('[data-cancel]')) close();
  });
  $('form', overlay).addEventListener('submit', (e) => {
    e.preventDefault();
    const text = e.target.text.value.trim();
    if (!text) return;
    navigator.vibrate?.(30);
    close();
    store.send(target, { category: 9, code: '9', segments: [{ code: 9, texte: text }], text })
      .catch(() => { /* statut ✗ affiché dans le fil */ });
  });
  document.body.append(overlay);
  $('textarea', overlay).focus();
}
