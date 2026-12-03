// Onglet « Joueurs » : liste des joueurs de la partie, changement d'équipe (faction),
// rattachement à une escouade, expulsion / réintégration.
// Le joueur concerné reçoit le changement à l'ouverture de l'app ou dans la minute.
import { $$, esc, attempt } from '../../lib/dom.js';
import { updatePlayer } from '../api.js';

const ONLINE_MS = 3 * 60_000; // « connecté » si signe de vie depuis moins de 3 min

export function renderPlayers(root, data, reload) {
  const { factions, squads, players } = data;
  const now = Date.now();
  const factionName = (id) => factions.find((f) => f.id === id)?.name ?? 'ORGA';

  // Groupes : une section par faction, puis l'ORGA (sans faction)
  const groups = [...factions.map((f) => ({ id: f.id, name: f.name, color: f.color })), { id: null, name: 'ORGA / marshals', color: '#111' }];
  const age = (p) => now - Date.parse(p.last_seen);

  const row = (p) => {
    const online = !p.kicked && age(p) < ONLINE_MS;
    const fSquads = squads.filter((s) => s.faction_id === p.faction_id);
    return `<tr class="${p.kicked ? 'muted' : ''}">
      <td>${p.kicked ? '⛔' : online ? '🟢' : '⚪'}</td>
      <td><strong>${esc(p.callsign)}</strong></td>
      <td>${p.role === 'orga' ? '<span class="badge">ORGA</span>' : `
        <select data-faction="${p.id}" ${p.kicked ? 'disabled' : ''}>${factions.map((f) =>
          `<option value="${f.id}" ${f.id === p.faction_id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select>`}</td>
      <td>${p.role === 'orga' ? '—' : `
        <select data-squad="${p.id}" ${p.kicked ? 'disabled' : ''}>
          <option value="">— sans escouade —</option>
          ${fSquads.map((s) => `<option value="${s.id}" ${s.id === p.squad_id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
        </select>`}</td>
      <td class="muted">${age(p) < 60_000 ? "à l'instant" : `il y a ${Math.round(age(p) / 60_000)} min`}</td>
      <td><button class="btn btn-sm ${p.kicked ? 'btn-ok' : 'btn-danger'}" data-kick="${p.id}">${p.kicked ? 'Réintégrer' : 'Expulser'}</button></td>
    </tr>`;
  };

  root.innerHTML = `
    <div class="row">
      <p class="hint" style="flex:1">Changer l'équipe ou l'escouade d'un joueur lui donne aussitôt accès aux canaux correspondants
        (son application se met à jour à l'ouverture ou dans la minute). Expulser coupe immédiatement tous ses accès.</p>
      <button class="btn" id="refresh">↻ Actualiser</button>
    </div>
    <p><strong>${players.filter((p) => !p.kicked).length}</strong> joueur(s) actif(s) ·
      <strong>${players.filter((p) => !p.kicked && age(p) < ONLINE_MS).length}</strong> connecté(s) ·
      ${players.filter((p) => p.kicked).length} expulsé(s)</p>
    ${groups.map((g) => {
      const list = players.filter((p) => (p.faction_id ?? null) === g.id)
        .sort((a, b) => (squads.find((s) => s.id === a.squad_id)?.sort ?? 99) - (squads.find((s) => s.id === b.squad_id)?.sort ?? 99)
          || a.callsign.localeCompare(b.callsign));
      if (!list.length) return '';
      return `<div class="card" style="border-left:10px solid ${esc(g.color)}">
        <h2 style="margin-top:0">${esc(g.name)} <span class="muted">(${list.length})</span></h2>
        <table>
          <tr><th></th><th>Indicatif</th><th>Équipe</th><th>Escouade</th><th>Activité</th><th></th></tr>
          ${list.map(row).join('')}
        </table></div>`;
    }).join('') || '<p class="hint">Aucun joueur inscrit pour l\'instant (ils apparaissent après le scan du QR).</p>'}`;

  root.querySelector('#refresh').addEventListener('click', reload);

  // Changement d'équipe : l'escouade est remise à zéro (elle appartenait à l'ancienne faction)
  $$('[data-faction]', root).forEach((sel) => sel.addEventListener('change', async () => {
    const p = players.find((x) => x.id === sel.dataset.faction);
    const to = factionName(sel.value);
    if (!confirm(`Passer ${p.callsign} dans l'équipe ${to} ? Il perd l'accès aux canaux de ${factionName(p.faction_id)}.`)) {
      sel.value = p.faction_id;
      return;
    }
    const ok = await attempt(() => updatePlayer(p.id, { faction_id: sel.value, squad_id: null }).then(() => true),
      `${p.callsign} → ${to} (choisissez son escouade)`);
    if (ok) reload();
  }));

  $$('[data-squad]', root).forEach((sel) => sel.addEventListener('change', async () => {
    const p = players.find((x) => x.id === sel.dataset.squad);
    const name = squads.find((s) => s.id === sel.value)?.name ?? 'sans escouade';
    const ok = await attempt(() => updatePlayer(p.id, { squad_id: sel.value || null }).then(() => true), `${p.callsign} → ${name}`);
    if (ok) reload();
  }));

  $$('[data-kick]', root).forEach((b) => b.addEventListener('click', async () => {
    const p = players.find((x) => x.id === b.dataset.kick);
    if (!p.kicked && !confirm(`Expulser ${p.callsign} ? Il perd immédiatement l'accès à la partie.`)) return;
    const ok = await attempt(() => updatePlayer(p.id, { kicked: !p.kicked }).then(() => true),
      p.kicked ? `${p.callsign} réintégré` : `${p.callsign} expulsé`);
    if (ok) reload();
  }));
}
