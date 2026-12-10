// TRI (Triumph Instrument) AN/PRC-152A (VHF / UHF) et 152H (HF / VHF / UHF) « Falcon III » : réplique analogique.
// Source : « Multiband handheld radio — Quick operator guide », TRI (11 p.) : dessus (p. 2), écran (p. 2-4),
// clavier et raccourcis ENT + chiffre (p. 4-5), touches latérales VOL+ / VOL- / PTT / MONI A/B (p. 5-6),
// menu de 33 réglages (p. 7-8), CTCSS / DCS (p. 9), 10 / 5 / 1 W (p. 10).
// ⚠ Non précisé par la notice, donc supposé et signalé à l'écran : ► = réglage suivant du menu, ENT pour entrer
// dans un réglage, PRE + / − pour changer la valeur, ENT pour valider, CLR pour sortir ; nombre de chiffres d'une
// fréquence (8 : MHz + 5 décimales, comme l'affichage) ; saisie de la valeur du décalage au clavier.
import { scenario } from '../builder.js';
import { analyse, offset } from '../freq.js';
import { dessinKdu, KDU_KEYS as KDU_KEYS_HARRIS, KDU_LCD_ZONE } from './fcs152.js';

// ------------------------------------------------------------------ menu (p. 7-8)
export const MENU = ['R-CTC', 'R-DCSN', 'R-DCSI', 'R-MOD', 'T-CTC', 'T-DCSN', 'T-DCSI', 'T-DTM1', 'T-DTM2', 'POWER',
  'W/NA', 'COMP', 'SRMR', 'SFT', 'OFFSET', 'STEP', 'CH-MEM', 'CH-DEL', 'LED-SW', 'BEEP', 'RING', 'BCL', 'TOT', 'TONE',
  'DTM-TM', 'SQL', 'RPT', 'DTMF', 'ANI_ID', 'VOL-SW', 'SPEAKER', 'MIC_TYPE', 'RESET'];
const STEPS = ['2.50K', '5.00K', '6.25K', '10.00K', '12.50K', '25K', '50.00K'];
const SQL = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const POWERS = ['HIGH', 'MOD', 'LOW']; // ordre du raccourci ENT + 7 (10 / 5 / 1 W)

// ------------------------------------------------------------------ écran LCD matriciel 4 lignes (240 × 100)
const W = 240;
const H = 100;
const INK = '#14170f';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const MONO = "'Consolas', 'Courier New', monospace";
const T = (x, y, t, { size = 18, anchor = 'start', weight = 700, cls = '' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${MONO}" font-size="${size}" font-weight="${weight}" fill="${INK}" text-anchor="${anchor}" ${cls ? `class="${cls}"` : ''}>${esc(t)}</text>`;

/** Une voie : fréquence (mode VFO), fréquence + n° de canal (mode canal) ou nom du canal. */
function voie(s, b, y, main) {
  const txt = s.mode === 'nom' ? b.name.padEnd(9, ' ') : b.freq;
  let out = T(4, y, `${main ? '▶' : ' '}${txt}`, { size: 17 });
  if (s.mode !== 'vfo') out += T(118, y - 1, String(b.ch).padStart(3, '0'), { size: 9 });
  return out;
}

export function screenSvg(s) {
  let body = '';
  if (!s.off) {
    // Ligne d'état : R / T, batterie, volume, micro, sous-tonalité (PT = sans, CT = CTCSS)
    body += T(4, 12, `${s.tx ? 'T' : 'R'} BAT`, { size: 9 });
    body += `<rect x="34" y="4" width="24" height="8" fill="none" stroke="${INK}"/><rect x="35" y="5" width="17" height="6" fill="${INK}"/>`;
    body += T(62, 12, `${s.vol} MOI -------`, { size: 9 });
    body += T(W - 4, 12, s.tone ? 'CT' : 'PT', { size: 9, anchor: 'end' });
    // Ligne 2 : voie A, ou en-tête du menu
    if (s.l2) body += T(W / 2, 38, s.l2, { size: 15, anchor: 'middle' });
    else body += voie(s, s.a, 38, s.main === 'A');
    body += T(188, 38, '⟳', { size: 13 });
    body += `<rect x="202" y="28" width="34" height="11" fill="none" stroke="${INK}"/><rect x="203" y="29" width="${s.tx ? 32 : 9}" height="9" fill="${INK}"/>`;
    // Ligne 3 : voie B, ou réglage du menu / raccourci
    if (s.l3) {
      body += T(4, 64, s.l3, { size: 15 });
      if (s.l3v != null) body += T(W - 4, 64, s.l3v, { size: 15, anchor: 'end', cls: s.edit ? 'lcd-blink' : '' });
    } else {
      body += voie(s, s.b, 64, s.main === 'B');
      body += T(W - 4, 63, s.srm ? '--- SRM' : s.am ? '--  AM' : '---  --', { size: 11, anchor: 'end' });
    }
    // Ligne du bas : décalage, transpondeur, puissance, squelch, clavier
    body += `<rect x="0" y="74" width="${W}" height="1" fill="${INK}" opacity=".35"/>`;
    [[4, s.type], [62, s.trf], [112, s.power], [164, `SQL${s.sql}`], [W - 4, s.key]].forEach(([x, t], i) => {
      body += T(x, 92, t, { size: 12, anchor: i === 4 ? 'end' : 'start' });
    });
  }
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="lcd152tri"><rect width="${W}" height="${H}" rx="3" fill="${s.off ? '#5b5f4c' : '#c4c8a2'}"/>${body}</svg>`;
}

// ------------------------------------------------------------------ dessin (d'après la photo de la radio, viewBox 0 0 300 780)
const KX = [72, 113, 154, 195];
const KY = [356, 394, 432, 470];
const k = (id, label, letters, fn, c, r) => ({ id, label, letters, fn, x: KX[c], y: KY[r], w: 34, h: 30 });
export const KEYS = [
  k('1', '1', 'ABC', 'CALL', 0, 0), k('2', '2', 'DEF', 'LT', 1, 0), k('3', '3', 'GHI', 'MODE', 2, 0), k('CLR', 'CLR', '', '', 3, 0),
  k('4', '4', 'JKL', '', 0, 1), k('5', '5', 'MNO', 'ZERO', 1, 1), k('6', '6', 'PQR', '▲', 2, 1), k('ENT', 'ENT', '', '', 3, 1),
  k('7', '7', 'STU', 'OPT', 0, 2), k('8', '8', 'VWX', 'PGM', 1, 2), k('9', '9', 'YZ?', '▼', 2, 2),
  { id: 'PRE+', label: '+', x: KX[3], y: KY[2], w: 34, h: 34, pre: 'top' },
  { id: 'PRE-', label: '−', x: KX[3], y: KY[2] + 34, w: 34, h: 34, pre: 'bot' },
  k('0', '0', '', '⟲', 0, 3), { id: '◄', label: '◄', x: KX[1], y: KY[3], w: 34, h: 30, fleche: 'g' },
  { id: '►', label: '►', x: KX[2], y: KY[3], w: 34, h: 30, fleche: 'd' },
  // Flanc gauche (p. 5) : VOL+ / VOL-, PTT, MONI A/B
  { id: 'VOL+', label: 'VOL+', x: 28, y: 120, w: 13, h: 26, side: true },
  { id: 'VOL-', label: 'VOL−', x: 28, y: 150, w: 13, h: 26, side: true },
  { id: 'PTT', label: 'PTT', x: 26, y: 186, w: 15, h: 82, side: true, ptt: true },
  { id: 'MONI', label: 'MONI', x: 28, y: 278, w: 13, h: 22, side: true },
  // Dessus (p. 2) : bouton marche / volume et sélecteur rapide LD / CT / PT
  { id: 'VOL', label: 'VOL', x: 126, y: 14, w: 54, h: 68, knob: true },
  { id: 'SEL', label: 'LD CT PT', x: 128, y: 70, w: 50, h: 12, sel: true },
];
const LCD = { x: 66, y: 258, w: 168, h: 70 };
const WHITE = '#ecece4';

const DEFS = `<defs>
  <linearGradient id="t152-body" x1="0" x2="1"><stop offset="0" stop-color="#2f3a24"/><stop offset=".07" stop-color="#55653f"/>
    <stop offset=".5" stop-color="#4b5a37"/><stop offset=".93" stop-color="#52623d"/><stop offset="1" stop-color="#2d3722"/></linearGradient>
  <linearGradient id="t152-batt" x1="0" x2="1"><stop offset="0" stop-color="#2a3321"/><stop offset=".08" stop-color="#44513a"/>
    <stop offset=".92" stop-color="#404d36"/><stop offset="1" stop-color="#283020"/></linearGradient>
  <linearGradient id="t152-black" x1="0" x2="1"><stop offset="0" stop-color="#050505"/><stop offset=".45" stop-color="#3a3a3a"/><stop offset="1" stop-color="#050505"/></linearGradient>
  <linearGradient id="t152-metal" x1="0" x2="1"><stop offset="0" stop-color="#7e7f7a"/><stop offset=".35" stop-color="#eeeeea"/><stop offset=".7" stop-color="#b9bab4"/><stop offset="1" stop-color="#6f706b"/></linearGradient>
  <linearGradient id="t152-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3d38"/><stop offset="1" stop-color="#191b18"/></linearGradient>
</defs>`;

function keySvg(key) {
  const { x, y, w, h } = key;
  if (key.knob) {
    const ridges = Array.from({ length: 9 }, (_, i) =>
      `<line x1="${x + 4 + i * 5.8}" y1="${y + 20}" x2="${x + 4 + i * 5.8}" y2="${y + 54}" stroke="#000" stroke-width="2.4"/>`).join('');
    return `<g data-key="VOL"><path d="M${x + 6} ${y + 14} Q${x + w / 2} ${y - 4} ${x + w - 6} ${y + 14} L${x + w} ${y + 56} H${x} Z" fill="url(#t152-black)" stroke="#000"/>${ridges}
      <rect x="${x + 8}" y="${y + 14}" width="${w - 16}" height="15" rx="3" fill="#0b0b0b"/>
      ${['1', '2', '3'].map((n, i) => `<text x="${x + 15 + i * 12}" y="${y + 26}" text-anchor="middle" style="font: 700 10px Arial; fill: ${WHITE}">${n}</text>`).join('')}</g>`;
  }
  if (key.sel) {
    return `<g data-key="SEL"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#111" stroke="#000"/>
      <rect x="${x + w / 2 - 5}" y="${y - 3}" width="10" height="${h + 6}" rx="3" fill="url(#t152-metal)"/>
      <text x="${x + w / 2}" y="${y + h + 9}" text-anchor="middle" style="font: 700 6.5px Arial; fill: #c9c9c0">LD · CT · PT</text></g>`;
  }
  if (key.side) {
    const raies = key.ptt ? Array.from({ length: 7 }, (_, i) => `<line x1="${x + 2}" y1="${y + 12 + i * 10}" x2="${x + w - 2}" y2="${y + 12 + i * 10}" stroke="#000" stroke-width="1.4"/>`).join('') : '';
    return `<g data-key="${esc(key.id)}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${key.ptt ? 6 : 4}" fill="url(#t152-black)" stroke="#000"/>${raies}
      <text transform="translate(${x - 6} ${y + h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(key.label)}</text></g>`;
  }
  if (key.pre) {
    const top = key.pre === 'top';
    return `<g data-key="${esc(key.id)}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent"/>
      <text x="${x + w / 2}" y="${y + (top ? 19 : 26)}" text-anchor="middle" class="rk-p" style="fill:${WHITE}">${esc(key.label)}</text>
      ${top ? `<text x="${x + w / 2}" y="${y + 38}" text-anchor="middle" style="font: 700 10px Arial; fill: ${WHITE}">PRE</text>` : ''}</g>`;
  }
  const corps = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="11" fill="url(#t152-key)" stroke="#d6d6cc" stroke-width="1.3"/>
    <rect x="${x + 5}" y="${y + 3}" width="${w - 10}" height="${h / 2 - 4}" rx="6" fill="#fff" opacity=".07"/>`;
  if (key.fleche) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const tri = key.fleche === 'g' ? `M${cx + 4} ${cy - 8} L${cx - 6} ${cy} L${cx + 4} ${cy + 8} Z` : `M${cx - 4} ${cy - 8} L${cx + 6} ${cy} L${cx - 4} ${cy + 8} Z`;
    return `<g data-key="${esc(key.id)}">${corps}<path d="${tri}" fill="${WHITE}"/></g>`;
  }
  const word = key.label.length > 1;
  return `<g data-key="${esc(key.id)}">${corps}
    <text x="${word ? x + w / 2 : x + 10}" y="${y + (word ? 20 : 19)}" text-anchor="middle" class="${word ? 'rk-blue' : 'rk-digit'}" style="fill:${WHITE}">${esc(key.label)}</text>
    ${key.letters ? `<text x="${x + 24}" y="${y + 12}" text-anchor="middle" class="rk-fn" style="fill:${WHITE}">${esc(key.letters)}</text>` : ''}
    ${key.fn ? `<text x="${x + (key.id === '0' ? 22 : 18)}" y="${y + 25}" text-anchor="middle" class="rk-fn" style="fill:${WHITE};font-size:${key.id === '0' ? 11 : 7}px">${esc(key.fn)}</text>` : ''}</g>`;
}

function nested(screen) {
  return screenSvg(screen).replace('<svg ', `<svg x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" `);
}

// Grille du haut-parleur : trous en « C » (anneaux ouverts) en quinconce, comme sur la photo
const GRILLE = [[3, 0], [4, 0], [5, 0], [6, 0], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2],
  [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [2, 4], [3, 4], [4, 4], [5, 4], [0, 3.4], [7, 3.4]];

function figure(screen) {
  const grille = GRILLE.map(([c, r]) => {
    const cx = 70 + c * 23 + (Math.floor(r) % 2 ? 0 : 6);
    const cy = 150 + r * 19;
    return `<path d="M${cx + 6.5} ${cy - 3.5} A7.5 7.5 0 1 0 ${cx + 6.5} ${cy + 3.5}" fill="none" stroke="#1d2416" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M${cx + 6.5} ${cy - 2.5} A7.5 7.5 0 1 0 ${cx + 6.5} ${cy + 4.5}" fill="none" stroke="#6a7a52" stroke-width=".8" opacity=".7"/>`;
  }).join('');
  const body = 'M50 84 Q40 84 40 96 L40 330 Q40 344 50 350 L50 512 Q42 520 42 532 L258 532 Q258 520 250 512 L250 350 Q260 344 260 330 L260 96 Q260 84 250 84 Z';
  return `<svg viewBox="0 0 300 780" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="TRI AN/PRC-152">
    ${DEFS}
    <!-- Dessus : connecteur audio à capuchon, bouton marche / volume, antenne TNC -->
    <rect x="62" y="34" width="50" height="52" rx="5" fill="url(#t152-metal)" stroke="#555"/>
    ${[46, 58, 70].map((y) => `<line x1="62" y1="${y}" x2="112" y2="${y}" stroke="#8a8b85"/>`).join('')}
    <g transform="rotate(-14 86 22)"><rect x="60" y="10" width="54" height="26" rx="9" fill="url(#t152-black)" stroke="#000"/></g>
    <path d="M62 40 q-14 20 -6 46" fill="none" stroke="#5a5a3a" stroke-width="2.5"/>
    <path d="M204 0 h24 l2 70 h-28 z" fill="url(#t152-black)"/>
    <rect x="196" y="62" width="40" height="24" rx="4" fill="url(#t152-black)" stroke="#000"/>
    <!-- Corps et batterie -->
    <path d="${body}" fill="url(#t152-body)" stroke="#27301e" stroke-width="2"/>
    <path d="M50 90 h200" stroke="#6b7b55" stroke-width="1.3"/>
    <rect x="46" y="532" width="208" height="244" rx="10" fill="url(#t152-batt)" stroke="#232b1b" stroke-width="2"/>
    <rect x="70" y="534" width="160" height="22" rx="3" fill="#323c29"/><rect x="104" y="538" width="92" height="12" rx="2" fill="#262e1f"/>
    <rect x="74" y="600" width="152" height="104" rx="3" fill="#f4f4ee" stroke="#9a9a90"/>
    <text x="150" y="616" text-anchor="middle" style="font: 7px Arial; fill: #222">14304-12041-2100-02</text>
    <text x="150" y="631" text-anchor="middle" style="font: 700 12px Arial; fill: #111">WARNING</text>
    ${['UPON DELIVERY, BATTERY', 'IS NOT FULLY CHARGED.', 'RECHARGE BEFORE INITIAL', 'USE AND ONLY CHARGE IN', 'APPROVED LITHIUM', 'ION CHARGERS.']
      .map((t, i) => `<text x="150" y="${645 + i * 10}" text-anchor="middle" style="font: 7px Arial; fill: #222">${t}</text>`).join('')}
    <!-- Plaque TRI -->
    <rect x="58" y="102" width="104" height="30" rx="2" fill="#0d0d0d"/>
    <text x="64" y="124" style="font: italic 900 19px Arial; fill: ${WHITE}">TRI</text>
    <text x="104" y="115" style="font: 700 7.5px Arial; fill: ${WHITE}">TRIUMPH</text>
    <text x="104" y="125" style="font: 700 7.5px Arial; fill: ${WHITE}">INSTRUMENT</text>
    ${grille}
    <text x="236" y="246" text-anchor="end" style="font: 900 12px Arial; fill: ${WHITE}; letter-spacing: .02em">MULTIBAND</text>
    <!-- Écran -->
    <rect x="${LCD.x - 9}" y="${LCD.y - 8}" width="${LCD.w + 18}" height="${LCD.h + 16}" rx="9" fill="#1b1f17" stroke="#0e100c" stroke-width="2"/>
    <g id="lcd-slot">${nested(screen)}</g>
    <!-- Clavier -->
    <rect x="62" y="346" width="178" height="164" rx="14" fill="#3f4c30" stroke="#2a331f" stroke-width="1.5"/>
    <rect x="${KX[3]}" y="${KY[2]}" width="34" height="68" rx="11" fill="url(#t152-key)" stroke="#d6d6cc" stroke-width="1.3"/>
    ${KEYS.map(keySvg).join('')}
    <text x="150" y="526" text-anchor="middle" style="font: italic 900 12px Arial; fill: ${WHITE}">FALCON<tspan font-size="7" dy="-4">®</tspan><tspan dy="4">III</tspan></text>
    <g id="rk-hl"></g>
  </svg>`;
}

// ------------------------------------------------------------------ KDU (Keypad Display Unit, option)
// Même boîtier que les KDU TCA / FCS (réplique Harris) : chiffres 0-9 = touches au-dessus et au-dessous de l'écran,
// joystick = ◄ ►, PRE ▲ ▼ = PRE + / −, CLR et ENT à droite. Relié par un câble série (Hirose HR10, 6 broches,
// d'après longview.be) ; la radio lui envoie l'état de son écran. Aucun mode d'emploi TRI publié pour les touches.
const KDU_KEY = { '◄': 'J◄', '►': 'J►', 'PRE+': 'PRE▲', 'PRE-': 'PRE▼' };
const KDU_IDS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', 'ENT', 'PRE+', 'PRE-', '◄', '►'];
const HAUT = [['0', '', '⟲'], ['1', 'ABC', 'CALL'], ['2', 'DEF', 'LT'], ['3', 'GHI', 'MODE'], ['4', 'JKL', '']];
const BAS = [['5', 'MNO', 'ZERO'], ['6', 'PQR', '▲'], ['7', 'STU', 'OPT'], ['8', 'VWX', 'PGM'], ['9', 'YZ?', '▼']];
const softRow = (row, y) => row.map(([n, a, b], i) => {
  const x = 4 + i * 49;
  return `<text x="${x}" y="${y + 20}" font-family="${MONO}" font-size="20" font-weight="900" fill="${INK}">${n}</text>
    <text x="${x + 15}" y="${y + 10}" font-family="${MONO}" font-size="8" font-weight="700" fill="${INK}">${esc(a)}</text>
    <text x="${x + 15}" y="${y + 20}" font-family="${MONO}" font-size="8" font-weight="700" fill="${INK}">${esc(b)}</text>
    <line x1="${x + 45}" y1="${y + 3}" x2="${x + 45}" y2="${y + 21}" stroke="${INK}" stroke-width="1.2"/>`;
}).join('');
/** Écran du KDU : l'écran de la radio TRI à l'identique, encadré des repères des touches programmables. */
export function kduScreenSvg(s) {
  const centre = screenSvg(s).replace('<svg ', '<svg x="5" y="29" width="240" height="100" ');
  const sep = (y) => `<line x1="0" y1="${y}" x2="250" y2="${y}" stroke="${INK}" opacity=".45"/>`;
  const body = s.off ? '' : softRow(HAUT, 1) + sep(27) + centre + sep(131) + softRow(BAS, 134);
  return `<svg viewBox="0 0 250 158" xmlns="http://www.w3.org/2000/svg" class="lcd152tri-kdu"><rect width="250" height="158" rx="3" fill="${s.off ? '#5b5f4c' : '#c4c8a2'}"/>${body}</svg>`;
}
const kduNested = (s) => kduScreenSvg(s).replace('<svg ', `<svg x="${KDU_LCD_ZONE.x}" y="${KDU_LCD_ZONE.y}" width="${KDU_LCD_ZONE.w}" height="${KDU_LCD_ZONE.h}" `);
export const KDU = {
  id: 'prc152tri-kdu', nom: 'KDU', keys: KDU_KEYS_HARRIS, ratio: '400 / 250', nested: kduNested,
  figure: (s) => dessinKdu(s, kduNested, 'KDU TRI PRC-152'),
};
const NOMS_KDU = [[/PRE \+ \/ [−-]/g, 'PRE ▲ / ▼'], [/PRE \+/g, 'PRE ▲'], [/PRE [−-]/g, 'PRE ▼'], [/◄ ►/g, 'joystick ◄ ►'], [/(?<!joystick )◄/g, 'joystick ◄'], [/(?<!joystick ◄ )►/g, 'joystick ►']];
/** Étapes de la radio traduites pour le KDU (touches et textes). */
const versKdu = (steps) => steps.map((s) => ({
  ...s,
  texte: NOMS_KDU.reduce((txt, [re, v]) => txt.replace(re, v), s.texte),
  actions: s.actions.map((a) => ({ ...a, key: KDU_KEY[a.key] ?? a.key })),
}));

// ------------------------------------------------------------------ état
export const init = () => ({
  off: false, mode: 'vfo', main: 'A', vol: 'VULOS', tone: '', srm: false, am: false,
  type: 'TYPE', trf: 'TRF', power: 'MOD', sql: 4, key: 'KEY', tx: false,
  a: { freq: '145.00000', ch: 1, name: 'BSE-1' },
  b: { freq: '433.00000', ch: 2, name: 'BSE-2' },
  l2: null, l3: null, l3v: null, edit: false,
});
const canalInit = () => ({ ...init(), mode: 'canal', a: { freq: '446.00625', ch: 1, name: 'PMR-1' } });
const model = { screen: (s) => JSON.parse(JSON.stringify(s)) };

export function build(fn, initFn, p = {}) {
  const sc = scenario(model, initFn());
  fn(sc, p);
  return sc.build();
}
const withDefaults = (params, v = {}) => Object.fromEntries(params.map((x) => [x.id, v[x.id] ?? x.default]));
const nn = (n) => String(n).padStart(2, '0');
const cur = (x) => (x.main === 'A' ? x.a : x.b);
const quitter = (x) => { x.l2 = null; x.l3 = null; x.l3v = null; x.edit = false; };

/** ENT (« ---MENU--- ») → ► jusqu'au n° voulu → ENT (entrer dans le réglage). */
function menuGo(sc, n, from) {
  sc.step(`ENT : « ---MENU--- » s'affiche sur « 01 ${MENU[0]} ». ${n > 1 ? `Appuyez ${n - 1} fois sur ► jusqu'à « ${nn(n)} ${MENU[n - 1]} », ` : ''}puis ENT pour entrer dans le réglage.`)
    .key('ENT', (x) => { x.l2 = '---MENU---'; x.l3 = `01 ${MENU[0]}`; x.l3v = null; x.edit = false; });
  if (n > 1) sc.key('►', (x) => { x.l3 = `${nn(n)} ${MENU[n - 1]}`; }, 'court', n - 1);
  sc.key('ENT', (x) => { x.edit = true; x.l3v = from; });
}

/** Valeur choisie avec PRE + / −, puis ENT pour valider. */
function menuPick(sc, values, from, to, apply, after = '') {
  const d = values.indexOf(to) - values.indexOf(from);
  sc.step(`${d ? `Appuyez ${Math.abs(d) > 1 ? `${Math.abs(d)} fois ` : ''}sur PRE ${d > 0 ? '+' : '−'} jusqu'à « ${to} »,` : `« ${to} » est affiché :`} puis ENT pour valider.${after ? ` ${after}` : ''}`);
  if (d) sc.key(d > 0 ? 'PRE+' : 'PRE-', (x) => { x.l3v = to; }, 'court', Math.abs(d));
  sc.key('ENT', (x) => { x.edit = false; apply?.(x); });
}

const exitMenu = (sc, text = 'CLR pour quitter le menu.') => sc.step(text).key('CLR', quitter);

/** Raccourci de la notice : ENT puis une touche chiffrée (p. 4-5). */
function fast(sc, digit, text, apply) {
  sc.step(text)
    .key('ENT', (x) => { x.l2 = '---MENU---'; x.l3 = `01 ${MENU[0]}`; })
    .key(digit, (x) => { quitter(x); apply?.(x); });
}

/** Fréquence au clavier : 8 chiffres (MHz + 5 décimales), ex. 446.00625 → 4 4 6 0 0 6 2 5. */
function enterFreq(sc, f, prefix = '') {
  const d = f.label.replace('.', '').split('');
  sc.step(`${prefix}En mode fréquence (VFO), tapez ${d.slice(0, 3).join(' ')} ${d.slice(3).join(' ')} (${f.label} MHz).`);
  let typed = '';
  d.forEach((c, i) => {
    typed += c;
    const shown = `${typed.slice(0, 3)}${typed.length > 3 ? `.${typed.slice(3)}` : ''}`.padEnd(9, '-');
    sc.key(c, (x) => {
      if (i === d.length - 1) { cur(x).freq = f.label; x.l2 = null; } else x.l2 = shown;
    });
  });
}

const P = {
  freq: (id, label, def) => ({ id, type: 'freq', label, default: def }),
  ch: (def = 1) => ({ id: 'ch', type: 'channel', label: 'Numéro de canal (1-128)', default: def }),
  tone: (def = '88.5') => ({ id: 'tone', type: 'tone', label: 'CTCSS', default: def }),
  sel: (id, label, options, def) => ({ id, type: 'select', label, options, default: def }),
};
const chOk = (n) => Math.min(128, Math.max(1, Number(n) || 1));

// ------------------------------------------------------------------ procédures
export const ACTIONS = [
  {
    id: 'allumer', groupe: 'Bases', titre: 'Allumer, volume et sélecteur LD / CT / PT',
    note: 'Sélecteur rapide (p. 2) : LD = normal, CT = brouillage vocal (option), PT = compression vocale.',
    steps: () => build((sc) => {
      sc.set((x) => { x.off = true; });
      sc.step('Tournez le bouton marche / volume dans le sens horaire : la radio s\'allume. Continuez pour monter le volume (« VULOS » = volume au bouton).')
        .key('VOL', (x) => { x.off = false; }, 'tourner');
      sc.step('Sélecteur rapide sous le bouton sur LD : fonctionnement normal.').key('SEL', () => {}, 'tourner');
    }, init),
  },
  {
    id: 'volume', groupe: 'Bases', titre: 'Volume par les touches VOL+ / VOL−',
    note: 'Menu 30 VOL-SW : volume au bouton (potentiomètre, « VULOS ») ou électronique par VOL+ / VOL− (« ELECT »).',
    steps: () => build((sc) => {
      menuGo(sc, 30, 'POTEN');
      menuPick(sc, ['POTEN', 'ELECT'], 'POTEN', 'ELECT', (x) => { x.vol = 'ELECT'; });
      exitMenu(sc);
      sc.step('VOL+ / VOL− (flanc gauche, au-dessus du PTT) : la barre « VOL » remplace la batterie pendant 5 s.')
        .key('VOL+', () => {}).key('VOL-', () => {});
    }, init),
  },
  {
    id: 'voie', groupe: 'Bases', titre: 'Voie A (haut) / B (bas)',
    note: 'Les deux voies sont affichées ; le repère ▶ indique la voie de travail (émission, réglages).',
    steps: () => build((sc) => {
      sc.step('MONI A/B (petit bouton sous le PTT), appui court : la voie B devient la voie de travail.').key('MONI', (x) => { x.main = 'B'; });
      sc.step('Nouvel appui court : retour sur la voie A.').key('MONI', (x) => { x.main = 'A'; });
    }, init),
  },
  {
    id: 'affichage', groupe: 'Bases', titre: 'Mode fréquence ↔ canal ↔ nom',
    note: 'Raccourci ENT + 1 (p. 4) : passe en boucle VFO → canaux → noms des canaux.',
    steps: () => build((sc) => {
      fast(sc, '1', 'ENT puis 1 : mode canal (le numéro du canal s\'affiche après la fréquence).', (x) => { x.mode = 'canal'; });
      fast(sc, '1', 'ENT puis 1 : mode nom (le nom du canal remplace la fréquence).', (x) => { x.mode = 'nom'; });
      fast(sc, '1', 'ENT puis 1 : retour au mode fréquence (VFO).', (x) => { x.mode = 'vfo'; });
    }, init),
  },
  {
    id: 'canal', groupe: 'Bases', titre: 'Changer de canal',
    params: [P.ch(5)],
    steps: (v) => build((sc, p) => {
      const n = chOk(p.ch);
      sc.step(`En mode canal, PRE + / − fait défiler les canaux : ${n - 1 ? `${n - 1} appui(s) sur PRE + jusqu'au canal ${String(n).padStart(3, '0')}` : 'le canal 001 est affiché'}.`);
      if (n > 1) sc.key('PRE+', (x) => { x.a.ch = n; }, 'court', n - 1);
    }, canalInit, withDefaults([P.ch(5)], v)),
  },
  {
    id: 'moni', groupe: 'Bases', titre: 'Écouter un signal faible (MONI)',
    steps: () => build((sc) => {
      sc.step('MONI A/B, appui long (3 s) : le squelch s\'ouvre, on entend le souffle et les signaux faibles.').key('MONI', (x) => { x.sql = 0; }, 'long');
      sc.step('Nouvel appui long sur MONI pour revenir à la normale.').key('MONI', (x) => { x.sql = 4; }, 'long');
    }, init),
  },
  {
    id: 'raccourcis', groupe: 'Bases', titre: 'Éclairage, AM / FM, radio FM, inversion',
    note: 'Raccourcis de la notice : ENT puis la touche chiffrée (p. 4-5).',
    steps: () => build((sc) => {
      fast(sc, '2', 'ENT puis 2 : éclairage OFF / ON (en boucle).');
      fast(sc, '3', 'ENT puis 3 : modulation FM / AM (en boucle ; AM = bande aviation 109-136 MHz en réception).', (x) => { x.am = true; });
      fast(sc, '3', 'ENT puis 3 : retour en FM.', (x) => { x.am = false; });
      fast(sc, '4', 'ENT puis 4 : radio FM (CLR pour quitter).', (x) => { x.l3 = '  FM RADIO'; x.l3v = '98.0'; });
      sc.step('CLR : retour aux voies.').key('CLR', quitter);
    }, init),
  },

  // ---------------------------------------------------------------- Fréquences et canaux
  {
    id: 'frequence', groupe: 'Fréquences et canaux', titre: 'Saisir une fréquence',
    note: 'Nombre de chiffres non précisé par la notice : 8 supposés (comme l\'affichage). Si la radio valide plus tôt, c\'est normal.',
    params: [P.freq('freq', 'Fréquence', '446.00625')],
    steps: (v) => build((sc, p) => {
      enterFreq(sc, analyse(p.freq), 'Mode fréquence (ENT puis 1 si besoin). ');
    }, init, withDefaults([P.freq('freq', '', '446.00625')], v)),
  },
  {
    id: 'ctcss', groupe: 'Fréquences et canaux', titre: 'Sous-tonalité CTCSS (émission et réception)',
    note: 'Menus 05 T-CTC (émission) et 01 R-CTC (réception), 67.0 à 254.1 Hz. « CT » s\'affiche en haut à droite.',
    params: [P.tone('88.5')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 5, 'OFF');
      sc.step(`PRE + (maintenu) jusqu'à « ${p.tone} », puis ENT.`)
        .key('PRE+', (x) => { x.l3v = p.tone; }, 'long').key('ENT', (x) => { x.edit = false; x.tone = p.tone; });
      exitMenu(sc, 'CLR.');
      menuGo(sc, 1, 'OFF');
      sc.step(`Même valeur en réception : PRE + jusqu'à « ${p.tone} », puis ENT.`)
        .key('PRE+', (x) => { x.l3v = p.tone; }, 'long').key('ENT', (x) => { x.edit = false; });
      exitMenu(sc);
    }, init, withDefaults([P.tone('88.5')], v)),
  },
  {
    id: 'memoire', groupe: 'Fréquences et canaux', titre: '★ Enregistrer un canal',
    note: 'Menu 17 CH-MEM : 128 canaux par voie. La fréquence et les réglages de la voie de travail sont mémorisés.',
    params: [P.freq('freq', 'Fréquence', '446.00625'), P.ch(3)],
    steps: (v) => build((sc, p) => {
      const n = chOk(p.ch);
      enterFreq(sc, analyse(p.freq), '1. ');
      menuGo(sc, 17, 'CH-001');
      const to = `CH-${String(n).padStart(3, '0')}`;
      sc.step(`${n > 1 ? `PRE + ${n - 1} fois jusqu'à « ${to} », puis` : ''} ENT : canal enregistré.`);
      if (n > 1) sc.key('PRE+', (x) => { x.l3v = to; }, 'court', n - 1);
      sc.key('ENT', (x) => { x.edit = false; x.a.ch = n; });
      exitMenu(sc, 'CLR, puis ENT + 1 pour passer en mode canal et le retrouver.');
    }, init, withDefaults([P.freq('freq', '', '446.00625'), P.ch(3)], v)),
  },
  {
    id: 'relais', groupe: 'Fréquences et canaux', titre: 'Relais : décalage (SFT / OFFSET)',
    note: 'Menus 14 SFT (sens) et 15 OFFSET (valeur, 00.0000 à 90.0000 MHz). Saisie de la valeur au clavier supposée.',
    params: [P.freq('rx', 'Fréquence de RÉCEPTION', '438.75000'), P.freq('tx', 'Fréquence d\'ÉMISSION', '430.75000')],
    steps: (v) => build((sc, p) => {
      const o = offset(p.rx, p.tx);
      sc.step(`Réception ${o.rx.label} → émission ${o.tx.label} : décalage ${o.dir} ${o.display} MHz.`);
      enterFreq(sc, o.rx, 'Fréquence de réception. ');
      menuGo(sc, 14, 'OFF');
      menuPick(sc, ['-', 'OFF', '+'], 'OFF', o.dir === '-' ? '-' : '+', (x) => { x.type = `TYPE${o.dir === '-' ? '-' : '+'}`; });
      sc.step('► : réglage 15 OFFSET, puis ENT.').key('►', (x) => { x.l3 = `15 ${MENU[14]}`; x.l3v = '00.0000'; }).key('ENT', (x) => { x.edit = true; });
      const val = Number(o.display).toFixed(4).padStart(7, '0');
      const dig = val.replace('.', '').split('');
      sc.step(`Tapez ${dig.join(' ')} (${val} MHz), puis ENT.`);
      let typed = '';
      dig.forEach((c) => { typed += c; const t = typed.padEnd(6, '0'); sc.key(c, (x) => { x.l3v = `${t.slice(0, 2)}.${t.slice(2)}`; }); });
      sc.key('ENT', (x) => { x.edit = false; });
      exitMenu(sc, `CLR : « ${o.dir === '-' ? 'TYPE-' : 'TYPE+'} » en bas à gauche ; à l'émission, la radio passe sur ${o.tx.label}.`);
    }, init, withDefaults([P.freq('rx', '', '438.75000'), P.freq('tx', '', '430.75000')], v)),
  },
  {
    id: 'inverse', groupe: 'Fréquences et canaux', titre: 'Inverser émission / réception (relais)',
    note: 'Raccourci ENT + 9 (p. 5) : écoute directe de la fréquence d\'émission d\'un relais.',
    steps: () => build((sc) => {
      fast(sc, '9', 'ENT puis 9 : inversion activée (repère ▶ encadré).');
      fast(sc, '9', 'ENT puis 9 : retour à la normale.');
    }, init),
  },
  {
    id: 'pas', groupe: 'Fréquences et canaux', titre: 'Pas de fréquence (STEP)',
    note: 'Raccourci ENT + 8, ou menu 16 STEP (5.00K par défaut).',
    params: [P.sel('step', 'Pas', STEPS, '6.25K')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 16, '5.00K');
      menuPick(sc, STEPS, '5.00K', p.step);
      exitMenu(sc);
    }, init, withDefaults([P.sel('step', '', STEPS, '6.25K')], v)),
  },
  {
    id: 'scan', groupe: 'Fréquences et canaux', titre: 'Balayage (scan)',
    note: 'Raccourci ENT + 5 (p. 5). PRE + / − change le sens du balayage.',
    steps: () => build((sc) => {
      fast(sc, '5', 'ENT puis 5 : le balayage démarre et s\'arrête sur un signal reçu.', (x) => { x.l3 = 'SCAN'; x.l3v = '▲'; });
      sc.step('CLR : arrêt du balayage.').key('CLR', quitter);
    }, canalInit),
  },

  // ---------------------------------------------------------------- Réglages
  {
    id: 'puissance', groupe: 'Réglages', titre: 'Puissance (HIGH 10 W / MOD 5 W / LOW 1 W)',
    note: 'Raccourci ENT + 7 (p. 5) : change en boucle HIGH → MOD → LOW. Menu 10 POWER : même réglage.',
    params: [P.sel('power', 'Puissance', POWERS, 'LOW')],
    steps: (v) => build((sc, p) => {
      const n = (POWERS.indexOf(p.power) - POWERS.indexOf('MOD') + 3) % 3;
      if (!n) sc.step('« MOD » est déjà affiché en bas de l\'écran.');
      for (let i = 1; i <= n; i++) {
        const to = POWERS[(POWERS.indexOf('MOD') + i) % 3];
        fast(sc, '7', `ENT puis 7 : « ${to} » en bas de l'écran.`, (x) => { x.power = to; });
      }
    }, init, withDefaults([P.sel('power', '', POWERS, 'LOW')], v)),
  },
  {
    id: 'sql', groupe: 'Réglages', titre: 'Squelch (silencieux)',
    note: 'Raccourci ENT + 0 (p. 5), ou menu 26 SQL (0 à 9, 4 par défaut). Recommandé : 3 à 5.',
    params: [P.sel('sql', 'Niveau', SQL, '3')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 26, '4');
      menuPick(sc, SQL, '4', p.sql, (x) => { x.sql = Number(p.sql); });
      exitMenu(sc, `CLR : « SQL${p.sql} » en bas de l'écran.`);
    }, init, withDefaults([P.sel('sql', '', SQL, '3')], v)),
  },
  {
    id: 'bande', groupe: 'Réglages', titre: 'Bande large / étroite (W/NA)',
    note: 'PMR446 et la plupart des réseaux airsoft : NARR (étroite).',
    params: [P.sel('bw', 'Bande', ['WIDE', 'NARR'], 'NARR')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 11, 'WIDE');
      menuPick(sc, ['WIDE', 'NARR'], 'WIDE', p.bw);
      exitMenu(sc);
    }, init, withDefaults([P.sel('bw', '', ['WIDE', 'NARR'], 'NARR')], v)),
  },
  {
    id: 'discret', groupe: 'Réglages', titre: 'Mode discret : bips des touches',
    note: 'Menu 20 BEEP. L\'éclairage automatique (menu 19 LED-SW) est sur OFF par défaut ; ENT + 2 l\'allume ou l\'éteint.',
    steps: () => build((sc) => {
      menuGo(sc, 20, 'ON');
      menuPick(sc, ['OFF', 'ON'], 'ON', 'OFF', null, 'Bip des touches coupé.');
      exitMenu(sc);
    }, init),
  },
  {
    id: 'brouillage', groupe: 'Réglages', titre: 'Brouillage vocal (SRMR)',
    note: 'Option. Tous les postes du réseau doivent l\'activer. Le sélecteur sur CT l\'active aussi.',
    steps: () => build((sc) => {
      menuGo(sc, 13, 'OFF');
      menuPick(sc, ['OFF', 'ON'], 'OFF', 'ON', (x) => { x.srm = true; }, '« SRM » s\'affiche sur la voie B.');
      exitMenu(sc);
    }, init),
  },
  {
    id: 'transpondeur', groupe: 'Réglages', titre: 'Transpondeur bibande (RPT)',
    note: 'Menu 27 RPT : ce qui est reçu sur une voie est réémis sur l\'autre (« RPT » à la place de « TRF »).',
    steps: () => build((sc) => {
      menuGo(sc, 27, 'OFF');
      menuPick(sc, ['OFF', 'ON'], 'OFF', 'ON', (x) => { x.trf = 'RPT'; });
      exitMenu(sc);
    }, init),
  },
  {
    id: 'reset', groupe: 'Réglages', titre: 'Retour aux réglages d\'usine',
    note: 'Menu 33 RESET : efface les réglages du menu.',
    steps: () => build((sc) => {
      menuGo(sc, 33, 'RST-NO');
      menuPick(sc, ['RST-NO', 'RST-YES'], 'RST-NO', 'RST-YES', quitter, 'La radio redémarre avec les réglages d\'usine.');
    }, init),
  },
  {
    id: 'kdu', groupe: 'Bases', titre: 'Brancher le KDU (panneau déporté)', supports: ['kdu'],
    note: 'Option vendue à part (TRI ou TCA). Aucun mode d\'emploi TRI publié : touches déduites des KDU TCA / FCS, à vérifier.',
    steps: () => build((sc) => {
      sc.set((x) => { x.off = true; });
      sc.step('Branchez le câble du KDU sur le connecteur de données (flanc droit de la radio) et serrez la bague.');
      sc.step('Allumez la radio : le KDU n\'a pas de batterie, il s\'allume avec elle et affiche le même écran.').set((x) => { x.off = false; });
      sc.step('Sur le KDU, les chiffres 0-9 sont les touches au-dessus et au-dessous de l\'écran, le joystick remplace ◄ ►, PRE ▲ ▼ remplacent PRE + / −, CLR et ENT sont à droite.')
        .key('ENT', () => {});
      sc.step('Le volume (bouton ou VOL+ / VOL−), le sélecteur LD / CT / PT, le PTT et MONI A/B restent sur la radio.');
    }, init),
  },
  {
    id: 'rotation', groupe: 'Réglages', titre: 'Retourner l\'affichage du KDU (flip)', supports: ['kdu'],
    note: 'À vérifier sur votre KDU : la touche exacte n\'est pas publiée par TRI.',
    steps: () => build((sc) => {
      sc.step('Selon le côté où le KDU est porté (à l\'envers sur le gilet), l\'affichage peut être retourné de 180°.');
      sc.step('TOOLS (petite touche à gauche de l\'écran) : sur les KDU de ce type, elle retourne l\'affichage.').key('TOOLS', () => {});
    }, init),
  },
];

// Radio ou KDU : une procédure qui n'utilise que des touches du clavier se fait aussi sur le KDU.
for (const a of ACTIONS) {
  if (a.supports) continue; // procédures propres au KDU
  const radio = a.steps;
  a.steps = (v, via = 'radio') => (via === 'kdu' ? versKdu(radio(v)) : radio(v));
  const used = radio().flatMap((s) => s.actions.map((x) => x.key));
  a.supports = used.length && used.every((id) => KDU_IDS.includes(id)) ? ['radio', 'kdu'] : ['radio'];
}

export const PRC152TRI = {
  id: 'prc152tri',
  marque: 'TRI',
  nom: 'PRC-152 (Falcon III)',
  description: 'Réplique AN/PRC-152A (VHF / UHF) ou 152H (+ HF 25-30 MHz) de Triumph Instrument, 10 / 5 / 1 W, 2 voies, 128 canaux par voie, réception AM aviation ; pilotable depuis le panneau déporté KDU (option).',
  keys: KEYS,
  actions: ACTIONS,
  figure,
  nested,
  ratio: '300 / 780',
  kdu: KDU,
  avertissement: 'D\'après la notice TRI (Quick operator guide). Non précisés par la notice, donc à vérifier sur votre radio : '
    + 'navigation dans le menu (► suivant, ENT, PRE + / −, CLR), nombre de chiffres d\'une fréquence (8 supposés), '
    + 'saisie de la valeur du décalage, touches du KDU. Ce n\'est pas un talkie-walkie PMR446 en libre usage : renseignez-vous avant d\'émettre (ANFR).',
};
