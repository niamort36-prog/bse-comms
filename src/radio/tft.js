// Écran couleur 2" (portrait) d'une radio DMR type Baofeng DM-32, en SVG (pur JS).
// Vues : accueil (canal ou VFO, bande A / B, double veille), menu (liste avec
// sélection), saisie (texte / nombre avec curseur) et message (« Add success »).
// Indicateurs repris du manuel : DIG / ANA / A+D / D+A, CC, TS, H/M/L, DW, CT/DCS, VOX, verrou.

const W = 240;
const H = 320;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (x, y, txt, { size = 14, fill = '#fff', weight = 600, anchor = 'start', family = 'Arial, sans-serif' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(txt)}</text>`;

const TYPE_COLOR = { DIG: '#2f80ed', ANA: '#27ae60', 'D+A': '#8e44ad', 'A+D': '#d35400' };

function statusBar(s) {
  let svg = `<rect width="${W}" height="22" fill="#0d0d0d"/>`;
  for (let i = 0; i < 5; i++) {
    const h = 3 + i * 3;
    svg += `<rect x="${6 + i * 5}" y="${17 - h}" width="3.4" height="${h}" fill="${i < (s.bars ?? 4) ? '#e0e0e0' : '#3a3a3a'}"/>`;
  }
  let x = 38;
  for (const ic of s.icons ?? []) {
    if (ic === 'LOCK') {
      svg += `<g stroke="#ffd400" fill="none" stroke-width="1.6"><rect x="${x}" y="8" width="9" height="8" fill="#ffd400"/><path d="M${x + 1.8} 8 v-2.6 a2.7 2.7 0 0 1 5.4 0 V8"/></g>`;
      x += 15;
    } else {
      svg += T(x, 16, ic, { size: 11, fill: ic === 'DW' ? '#4fd1ff' : '#ffd400', weight: 700 });
      x += ic.length * 7 + 6;
    }
  }
  svg += T(W - 27, 16, s.time ?? '14:32', { size: 12, fill: '#e0e0e0', anchor: 'end' });
  svg += `<rect x="${W - 22}" y="6" width="15" height="9" rx="1.5" fill="none" stroke="#e0e0e0" stroke-width="1.3"/>
    <rect x="${W - 7}" y="8.5" width="2" height="4" fill="#e0e0e0"/><rect x="${W - 20.5}" y="7.5" width="9" height="6" fill="#4cd964"/>`;
  return svg;
}

/** Bloc d'une bande (A ou B) de l'écran d'accueil. */
function band(b, { y, h, main, big, vfo }) {
  const c = b.color ?? '#ffffff';
  let svg = `<rect x="0" y="${y}" width="${W}" height="${h}" fill="${main ? '#141820' : '#0b0b0b'}"/>`;
  svg += T(8, y + 16, vfo ? 'VFO' : `${b.zone ?? ''}`, { size: 12, fill: '#4fd1ff', weight: 700 });
  // Type de canal
  const type = b.type ?? 'DIG';
  svg += `<rect x="${W - 46}" y="${y + 5}" width="40" height="15" rx="3" fill="${TYPE_COLOR[type]}"/>`;
  svg += T(W - 26, y + 16.5, type, { size: 11, weight: 700, anchor: 'middle' });
  if (!vfo) svg += T(W - 52, y + 16, `CH ${String(b.ch ?? 1).padStart(2, '0')}`, { size: 12, fill: '#bdbdbd', anchor: 'end' });
  // Indicateur de bande principale
  if (main) { const cy = y + (big ? 42 : 34); svg += `<path d="M5 ${cy - 7} l9 7 l-9 7 z" fill="#ff3b30"/>`; }
  // Nom du canal (ou fréquence en mode VFO)
  const nameY = y + (big ? 50 : 40);
  svg += T(20, nameY, vfo ? b.freq : (b.name ?? ''), { size: big ? 28 : 20, fill: c, weight: 700 });
  // Fréquence et informations
  const infoY = nameY + (big ? 24 : 18);
  if (!vfo) svg += T(20, infoY, b.freq ?? '', { size: big ? 15 : 12, fill: '#ffd400' });
  const info = type === 'ANA'
    ? [b.tone ? `CT ${b.tone}` : '', b.bw === 'N' ? 'N' : 'W', b.power ?? 'H'].filter(Boolean).join('   ')
    : [`CC${b.cc ?? 1}`, `TS${b.ts ?? 1}`, b.power ?? 'H'].join('   ');
  svg += T(vfo ? 20 : 130, vfo ? infoY : infoY, info, { size: big ? 13 : 11, fill: '#e0e0e0', anchor: 'start' });
  if (type !== 'ANA' && big) svg += T(20, infoY + 22, `👥 ${b.contact ?? ''}`, { size: 14, fill: '#9be7ff' });
  return svg;
}

function home(s) {
  let svg = statusBar(s);
  const a = s.a;
  const b = s.b;
  if (s.dual === false) {
    svg += band(s.main === 'b' ? b : a, { y: 24, h: H - 24, main: true, big: true, vfo: s.mode === 'vfo' });
  } else {
    svg += band(a, { y: 24, h: 146, main: s.main !== 'b', big: s.main !== 'b', vfo: s.mode === 'vfo' && s.main !== 'b' });
    svg += `<rect x="0" y="170" width="${W}" height="2" fill="#333"/>`;
    svg += band(b, { y: 172, h: 148, main: s.main === 'b', big: s.main === 'b', vfo: s.mode === 'vfo' && s.main === 'b' });
  }
  return svg;
}

function titleBar(title) {
  return `<rect width="${W}" height="26" fill="#1e5bb8"/>${T(W / 2, 18, title, { size: 15, weight: 700, anchor: 'middle' })}`;
}

function menu(s) {
  const m = s.menu;
  const rowH = 30;
  const visible = 9;
  const first = Math.max(0, Math.min(m.sel - 4, m.items.length - visible));
  let svg = `<rect width="${W}" height="${H}" fill="#000"/>${titleBar(m.title)}`;
  m.items.slice(first, first + visible).forEach((it, i) => {
    const idx = first + i;
    const y = 28 + i * rowH;
    const sel = idx === m.sel;
    const label = typeof it === 'string' ? it : it.label;
    const value = typeof it === 'string' ? '' : it.value ?? '';
    if (sel) svg += `<rect x="2" y="${y}" width="${W - 10}" height="${rowH - 2}" rx="4" fill="#2f80ed"/>`;
    svg += T(10, y + 20, `${idx + 1}`, { size: 13, fill: sel ? '#fff' : '#7f8c8d' });
    svg += T(30, y + 20, label, { size: 15, fill: '#fff', weight: sel ? 700 : 500 });
    if (value) svg += T(W - 14, y + 20, value, { size: 13, fill: sel ? '#fff' : '#ffd400', anchor: 'end' });
    if (it.check) svg += T(W - 14, y + 20, '✓', { size: 15, fill: '#4cd964', anchor: 'end' });
  });
  // Ascenseur
  if (m.items.length > visible) {
    const hh = (visible / m.items.length) * (H - 32);
    svg += `<rect x="${W - 5}" y="${28 + (first / m.items.length) * (H - 32)}" width="3" height="${hh}" fill="#7f8c8d"/>`;
  }
  return svg;
}

function edit(s) {
  const e = s.edit;
  let svg = `<rect width="${W}" height="${H}" fill="#000"/>${titleBar(e.title)}`;
  svg += T(12, 60, e.label ?? '', { size: 14, fill: '#bdbdbd' });
  svg += `<rect x="10" y="72" width="${W - 20}" height="40" rx="4" fill="#111" stroke="#2f80ed" stroke-width="2"/>`;
  svg += T(18, 99, e.value ?? '', { size: 20, weight: 700, family: 'Consolas, monospace' });
  const cx = 18 + String(e.value ?? '').length * 12.1;
  svg += `<rect x="${cx + 1}" y="80" width="2" height="24" fill="#ffd400" class="lcd-blink"/>`;
  if (e.ime) svg += `<rect x="${W - 52}" y="32" width="42" height="18" rx="3" fill="#333"/>${T(W - 31, 45, e.ime, { size: 12, anchor: 'middle', weight: 700 })}`;
  if (e.pending) svg += T(W / 2, 150, e.pending, { size: 26, fill: '#ffd400', weight: 700, anchor: 'middle' });
  svg += T(W / 2, H - 14, 'OK : valider   ·   ↩ : effacer', { size: 11, fill: '#7f8c8d', anchor: 'middle' });
  return svg;
}

function popup(s) {
  return `${home(s)}<rect x="0" y="0" width="${W}" height="${H}" fill="rgba(0,0,0,.55)"/>
    <rect x="24" y="120" width="${W - 48}" height="70" rx="8" fill="#1e5bb8" stroke="#fff" stroke-width="1.5"/>
    ${T(W / 2, 162, s.popup, { size: 18, weight: 700, anchor: 'middle' })}`;
}

/** Écran complet (SVG) à partir de l'état. */
export function tftSvg(s) {
  let body = '';
  if (s.off) body = `<rect width="${W}" height="${H}" fill="#050505"/>`;
  else if (s.view === 'menu') body = menu(s);
  else if (s.view === 'edit') body = edit(s);
  else if (s.view === 'popup') body = popup(s);
  else body = home(s);
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="tft">
    <rect width="${W}" height="${H}" fill="#000"/>${body}</svg>`;
}
