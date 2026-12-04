// Onglet « Factions & canaux » : factions, escouades, canaux et accès.
import { $, $$, esc, attempt, modal, formData } from '../../lib/dom.js';
import * as api from '../api.js';

const TYPE_LABELS = { faction: 'Toute la faction', squad: 'Escouade', extra: 'Supplémentaire', orga: 'ORGA', marshal: 'MARSHAL (toutes factions)' };

export function renderFactions(root, data, reload) {
  const { game, factions, squads, channels, members, players } = data;
  const orga = channels.find((c) => c.type === 'orga');

  root.innerHTML = `
    <div class="row">
      <p class="hint" style="flex:1">Canal <strong>${esc(orga?.name || 'ORGA')}</strong> global (organisateurs + marshals) :
        reçoit en copie toutes les URGENCES. Canal <strong>MARSHAL</strong> commun à toutes les factions :
        « Besoin d'un marshal » et « Problème matériel HRP », sans alerte rouge.</p>
      <button class="btn btn-ok" id="add-faction">+ Nouvelle faction</button>
    </div>
    ${factions.length ? '' : '<p class="hint">Aucune faction. Commencez par en créer une.</p>'}
    ${factions.map((f) => factionCard(f, squads, channels, members, players)).join('')}`;

  $('#add-faction', root).addEventListener('click', () => factionForm(game.id, null, reload));

  for (const f of factions) {
    const card = $(`[data-faction="${f.id}"]`, root);
    const fSquads = squads.filter((s) => s.faction_id === f.id);
    $('[data-edit]', card).addEventListener('click', () => factionForm(game.id, f, reload));
    $('[data-delete]', card).addEventListener('click', async () => {
      if (!confirm(`Supprimer la faction ${f.name}, ses escouades, canaux, joueurs et messages ?`)) return;
      await attempt(() => api.deleteFaction(f.id), 'Faction supprimée');
      reload();
    });
    $('[data-generate]', card).addEventListener('click', () => generateForm(game.id, f, fSquads, reload));
    $('[data-extra]', card).addEventListener('click', async () => {
      const name = prompt('Nom du canal supplémentaire (ex. Commandement, Logistique, Médic) :');
      if (!name?.trim()) return;
      await attempt(() => api.addExtraChannel(game.id, f.id, name.trim()), 'Canal ajouté');
      reload();
    });
    $$('[data-rename]', card).forEach((b) => b.addEventListener('click', async () => {
      const ch = channels.find((c) => c.id === b.dataset.rename);
      const name = prompt('Nouveau nom :', ch.name)?.trim();
      if (!name || name === ch.name) return;
      await attempt(() => (ch.type === 'squad' ? api.renameSquad(ch.squad_id, name) : api.renameChannel(ch.id, name)), 'Renommé');
      reload();
    }));
    $$('[data-remove]', card).forEach((b) => b.addEventListener('click', async () => {
      const ch = channels.find((c) => c.id === b.dataset.remove);
      const what = ch.type === 'squad' ? `l'escouade ${ch.name} et son canal` : `le canal ${ch.name}`;
      if (!confirm(`Supprimer ${what} (et ses messages) ?`)) return;
      await attempt(() => (ch.type === 'squad' ? api.deleteSquad(ch.squad_id) : api.deleteChannel(ch.id)), 'Supprimé');
      reload();
    }));
    $$('[data-access]', card).forEach((b) => b.addEventListener('click', () => {
      const ch = channels.find((c) => c.id === b.dataset.access);
      accessForm(ch, fSquads, players.filter((p) => p.faction_id === f.id), members, reload);
    }));
  }
}

/** Carte d'une faction avec la liste de ses canaux. */
function factionCard(f, squads, channels, members, players) {
  const fChannels = channels.filter((c) => c.faction_id === f.id);
  const nPlayers = players.filter((p) => p.faction_id === f.id).length;
  const hasFactionChannel = fChannels.some((c) => c.type === 'faction');
  return `
    <div class="card" data-faction="${f.id}" style="border-left:10px solid ${esc(f.color)}">
      <div class="card-head">
        <span class="swatch" style="background:${esc(f.color)}"></span>
        <h2 style="margin:0">${esc(f.name)}</h2>
        ${f.callsign ? `<span class="badge">Indicatif ${esc(f.callsign)}</span>` : ''}
        <span class="muted">${nPlayers} joueur(s)</span>
        <span class="spacer"></span>
        <button class="btn btn-sm" data-edit>Modifier</button>
        <button class="btn btn-sm btn-danger" data-delete>Supprimer</button>
      </div>
      <h3>Canaux</h3>
      ${fChannels.length ? '' : '<p class="hint">Aucun canal : utilisez « Générer les canaux ».</p>'}
      ${fChannels.map((c) => channelRow(c, squads, members, players)).join('')}
      <div class="row" style="margin-top:10px">
        <button class="btn btn-primary" data-generate>${hasFactionChannel ? '+ Escouades' : 'Générer les canaux'}</button>
        <button class="btn" data-extra>+ Canal supplémentaire</button>
      </div>
    </div>`;
}

function channelRow(c, squads, members, players) {
  const access = members.filter((m) => m.channel_id === c.id).map((m) =>
    m.squad_id ? squads.find((s) => s.id === m.squad_id)?.name : players.find((p) => p.id === m.player_id)?.callsign)
    .filter(Boolean);
  const base = c.type === 'faction' ? 'Tous les joueurs de la faction'
    : c.type === 'squad' ? `Escouade ${c.name}` : 'Personne par défaut';
  return `
    <div class="chan">
      <span class="name">${esc(c.name)}</span>
      <span class="badge">${TYPE_LABELS[c.type]}</span>
      <span class="muted" style="flex:1">${esc(base)}${access.length ? ` + ${esc(access.join(', '))}` : ''}</span>
      ${c.type !== 'faction' ? `
        <button class="btn btn-sm" data-access="${c.id}">Accès</button>
        <button class="btn btn-sm" data-rename="${c.id}">Renommer</button>
        <button class="btn btn-sm btn-danger" data-remove="${c.id}">✖</button>` : ''}
    </div>`;
}

/** Création / modification d'une faction. */
function factionForm(gameId, faction, reload) {
  modal(faction ? 'Modifier la faction' : 'Nouvelle faction', `
    <form>
      <label class="field">Nom<input name="name" required maxlength="40" value="${esc(faction?.name || '')}"></label>
      <div class="grid-2">
        <label class="field">Couleur<input name="color" type="color" value="${esc(faction?.color || '#c0392b')}"></label>
        <label class="field">Indicatif de commandement<input name="callsign" maxlength="20"
          placeholder="ex. ZULU" value="${esc(faction?.callsign || '')}"></label>
      </div>
      <button class="btn btn-ok" type="submit">${faction ? 'Enregistrer' : 'Créer'}</button>
    </form>`, (root, close) => {
    $('input', root).focus();
    $('form', root).addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = formData(e.target);
      const fields = { name: f.name, color: f.color, callsign: f.callsign.toUpperCase() || null };
      const ok = await attempt(() => (faction ? api.updateFaction(faction.id, fields) : api.createFaction(gameId, fields))
        .then(() => true), faction ? 'Faction modifiée' : 'Faction créée');
      if (ok) { close(); reload(); }
    });
  });
}

/** « Générer les canaux » : nombre d'escouades à créer (noms OTAN). */
function generateForm(gameId, faction, squads, reload) {
  modal(`Canaux — ${faction.name}`, `
    <form>
      <p class="hint">${squads.length
        ? `Escouades existantes : ${esc(squads.map((s) => s.name).join(', '))}. Les nouvelles suivent l'alphabet OTAN.`
        : 'Crée le Canal Faction + une escouade (et son canal) par nom OTAN : Alpha, Bravo, Charlie…'}</p>
      <label class="field">Nombre d'escouades à créer
        <input name="count" type="number" min="1" max="12" value="${squads.length ? 1 : 4}" required></label>
      <button class="btn btn-ok" type="submit">Générer</button>
    </form>`, (root, close) => {
    $('form', root).addEventListener('submit', async (e) => {
      e.preventDefault();
      const count = Number(formData(e.target).count);
      const btn = $('button[type=submit]', root);
      btn.disabled = true;
      const ok = await attempt(() => api.generateChannels(gameId, faction, squads, count).then(() => true), 'Canaux générés');
      if (ok) { close(); reload(); } else btn.disabled = false;
    });
  });
}

/** Accès supplémentaires à un canal : escouades entières et/ou joueurs. */
function accessForm(channel, squads, players, members, reload) {
  const current = members.filter((m) => m.channel_id === channel.id);
  const hasSquad = (id) => current.some((m) => m.squad_id === id);
  const hasPlayer = (id) => current.some((m) => m.player_id === id);
  const otherSquads = squads.filter((s) => s.id !== channel.squad_id);
  modal(`Accès — ${channel.name}`, `
    <form>
      <p class="hint">${channel.type === 'squad' ? `Les membres de l'escouade ${esc(channel.name)} y ont toujours accès. ` : ''}
        Ajoutez des escouades entières ou des joueurs (ex. les chefs d'escouade dans « Commandement »).</p>
      <h3>Escouades</h3>
      <div class="checks">${otherSquads.map((s) => `
        <label><input type="checkbox" name="squads" data-multi="1" value="${s.id}" ${hasSquad(s.id) ? 'checked' : ''}>${esc(s.name)}</label>`).join('')
        || '<span class="muted">Aucune autre escouade.</span>'}</div>
      <h3>Joueurs</h3>
      <div class="checks">${players.map((p) => `
        <label><input type="checkbox" name="players" data-multi="1" value="${p.id}" ${hasPlayer(p.id) ? 'checked' : ''}>${esc(p.callsign)}
          <span class="muted">(${esc(squads.find((s) => s.id === p.squad_id)?.name || 'sans escouade')})</span></label>`).join('')
        || '<span class="muted">Aucun joueur inscrit pour l\'instant (ils apparaissent après le scan du QR).</span>'}</div>
      <button class="btn btn-ok" type="submit">Enregistrer</button>
    </form>`, (root, close) => {
    $('form', root).addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = formData(e.target);
      const ok = await attempt(() => api.setChannelMembers(channel.id, f.squads || [], f.players || []).then(() => true), 'Accès enregistrés');
      if (ok) { close(); reload(); }
    });
  });
}
