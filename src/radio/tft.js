// Écran couleur 2" (portrait) d'une radio DMR type Baofeng DM-32, en SVG (pur JS).
// Écran d'accueil reproduit d'après une photo de l'appareil.
// Vues : accueil (canal ou VFO, bande A / B, double veille), menu (liste avec
// sélection), saisie (texte / nombre avec curseur) et message (« Add success »).
// Indicateurs repris du manuel : DIG / ANA / A+D / D+A, CC, TS, H/M/L, DW, CT/DCS, VOX, verrou.

const W = 240;
const H = 320;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (x, y, txt, { size = 14, fill = '#fff', weight = 600, anchor = 'start', family = 'Arial, sans-serif' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(txt)}</text>`;

// Polices proches de l'écran réel : texte « machine à écrire » (nom, fréquence secondaire,
// date) et fréquence principale en gras sans empattement.
const SERIF = "'DejaVu Serif', 'Noto Serif', Georgia, serif";
const BLUE = '#4aa8ff';
const ORANGE = '#ff9a1f';
const RED = '#ff3b30';

/** Barre d'état : position (GPS) à gauche, DW au centre, batterie à droite, filet dessous. */
function statusBar(s) {
  let svg = `<path d="M14 5 a4.5 4.5 0 0 1 9 0 c0 3.5 -4.5 8 -4.5 8 s-4.5 -4.5 -4.5 -8 z" fill="none" stroke="${BLUE}" stroke-width="1.6"/>
    <circle cx="18.5" cy="5.5" r="1.5" fill="${BLUE}"/>`;
  if ((s.icons ?? []).includes('DW')) svg += T(W / 2, 14, 'DW', { size: 12, fill: BLUE, weight: 700, anchor: 'middle' });
  let x = 40;
  for (const ic of (s.icons ?? []).filter((i) => i !== 'DW')) {
    if (ic === 'LOCK') {
      svg += `<g stroke="${BLUE}" fill="none" stroke-width="1.5"><rect x="${x}" y="6" width="9" height="8" fill="${BLUE}"/><path d="M${x + 1.8} 6 v-2.4 a2.7 2.7 0 0 1 5.4 0 V6"/></g>`;
      x += 15;
    } else {
      svg += T(x, 14, ic, { size: 11, fill: BLUE, weight: 700 });
      x += ic.length * 7 + 6;
    }
  }
  svg += `<rect x="${W - 30}" y="3" width="21" height="11" rx="2" fill="none" stroke="#fff" stroke-width="1.4"/>
    <rect x="${W - 9}" y="6" width="2.5" height="5" fill="#fff"/>
    ${[0, 1, 2].map((i) => `<rect x="${W - 27.5 + i * 6}" y="5.5" width="4.5" height="6" fill="#fff"/>`).join('')}
    <rect x="6" y="19" width="${W - 12}" height="1.2" fill="#9a9a9a"/>`;
  return svg;
}

/** Étiquette rouge du type de canal (DIG / ANA / A+D / D+A). */
const typeTag = (x, y, type) => `<rect x="${x - 36}" y="${y - 12}" width="36" height="15" rx="2" fill="#4a0c0c" stroke="${RED}" stroke-width="1"/>
  ${T(x - 18, y, type, { size: 12, fill: '#ff6b5e', weight: 700, anchor: 'middle' })}`;

/** Barre de niveau (signal) d'une bande, précédée de sa lettre A ou B sur fond rouge. */
const meter = (y, letter, level = 0) => `<rect x="8" y="${y}" width="14" height="13" fill="${RED}"/>
  ${T(15, y + 11, letter, { size: 11, weight: 700, anchor: 'middle' })}
  <rect x="26" y="${y + 2}" width="${W - 34}" height="9" fill="none" stroke="#ddd" stroke-width="1"/>
  ${level ? `<rect x="27" y="${y + 3}" width="${(W - 36) * level}" height="7" fill="#4cd964"/>` : ''}`;

/**
 * Une bande. Bande principale (▶ rouge) : fréquence en gros si VFO.
 * Sinon : nom du canal centré, fréquence en dessous, zone (orange) et CH xx.
 */
function band(b, { y, main, vfo, letter }) {
  let svg = '';
  // Ligne 1 : ▶ (bande principale), puissance, largeur de bande, CT ; à droite micro + type
  let x = 10;
  if (main) { svg += `<path d="M${x} ${y + 3} l8 6 l-8 6 z" fill="${RED}"/>`; x += 12; }
  svg += T(x, y + 14, b.power ?? 'H', { size: 13, fill: BLUE, weight: 700 }); x += 18;
  if (b.bw === 'N' || b.type !== 'ANA') { svg += T(x, y + 14, 'N', { size: 13, fill: BLUE, weight: 700 }); x += 16; }
  if (b.tone) svg += T(x, y + 14, 'CT', { size: 12, fill: BLUE, weight: 700 });
  if (b.type !== 'ANA') svg += `<circle cx="${W - 56}" cy="${y + 9}" r="6.5" fill="${BLUE}"/><rect x="${W - 58}" y="${y + 4}" width="4" height="7" rx="2" fill="#fff"/>`;
  svg += typeTag(W - 8, y + 15, b.type ?? 'DIG');
  if (vfo) {
    svg += T(W / 2, y + 50, b.freq, { size: 30, weight: 800, anchor: 'middle', family: 'Arial, Helvetica, sans-serif' });
    svg += T(W / 2, y + 68, 'VFO', { size: 11, fill: ORANGE, weight: 700, anchor: 'middle' });
  } else {
    svg += T(W / 2, y + 38, b.name ?? '', { size: 18, weight: 500, anchor: 'middle', family: SERIF, fill: b.color ?? '#fff' });
    svg += T(W / 2, y + 56, b.freq ?? '', { size: 15, weight: 500, anchor: 'middle', family: SERIF });
    svg += T(10, y + 74, b.zone ?? '', { size: 12, fill: ORANGE, weight: 700 });
    svg += T(W - 10, y + 74, `CH ${b.ch ?? 1}`, { size: 12, fill: '#fff', weight: 600, anchor: 'end' });
    if (b.contact && b.type !== 'ANA') svg += T(W / 2, y + 74, b.contact, { size: 11, fill: '#9be7ff', anchor: 'middle' });
  }
  svg += meter(y + 80, letter, b.level ?? 0);
  return svg;
}

function home(s) {
  let svg = statusBar(s);
  const vfo = (k) => s.mode === 'vfo' && s.main === k;
  if (s.dual === false) {
    svg += band(cur(s), { y: 26, main: true, vfo: vfo(s.main), letter: s.main.toUpperCase() });
  } else {
    svg += band(s.a, { y: 26, main: s.main === 'a', vfo: vfo('a'), letter: 'A' });
    svg += band(s.b, { y: 124, main: s.main === 'b', vfo: vfo('b'), letter: 'B' });
  }
  // Date / heure et libellés des touches sous l'écran
  svg += T(W / 2, 248, `${s.date ?? '2026/12/20'}   ${s.time ?? '14:32'}`, { size: 15, family: SERIF, weight: 500, anchor: 'middle' });
  svg += T(10, 308, 'Menu', { size: 15, fill: BLUE, family: SERIF });
  svg += T(W - 10, 308, 'A/B', { size: 13, fill: BLUE, family: SERIF, anchor: 'end' });
  return svg;
}
const cur = (s) => s[s.main];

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
