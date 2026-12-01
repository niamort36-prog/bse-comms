// Onglet « QR codes » : un QR par faction + un QR ORGA, plein écran, planche A4.
import QRCode from 'qrcode';
import { $, $$, esc, attempt } from '../../lib/dom.js';
import { regenerateCode, setCodeRevoked } from '../api.js';

/** URL encodée dans le QR : page joueur + code. Ex. https://x.github.io/bse-comms/#/join?code=AB12CD34 */
export function joinUrl(code) {
  return `${new URL('./', location.href).href}#/join?code=${code}`;
}

const qrImage = (code) => QRCode.toDataURL(joinUrl(code), { margin: 1, width: 600, errorCorrectionLevel: 'M' });

export async function renderQr(root, data, reload) {
  const { game, factions, codes } = data;
  // Une carte par faction (dans l'ordre) puis la carte ORGA
  const cards = [
    ...factions.map((f) => ({ title: f.name, color: f.color, code: codes.find((c) => c.faction_id === f.id) })),
    { title: 'ORGA / Marshals', color: '#111111', code: codes.find((c) => c.faction_id === null), orga: true },
  ].filter((c) => c.code);

  const images = await Promise.all(cards.map((c) => qrImage(c.code.code)));

  root.innerHTML = `
    <div class="row">
      <p class="hint" style="flex:1">Le joueur qui scanne le QR d'une faction rejoint cette faction.
        Le QR ORGA donne accès à tous les canaux : ne pas le distribuer aux joueurs.</p>
      <button class="btn btn-primary" id="print">🖨 Planche A4</button>
    </div>
    <div class="qr-grid">
      ${cards.map((c, i) => `
        <div class="card qr-card" style="border-top-color:${esc(c.color)}">
          <h2 style="margin-top:0">${esc(c.title)}</h2>
          ${c.code.revoked
            ? '<p class="hint" style="padding:40px 0">QR révoqué : plus aucune connexion possible.</p>'
            : `<img src="${images[i]}" alt="QR ${esc(c.title)}" data-full="${i}" style="cursor:zoom-in">`}
          <div class="qr-code">${esc(c.code.code)}</div>
          <div class="row" style="justify-content:center;margin-top:8px">
            <button class="btn btn-sm" data-full="${i}" ${c.code.revoked ? 'disabled' : ''}>Plein écran</button>
            <button class="btn btn-sm" data-regen="${i}">Régénérer</button>
            <button class="btn btn-sm ${c.code.revoked ? 'btn-ok' : 'btn-danger'}" data-revoke="${i}">
              ${c.code.revoked ? 'Réactiver' : 'Révoquer'}</button>
          </div>
        </div>`).join('')}
    </div>
    ${factions.length ? '' : '<p class="hint">Créez d\'abord les factions pour obtenir leurs QR codes.</p>'}`;

  // Plein écran : touche/clic pour fermer
  $$('[data-full]', root).forEach((el) => el.addEventListener('click', () => {
    const i = Number(el.dataset.full);
    const c = cards[i];
    const full = document.createElement('div');
    full.className = 'qr-full';
    full.innerHTML = `<div class="title" style="color:${esc(c.color)}">${esc(c.title)}</div>
      <img src="${images[i]}" alt=""><div class="qr-code">${esc(c.code.code)}</div>
      <div>${esc(game.name)} — toucher pour fermer</div>`;
    full.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      full.remove();
    });
    document.body.append(full);
    full.requestFullscreen?.().catch(() => {});
  }));

  $$('[data-regen]', root).forEach((b) => b.addEventListener('click', async () => {
    const c = cards[Number(b.dataset.regen)];
    if (!confirm(`Régénérer le QR « ${c.title} » ? L'ancien code ne fonctionnera plus (les joueurs déjà connectés le restent).`)) return;
    await attempt(() => regenerateCode(c.code), 'Nouveau code généré');
    reload();
  }));

  $$('[data-revoke]', root).forEach((b) => b.addEventListener('click', async () => {
    const c = cards[Number(b.dataset.revoke)];
    await attempt(() => setCodeRevoked(c.code.id, !c.code.revoked), c.code.revoked ? 'QR réactivé' : 'QR révoqué');
    reload();
  }));

  $('#print', root).addEventListener('click', () => printSheet(game, cards, images));
}

/** Construit la planche A4 (QR + nom de partie + faction + couleur) et lance l'impression. */
function printSheet(game, cards, images) {
  let sheet = $('#print-sheet');
  if (!sheet) {
    sheet = document.createElement('div');
    sheet.id = 'print-sheet';
    document.body.append(sheet);
  }
  sheet.innerHTML = `<div class="sheet">${cards.filter((c) => !c.code.revoked).map((c) => `
    <div class="sheet-card" style="border-color:${esc(c.color)}">
      <div class="game">${esc(game.name)}${game.game_date ? ` — ${new Date(game.game_date).toLocaleDateString('fr-FR')}` : ''}</div>
      <div class="faction" style="color:${esc(c.color)}">${esc(c.title)}</div>
      <img src="${images[cards.indexOf(c)]}" alt="">
      <div class="code">${esc(c.code.code)}</div>
      <div>Scanner avec l'appareil photo pour rejoindre BSE COMMS</div>
      <div class="band" style="background:${esc(c.color)}"></div>
    </div>`).join('')}</div>`;
  // Laisse le temps aux images de se charger avant l'impression
  setTimeout(() => window.print(), 300);
}
