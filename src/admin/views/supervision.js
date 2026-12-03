// Onglet « Supervision » (§3.1-7/8) : flux en direct de tous les messages de la
// partie, URGENCES en rouge avec acquittement, joueurs connectés, expulsion, export.
import { $, $$, esc, attempt } from '../../lib/dom.js';
import { supabase } from '../../lib/supabase.js';
import { formatMessage, formatTime, CATEGORIES } from '../../lib/format.js';
import { SOUNDS, unlockAudio } from '../../player/alerts.js';

const ONLINE_MS = 3 * 60_000; // « connecté » si signe de vie depuis moins de 3 min
const filters = { faction: '', channel: '', category: '' };
let realtime = null;

export async function renderSupervision(root, data) {
  const { game, factions, channels, squads } = data;
  let players = data.players;
  const channelsById = Object.fromEntries(channels.map((c) => [c.id, c]));
  const factionsById = Object.fromEntries(factions.map((f) => [f.id, f]));
  const squadsById = Object.fromEntries(squads.map((s) => [s.id, s]));
  const playersById = () => Object.fromEntries(players.map((p) => [p.id, p]));

  root.innerHTML = '<p class="muted">Chargement des messages…</p>';
  const { data: rows, error } = await supabase.from('messages').select('*')
    .eq('game_id', game.id).order('created_at').limit(2000);
  if (error) { root.innerHTML = `<p>Erreur : ${esc(error.message)}</p>`; return; }
  const messages = new Map(rows.map((m) => [m.id, m]));

  root.innerHTML = `
    <div id="sup-pins"></div>
    <div class="row">
      <select id="f-faction"><option value="">Toutes les factions</option>${factions.map((f) =>
        `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select>
      <select id="f-channel"><option value="">Tous les canaux</option>${channels.map((c) =>
        `<option value="${c.id}">${esc(c.faction_id ? `${factionsById[c.faction_id]?.name} / ` : '')}${esc(c.name)}</option>`).join('')}
        <option value="direct">Messages directs</option></select>
      <select id="f-category"><option value="">Toutes catégories</option>${Object.entries(CATEGORIES).map(([k, v]) =>
        `<option value="${k}">${k}. ${v}</option>`).join('')}</select>
      <span class="spacer"></span>
      <button class="btn btn-sm" id="exp-csv">⬇ CSV</button>
      <button class="btn btn-sm" id="exp-json">⬇ JSON</button>
    </div>
    <div class="sup-grid">
      <div class="card sup-feed" id="sup-feed"></div>
      <div class="card sup-players"><h3 style="margin-top:0">Joueurs</h3><div id="sup-players"></div></div>
    </div>`;

  for (const k of ['faction', 'channel', 'category']) {
    const sel = $(`#f-${k}`, root);
    sel.value = filters[k];
    sel.addEventListener('change', () => { filters[k] = sel.value; drawFeed(); });
  }

  const lineOf = (m) => formatMessage(m, { channelsById, playersById: playersById(), showCode: true });
  const isUrgent = (m) => m.priority === 'urgent' || m.category === 5;

  function drawPins() {
    const pins = [...messages.values()].filter((m) => isUrgent(m) && !m.acked_at);
    $('#sup-pins', root).innerHTML = pins.map((m) => `
      <div class="sup-pin">⚠ ${formatTime(m.created_at)} — ${esc(factionsById[m.faction_id]?.name ?? 'ORGA')} / ${esc(m.sender_callsign)} :
        <strong>${esc(m.text)}</strong>
        <button class="btn btn-sm" data-ack="${m.id}">Acquitter</button></div>`).join('');
    $$('[data-ack]', root).forEach((b) => b.addEventListener('click', async () => {
      const ok = await attempt(async () => {
        const { error: e } = await supabase.from('messages').update({ acked_at: new Date().toISOString() }).eq('id', b.dataset.ack);
        if (e) throw new Error(e.message);
        return true;
      }, 'Urgence acquittée');
      if (ok) { messages.get(b.dataset.ack).acked_at = new Date().toISOString(); drawPins(); drawFeed(); }
    }));
  }

  function filtered() {
    return [...messages.values()].filter((m) =>
      (!filters.faction || m.faction_id === filters.faction)
      && (!filters.channel || (filters.channel === 'direct' ? m.recipient_player_id : m.channel_id === filters.channel))
      && (!filters.category || String(m.category) === filters.category));
  }

  function drawFeed() {
    const feed = $('#sup-feed', root);
    const list = filtered();
    feed.innerHTML = list.map((m) => {
      const f = lineOf(m);
      const fac = factionsById[m.faction_id];
      return `<div class="sup-msg ${isUrgent(m) ? (m.acked_at ? 'urgent acked' : 'urgent') : ''}">
        <span class="swatch" style="background:${esc(fac?.color ?? '#111')}"></span>
        &gt; ${f.time} / ${esc(f.dest)} de ${esc(f.from)} <code>[${esc(f.code ?? '')}]</code>
        — <strong>${esc(f.category)}</strong> : ${esc(f.text)}${m.acked_at ? ' <em>(acquittée)</em>' : ''}</div>`;
    }).join('') || '<p class="muted">Aucun message.</p>';
    feed.scrollTop = feed.scrollHeight;
  }

  function drawPlayers() {
    const now = Date.now();
    const sorted = [...players].sort((a, b) =>
      (factionsById[a.faction_id]?.name ?? '').localeCompare(factionsById[b.faction_id]?.name ?? '')
      || (squadsById[a.squad_id]?.sort ?? 0) - (squadsById[b.squad_id]?.sort ?? 0) || a.callsign.localeCompare(b.callsign));
    $('#sup-players', root).innerHTML = `<table>
      <tr><th></th><th>Indicatif</th><th>Faction / escouade</th><th>Activité</th><th></th></tr>
      ${sorted.map((p) => {
        const age = now - Date.parse(p.last_seen);
        const online = !p.kicked && age < ONLINE_MS;
        return `<tr class="${p.kicked ? 'muted' : ''}">
          <td>${p.kicked ? '⛔' : online ? '🟢' : '⚪'}</td>
          <td><strong>${esc(p.callsign)}</strong>${p.role === 'orga' ? ' <span class="badge">ORGA</span>' : ''}</td>
          <td>${esc(factionsById[p.faction_id]?.name ?? '—')}${p.squad_id ? ` / ${esc(squadsById[p.squad_id]?.name ?? '')}` : ''}</td>
          <td class="muted">${age < 60_000 ? "à l'instant" : `il y a ${Math.round(age / 60_000)} min`}</td>
          <td><button class="btn btn-sm ${p.kicked ? '' : 'btn-danger'}" data-kick="${p.id}">${p.kicked ? 'Réintégrer' : 'Expulser'}</button></td>
        </tr>`;
      }).join('')}</table>`;
    $$('[data-kick]', root).forEach((b) => b.addEventListener('click', async () => {
      const p = players.find((x) => x.id === b.dataset.kick);
      if (!p.kicked && !confirm(`Expulser ${p.callsign} ? Il perd immédiatement l'accès à la partie.`)) return;
      const ok = await attempt(async () => {
        const { error: e } = await supabase.from('players').update({ kicked: !p.kicked }).eq('id', p.id);
        if (e) throw new Error(e.message);
        return true;
      }, p.kicked ? 'Joueur réintégré' : 'Joueur expulsé');
      if (ok) { p.kicked = !p.kicked; drawPlayers(); }
    }));
  }

  drawPins();
  drawFeed();
  drawPlayers();
  const tick = setInterval(() => (root.isConnected ? drawPlayers() : clearInterval(tick)), 30_000);
  root.addEventListener('pointerdown', unlockAudio);

  // Temps réel : nouveaux messages, acquittements, arrivées / présence des joueurs
  if (realtime) supabase.removeChannel(realtime);
  realtime = supabase.channel(`sup-${game.id}-${crypto.randomUUID().slice(0, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `game_id=eq.${game.id}` }, (p) => {
      if (!root.isConnected) return;
      const isNew = !messages.has(p.new.id);
      messages.set(p.new.id, p.new);
      if (isNew && isUrgent(p.new)) { SOUNDS.urgence(); navigator.vibrate?.([500, 200, 500]); }
      drawPins();
      drawFeed();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'players', filter: `game_id=eq.${game.id}` }, (p) => {
      if (!root.isConnected || !p.new?.id) return;
      players = [...players.filter((x) => x.id !== p.new.id), p.new];
      drawPlayers();
    })
    .subscribe();
  window.addEventListener('hashchange', () => {
    if (realtime) supabase.removeChannel(realtime);
    realtime = null;
  }, { once: true });

  // Export de l'historique (débrief, créateurs de contenu)
  $('#exp-json', root).addEventListener('click', () => {
    const out = {
      partie: { id: game.id, nom: game.name, date: game.game_date },
      factions: factions.map(({ id, name, color, callsign }) => ({ id, name, color, callsign })),
      canaux: channels.map(({ id, name, type, faction_id }) => ({ id, name, type, faction_id })),
      joueurs: players.map(({ id, callsign, faction_id, squad_id, role }) => ({ id, callsign, faction_id, squad_id, role })),
      messages: [...messages.values()],
    };
    download(`${slug(game.name)}-messages.json`, JSON.stringify(out, null, 2), 'application/json');
  });
  $('#exp-csv', root).addEventListener('click', () => {
    const pb = playersById();
    const head = ['horodatage_serveur', 'heure', 'faction', 'destinataire', 'emetteur', 'categorie', 'code', 'texte', 'certitude', 'priorite', 'grille', 'acquittee_le'];
    const lines = [...messages.values()].map((m) => [
      m.created_at, formatTime(m.created_at), factionsById[m.faction_id]?.name ?? 'ORGA',
      m.channel_id ? channelsById[m.channel_id]?.name : !m.recipient_player_id ? 'TOUS (urgence générale)' : `direct ${pb[m.recipient_player_id]?.callsign ?? ''}`,
      m.sender_callsign, CATEGORIES[m.category] ?? '', m.code, m.text, m.certainty ?? '', m.priority, m.grid ?? '', m.acked_at ?? '',
    ]);
    const csv = [head, ...lines].map((r) => r.map(csvCell).join(';')).join('\r\n');
    download(`${slug(game.name)}-messages.csv`, `﻿${csv}`, 'text/csv;charset=utf-8'); // BOM : accents corrects dans Excel
  });
}

const csvCell = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase();

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
