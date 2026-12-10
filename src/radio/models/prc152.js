// TCA AN/PRC-152A (UV), modèle 2023 : réplique bibande analogique VHF / UHF.
// Source : « Guide de référence rapide AN/PRC-152A (UV) », TCA, mai 2023, rév. D (version française) :
// clavier (p. 13), raccourcis par appui long ~2 s (p. 14-15), mémorisation (p. 17),
// menu ENT → PRE + / − → ENT → PRE + / − → ENT (p. 18-19), écran LCD 4 lignes (p. 12).
// ⚠ Non précisé par le manuel, donc supposé et signalé à l'écran : nombre de chiffres d'une
// fréquence (8 : MHz + 5 décimales, comme l'affichage), saisie de la valeur du décalage,
// verrouillage du clavier (appui long sur CLR), présentation exacte des menus.
import { scenario } from '../builder.js';
import { analyse, offset } from '../freq.js';
import { dessinKdu, KDU_KEYS as KDU_KEYS_HARRIS, KDU_LCD_ZONE } from './fcs152.js';

// ------------------------------------------------------------------ menu (p. 18-19)
export const MENU = ['SCAN-FH', 'VOX', 'VOT', 'VOL-MD', 'SQL', 'D.WAIT', 'LED', 'BEEP', 'CT/PT', 'COMP', 'WNBAND',
  'ROGER', 'AUTOLK', 'MIC MD', 'BCLO', 'STEP', 'PONMSG', 'MSG', 'SAVE', 'TOT', 'SCANMD', 'FMDWS', 'CHNAME', 'NAME',
  'RELAY', 'RPT-AL', 'RPT-SPK', 'RPT-PTT', 'RPT-MD', 'TXSEL', 'SPK', 'ZONE', 'GPS', 'GPS-E-N', 'GPS-LIST', 'TX-GPS',
  'RX-GPS', 'KEYSET', 'AUDIO', 'HOP', 'RX-LED', 'TX-LED', 'RESET'];
const STEPS = ['2.5', '5', '6.25', '10', '12.5', '25', '50', '100'];
const SQL = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const ZONES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const POWERS = ['LOW', 'MID', 'HIGH'];

// ------------------------------------------------------------------ écran LCD monochrome 4 lignes (240 × 100)
const W = 240;
const H = 100;
const INK = '#0e1d08';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const MONO = "'Consolas', 'Courier New', monospace";
const T = (x, y, t, { size = 18, anchor = 'start', weight = 700, cls = '' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${MONO}" font-size="${size}" font-weight="${weight}" fill="${INK}" text-anchor="${anchor}" ${cls ? `class="${cls}"` : ''}>${esc(t)}</text>`;

/** Ligne d'une voie : « 400.05000-UHF » (mode fréquence) ou « 400.05000-B/12 » (mode canal). */
const voie = (s, b) => `${b.freq}-${s.mode === 'canal' ? `${s.zone}/${b.ch}` : b.band}`;

export function screenSvg(s) {
  let body = '';
  if (!s.off) {
    // Ligne d'état
    body += T(4, 13, `${s.gps ? 'G' : 'R'} BAT`, { size: 9 });
    body += `<rect x="36" y="5" width="22" height="8" fill="none" stroke="${INK}"/><rect x="38" y="7" width="15" height="4" fill="${INK}"/>`;
    body += T(64, 13, `VULOS ${s.tone ? 'TON' : '   '} -+----- ${s.scr}`, { size: 9 });
    // Voie du haut (ligne 2) : saisie en cours ou fréquence
    const top = s.l2 ?? voie(s, s.top);
    body += T(4, 39, `${s.main === 'top' ? '▶' : ' '}${top}`, { size: 17 });
    body += `<rect x="208" y="27" width="26" height="11" fill="none" stroke="${INK}"/><rect x="210" y="29" width="${s.tx ? 22 : 6}" height="7" fill="${INK}"/>`;
    // Ligne 3 : voie du bas, ou menu / raccourci / champs OPT
    if (s.opt) {
      s.opt.forEach((f, i) => {
        const x = [4, 58, 122, 170][i];
        body += T(x, 64, f, { size: 15, cls: i === s.optSel ? 'lcd-blink' : '' });
      });
    } else if (s.l3) {
      body += T(4, 64, s.l3, { size: 15 });
      if (s.l3v != null) body += T(W - 6, 64, s.l3v, { size: 15, anchor: 'end', cls: s.edit ? 'lcd-blink' : '' });
    } else {
      body += T(4, 64, `${s.main === 'bot' ? '▶' : ' '}${voie(s, s.bot)}`, { size: 17 });
      body += T(W - 6, 64, s.dir ? `${s.dir}${s.offset}` : '-- --', { size: 11, anchor: 'end' });
    }
    // Ligne du bas : indicateurs
    body += `<rect x="0" y="76" width="${W}" height="1" fill="${INK}" opacity=".4"/>`;
    body += T(4, 93, `TYPE ${s.dw ? 'DW' : '  '} TRF DATA ${s.tone ? 'CTC' : '   '} ${s.power} ${s.key}`, { size: 11 });
  }
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="lcd152"><rect width="${W}" height="${H}" rx="3" fill="${s.off ? '#46523a' : '#97e25a'}"/>${body}</svg>`;
}

// ------------------------------------------------------------------ dessin (d'après une photo de la radio, viewBox 0 0 300 780)
const KX = [66, 110, 154, 198];
const KY = [404, 450, 496, 542];
const k = (id, label, letters, fn, c, r) => ({ id, label, letters, fn, x: KX[c], y: KY[r], w: 38, h: 34 });
export const KEYS = [
  k('1', '1', 'ABC', 'CALL', 0, 0), k('2', '2', 'DEF', 'LT', 1, 0), k('3', '3', 'GHI', 'MODE', 2, 0), k('CLR', 'CLR', '', '', 3, 0),
  k('4', '4', 'JKL', '', 0, 1), k('5', '5', 'MNO', 'ZERO', 1, 1), k('6', '6', 'PQR', '▲', 2, 1), k('ENT', 'ENT', '', '', 3, 1),
  k('7', '7', 'STU', 'OPT', 0, 2), k('8', '8', 'VWX', 'PGM', 1, 2), k('9', '9', 'YZ?', '▼', 2, 2),
  { id: 'PRE+', label: '+', x: 198, y: 496, w: 38, h: 40, pre: 'top' },
  { id: 'PRE-', label: '−', x: 198, y: 536, w: 38, h: 40, pre: 'bot' },
  k('0', '0', '', '⟲', 0, 3), { id: '◄', label: '◄', x: KX[1], y: KY[3], w: 38, h: 34 }, { id: '►', label: '►', x: KX[2], y: KY[3], w: 38, h: 34 },
  { id: 'PTT', label: 'PTT', x: 28, y: 170, w: 14, h: 100, side: true },
  { id: 'A▲', label: '▲', x: 30, y: 286, w: 12, h: 32, side: true },
  { id: 'B▼', label: '▼', x: 30, y: 324, w: 12, h: 32, side: true },
  { id: 'VOL', label: 'VOL', x: 150, y: 26, w: 56, h: 58, knob: true },
  { id: 'SEL', label: 'PT LD CT', x: 66, y: 22, w: 30, h: 26, sel: true },
];
const LCD = { x: 62, y: 274, w: 176, h: 73 };
const GLOW = '#86f24c';

const DEFS = `<defs>
  <linearGradient id="p152-body" x1="0" x2="1"><stop offset="0" stop-color="#2a3322"/><stop offset=".08" stop-color="#4a573d"/>
    <stop offset=".5" stop-color="#3f4b34"/><stop offset=".92" stop-color="#465339"/><stop offset="1" stop-color="#283020"/></linearGradient>
  <linearGradient id="p152-batt" x1="0" x2="1"><stop offset="0" stop-color="#2e3725"/><stop offset=".1" stop-color="#4b583e"/>
    <stop offset=".9" stop-color="#44513a"/><stop offset="1" stop-color="#2c3524"/></linearGradient>
  <linearGradient id="p152-knob" x1="0" x2="1"><stop offset="0" stop-color="#050505"/><stop offset=".4" stop-color="#363636"/><stop offset="1" stop-color="#050505"/></linearGradient>
  <linearGradient id="p152-metal" x1="0" x2="1"><stop offset="0" stop-color="#8a8a84"/><stop offset=".4" stop-color="#e6e6e0"/><stop offset="1" stop-color="#85857f"/></linearGradient>
  <linearGradient id="p152-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22261e"/><stop offset="1" stop-color="#0a0c09"/></linearGradient>
</defs>`;

function keySvg(key) {
  if (key.knob) {
    const ridges = Array.from({ length: 8 }, (_, i) =>
      `<line x1="${key.x + 5 + i * 6.5}" y1="${key.y + 8}" x2="${key.x + 5 + i * 6.5}" y2="${key.y + 44}" stroke="#050505" stroke-width="2.6"/>`).join('');
    return `<g data-key="VOL"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h - 8}" rx="12" fill="url(#p152-knob)" stroke="#000"/>${ridges}
      <text x="${key.x + 9}" y="${key.y + 30}" class="rk-sub" style="fill:#ddd;font-size:8px" transform="rotate(-90 ${key.x + 9} ${key.y + 30})">OFF</text>
      <text x="${key.x + 24}" y="${key.y + 28}" class="rk-sub" style="fill:#ddd;font-size:9px">1</text><text x="${key.x + 38}" y="${key.y + 30}" class="rk-sub" style="fill:#ddd;font-size:9px">2</text>
      <rect x="${key.x + 10}" y="${key.y + key.h - 10}" width="${key.w - 20}" height="12" fill="#151515"/></g>`;
  }
  if (key.sel) {
    return `<g data-key="SEL"><path d="M${key.x} ${key.y + 6} h${key.w + 14} a5 5 0 0 1 0 12 h-${key.w + 14} z" fill="url(#p152-knob)" stroke="#000"/>
      <text x="${key.x + 14}" y="${key.y - 3}" text-anchor="middle" class="rk-sub" style="fill:#aaa">PT·LD·CT</text></g>`;
  }
  if (key.side) {
    return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="4" fill="url(#p152-knob)" stroke="#000"/>
      ${key.id === 'PTT' ? Array.from({ length: 8 }, (_, i) => `<line x1="${key.x + 2}" y1="${key.y + 12 + i * 11}" x2="${key.x + key.w - 2}" y2="${key.y + 12 + i * 11}" stroke="#000" stroke-width="1.4"/>`).join('') : ''}
      <text transform="translate(${key.x + key.w + 9} ${key.y + key.h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(key.label)}</text></g>`;
  }
  if (key.pre) {
    const top = key.pre === 'top';
    return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" fill="transparent"/>
      <text x="${key.x + key.w / 2}" y="${key.y + (top ? 20 : 30)}" text-anchor="middle" class="rk-p" style="fill:${GLOW}">${esc(key.label)}</text>
      ${top ? `<text x="${key.x + key.w / 2}" y="${key.y + 40}" text-anchor="middle" class="rk-fn" style="fill:${GLOW};font-size:11px">PRE</text>` : ''}</g>`;
  }
  const word = key.label.length > 1;
  return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="12" fill="url(#p152-key)" stroke="${GLOW}" stroke-width="2" style="filter:drop-shadow(0 0 2px ${GLOW})"/>
    <rect x="${key.x + 5}" y="${key.y + 3}" width="${key.w - 10}" height="${key.h / 2 - 5}" rx="6" fill="#fff" opacity=".05"/>
    <text x="${word ? key.x + key.w / 2 : key.x + 11}" y="${key.y + (word ? 23 : 21)}" text-anchor="middle" class="${word ? 'rk-blue' : 'rk-digit'}" style="fill:${GLOW}">${esc(key.label)}</text>
    ${key.letters ? `<text x="${key.x + 26}" y="${key.y + 14}" text-anchor="middle" class="rk-fn" style="fill:${GLOW}">${esc(key.letters)}</text>` : ''}
    ${key.fn ? `<text x="${key.x + 19}" y="${key.y + 29}" text-anchor="middle" class="rk-fn" style="fill:${GLOW}">${esc(key.fn)}</text>` : ''}</g>`;
}

function nested(screen) {
  return screenSvg(screen).replace('<svg ', `<svg x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" `);
}

// Grille du haut-parleur : motif en escalier de pavés, certains à fentes (comme sur la photo)
const GRILLE = [[3, 0, 'o'], [4, 0, 's'], [5, 0, 'o'], [2, 1, 's'], [3, 1, 's'], [4, 1, 's'], [5, 1, 'o'],
  [1, 2, 'o'], [2, 2, 's'], [3, 2, 's'], [4, 2, 's'], [0, 3, 'p'], [1, 3, 'o'], [2, 3, 's'], [3, 3, 's'], [6, 3, 'p']];

function figure(screen) {
  const grille = GRILLE.map(([c, r, t]) => {
    const x = 58 + c * 30;
    const y = 108 + r * 32;
    const base = `<rect x="${x}" y="${y}" width="24" height="24" rx="5" fill="#36412c" stroke="#252d1e" stroke-width="1.5"/><path d="M${x + 1} ${y + 23} h22 v-22" fill="none" stroke="#56644a" stroke-width="1"/>`;
    if (t === 's') return base + [6, 12, 18].map((d) => `<rect x="${x + 3}" y="${y + d - 2}" width="18" height="3.5" rx="1.5" fill="#131610"/>`).join('');
    if (t === 'p') return `<rect x="${x + 2}" y="${y + 2}" width="20" height="20" rx="6" fill="#36412c" stroke="#252d1e"/><rect x="${x + 5}" y="${y + 9}" width="14" height="6" rx="3" fill="#c9c9bd"/>`;
    return base;
  }).join('');
  const body = `M48 84 Q40 84 40 96 L40 372 Q40 392 54 402 L54 590 Q42 600 42 616 L258 616 Q258 600 246 590 L246 402 Q260 392 260 372 L260 96 Q260 84 252 84 Z`;
  return `<svg viewBox="0 0 300 780" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="TCA AN/PRC-152A">
    <!-- Dessus : antenne, bouton volume, connecteur audio à capuchon -->
    <path d="M220 0 h26 l3 86 h-32 z" fill="url(#p152-knob)"/><rect x="212" y="70" width="42" height="16" rx="3" fill="url(#p152-knob)" stroke="#000"/>
    <rect x="98" y="44" width="40" height="42" rx="4" fill="url(#p152-metal)" stroke="#555"/><line x1="98" y1="58" x2="138" y2="58" stroke="#777"/><line x1="98" y1="72" x2="138" y2="72" stroke="#888"/>
    <rect x="94" y="16" width="48" height="36" rx="10" fill="url(#p152-knob)" stroke="#000"/><ellipse cx="118" cy="19" rx="20" ry="3.5" fill="#2a2a2a"/>
    <!-- Corps et batterie -->
    ${DEFS}
    <path d="${body}" fill="url(#p152-body)" stroke="#262e20" stroke-width="2"/>
    <path d="M48 90 h204" stroke="#5f6e50" stroke-width="1.4"/>
    <rect x="46" y="612" width="208" height="164" rx="10" fill="url(#p152-batt)" stroke="#262e20" stroke-width="2"/>
    <rect x="74" y="616" width="152" height="18" rx="3" fill="#353f2c"/><line x1="46" y1="666" x2="254" y2="666" stroke="#2f3828"/>
    <text x="58" y="100" class="rk-model" style="fill:#d9d9d2;font-style:italic;font-size:15px">AN/PRC-152A</text>
    ${grille}
    <text x="150" y="258" text-anchor="middle" class="rk-sub" style="fill:#e4e4de;font-size:11px;letter-spacing:.04em">WIDEBAND NETWORKING</text>
    <!-- Écran rétroéclairé -->
    <rect x="${LCD.x - 10}" y="${LCD.y - 9}" width="${LCD.w + 20}" height="${LCD.h + 18}" rx="12" fill="#232a1d" stroke="#151912" stroke-width="2"/>
    <g id="lcd-slot">${nested(screen)}</g>
    <!-- Clavier rétroéclairé -->
    <rect x="58" y="394" width="186" height="192" rx="14" fill="#1a1c18" stroke="#0f100e"/>
    <rect x="198" y="496" width="38" height="80" rx="10" fill="#121410" stroke="${GLOW}" stroke-width="2" style="filter:drop-shadow(0 0 2px ${GLOW})"/>
    ${KEYS.map(keySvg).join('')}
    <text x="150" y="606" text-anchor="middle" class="rk-brand" style="fill:#e4e4de;font-style:italic">TCA</text>
    <g id="rk-hl"></g>
  </svg>`;
}

// ------------------------------------------------------------------ KDU (Keypad Display Unit, option)
// Même boîtier que le KDU Harris (et sa réplique FCS) : chiffres 0-9 = touches au-dessus et au-dessous de l'écran,
// joystick = ◄ ►, PRE ▲ ▼ = PRE + / −, CLR et ENT à droite. L'écran reprend celui de la radio (déport synchrone).
const KDU_KEY = { '◄': 'J◄', '►': 'J►', 'PRE+': 'PRE▲', 'PRE-': 'PRE▼' };
const KDU_IDS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', 'ENT', 'PRE+', 'PRE-', '◄', '►'];
// Touches programmables écrites en haut et en bas de l'écran (mêmes repères que le clavier de la radio)
const HAUT = [['0', '', '⟲'], ['1', 'ABC', 'CALL'], ['2', 'DEF', 'LT'], ['3', 'GHI', 'MODE'], ['4', 'JKL', '']];
const BAS = [['5', 'MNO', 'ZERO'], ['6', 'PQR', '▲'], ['7', 'STU', 'OPT'], ['8', 'VWX', 'PGM'], ['9', 'YZ?', '▼']];
// Rangées fines : l'écran de la radio garde ses proportions exactes (240 × 100) au centre.
const softRow = (row, y) => row.map(([n, a, b], i) => {
  const x = 4 + i * 49;
  return `<text x="${x}" y="${y + 20}" font-family="${MONO}" font-size="20" font-weight="900" fill="${INK}">${n}</text>
    <text x="${x + 15}" y="${y + 10}" font-family="${MONO}" font-size="8" font-weight="700" fill="${INK}">${esc(a)}</text>
    <text x="${x + 15}" y="${y + 20}" font-family="${MONO}" font-size="8" font-weight="700" fill="${INK}">${esc(b)}</text>
    <line x1="${x + 45}" y1="${y + 3}" x2="${x + 45}" y2="${y + 21}" stroke="${INK}" stroke-width="1.2"/>`;
}).join('');
/** Écran du KDU : l'écran de la radio à l'identique, encadré des repères des touches programmables. */
export function kduScreenSvg(s) {
  const centre = screenSvg(s).replace('<svg ', '<svg x="5" y="29" width="240" height="100" ');
  const sep = (y) => `<line x1="0" y1="${y}" x2="250" y2="${y}" stroke="${INK}" opacity=".45"/>`;
  const body = s.off ? '' : softRow(HAUT, 1) + sep(27) + centre + sep(131) + softRow(BAS, 134);
  return `<svg viewBox="0 0 250 158" xmlns="http://www.w3.org/2000/svg" class="lcd152kdu"><rect width="250" height="158" rx="3" fill="${s.off ? '#46523a' : '#97e25a'}"/>${body}</svg>`;
}
const kduNested = (s) => kduScreenSvg(s).replace('<svg ', `<svg x="${KDU_LCD_ZONE.x}" y="${KDU_LCD_ZONE.y}" width="${KDU_LCD_ZONE.w}" height="${KDU_LCD_ZONE.h}" `);
export const KDU = {
  id: 'prc152-kdu', nom: 'KDU', keys: KDU_KEYS_HARRIS, ratio: '400 / 250', nested: kduNested,
  figure: (s) => dessinKdu(s, kduNested, 'KDU TCA PRC-152'),
};
const NOMS_KDU = [[/PRE \+ \/ [−-]/g, 'PRE ▲ / ▼'], [/PRE \+/g, 'PRE ▲'], [/PRE [−-]/g, 'PRE ▼'], [/◄/g, 'joystick ◄'], [/►/g, 'joystick ►']];
/** Étapes de la radio traduites pour le KDU (touches et textes). */
const versKdu = (steps) => steps.map((s) => ({
  ...s,
  texte: NOMS_KDU.reduce((txt, [re, v]) => txt.replace(re, v), s.texte),
  actions: s.actions.map((a) => ({ ...a, key: KDU_KEY[a.key] ?? a.key })),
}));

// ------------------------------------------------------------------ état
export const init = () => ({
  off: false, mode: 'freq', main: 'top', zone: 'A', scr: 'PT', power: 'HIGH', key: 'USE', tone: '', gps: false, dw: true,
  top: { freq: '139.05000', band: 'VHF', ch: 1 },
  bot: { freq: '400.05000', band: 'UHF', ch: 12 },
  l2: null, l3: null, l3v: null, edit: false, opt: null, optSel: 0, dir: '', offset: '', tx: false,
});
const canalInit = () => ({ ...init(), mode: 'canal' });
const model = { screen: (s) => JSON.parse(JSON.stringify(s)) };

export function build(fn, initFn, p = {}) {
  const sc = scenario(model, initFn());
  fn(sc, p);
  return sc.build();
}
const withDefaults = (params, v = {}) => Object.fromEntries(params.map((x) => [x.id, v[x.id] ?? x.default]));
const nn = (n) => String(n).padStart(2, '0');
const cur = (x) => (x.main === 'top' ? x.top : x.bot);

/** ENT (menu) → PRE + jusqu'au n° voulu → ENT (entrer dans la fonction). */
function menuGo(sc, n) {
  sc.step(`Appuyez sur ENT pour ouvrir le menu, puis ${n > 1 ? `${n - 1} fois sur PRE + ` : ''}jusqu'à « ${nn(n)} ${MENU[n - 1]} », puis ENT pour entrer dans la fonction.`)
    .key('ENT', (x) => { x.l3 = `${nn(1)}.${MENU[0]}`; x.l3v = null; x.edit = false; });
  if (n > 1) sc.key('PRE+', (x) => { x.l3 = `${nn(n)}.${MENU[n - 1]}`; }, 'court', n - 1);
  sc.key('ENT', (x) => { x.edit = true; });
}

/** Choix de la valeur avec PRE + / −, puis ENT pour valider. */
function menuPick(sc, values, from, to, apply, after = 'ENT : validé.') {
  const d = values.indexOf(to) - values.indexOf(from);
  sc.set((x) => { x.l3v = from; });
  sc.step(`${d ? `Appuyez ${Math.abs(d) > 1 ? `${Math.abs(d)} fois ` : ''}sur PRE ${d > 0 ? '+' : '−'} jusqu'à « ${to} »,` : `« ${to} » est affiché :`} puis ENT pour valider. ${after}`);
  if (d) sc.key(d > 0 ? 'PRE+' : 'PRE-', (x) => { x.l3v = to; }, 'court', Math.abs(d));
  sc.key('ENT', (x) => { x.edit = false; apply?.(x); });
}

const exitMenu = (sc, text = 'Appuyez sur CLR pour quitter le menu.') =>
  sc.step(text).key('CLR', (x) => { x.l3 = null; x.l3v = null; x.edit = false; });

/** Fréquence au clavier : 8 chiffres (MHz + 5 décimales), ex. 446.00625 → 4 4 6 0 0 6 2 5. */
function enterFreq(sc, f, prefix = '') {
  const d = f.label.replace('.', '').split('');
  sc.step(`${prefix}En mode fréquence, tapez la fréquence : ${d.slice(0, 3).join(' ')} ${d.slice(3).join(' ')} (${f.label} MHz).`);
  let typed = '';
  d.forEach((c, i) => {
    typed += c;
    const shown = `${typed.slice(0, 3)}${typed.length > 3 ? `.${typed.slice(3)}` : ''}`.padEnd(9, '-');
    sc.key(c, (x) => {
      if (i === d.length - 1) { Object.assign(cur(x), { freq: f.label, band: f.band }); x.l2 = null; } else x.l2 = shown;
    });
  });
}

/** Raccourci par appui long (~2 s) qui affiche un réglage sur la ligne 3. */
function shortcut(sc, keyId, label, values, from, to, text, apply) {
  sc.step(text).key(keyId, (x) => { x.l3 = label; x.l3v = from; x.edit = true; }, 'long');
  const d = values.indexOf(to) - values.indexOf(from);
  if (d) sc.step(`Choisissez « ${to} » avec PRE ${d > 0 ? '+' : '−'}.`).key(d > 0 ? 'PRE+' : 'PRE-', (x) => { x.l3v = to; }, 'court', Math.abs(d));
}

const P = {
  freq: (id, label, def) => ({ id, type: 'freq', label, default: def }),
  ch: (def = 1) => ({ id: 'ch', type: 'channel', label: 'Numéro de canal dans la zone (1-16)', default: def }),
  tone: (def = '88.5') => ({ id: 'tone', type: 'tone', label: 'CTCSS', default: def }),
  sel: (id, label, options, def) => ({ id, type: 'select', label, options, default: def }),
};
const chOk = (n) => Math.min(16, Math.max(1, Number(n) || 1));

// ------------------------------------------------------------------ procédures
export const ACTIONS = [
  {
    id: 'allumer', groupe: 'Bases', titre: 'Allumer, volume et sélecteur PT / LD / CT',
    steps: () => build((sc) => {
      sc.set((x) => { x.off = true; });
      sc.step('Tournez le bouton marche / volume dans le sens horaire jusqu\'au déclic : la radio s\'allume. Continuez pour monter le volume.')
        .key('VOL', (x) => { x.off = false; }, 'tourner');
      sc.step('Sélecteur du dessus sur PT : fonctionnement normal (en clair). LD = programmation par ordinateur, CT = brouillage vocal (« CT » s\'affiche).')
        .key('SEL', (x) => { x.scr = 'PT'; }, 'tourner');
    }, init),
  },
  {
    id: 'freqcanal', groupe: 'Bases', titre: 'Mode fréquence ↔ mode canal',
    note: 'Raccourci 7 du manuel (touche 0).',
    steps: () => build((sc) => {
      sc.step('Appui long (~2 s) sur 0 : passage en mode canal (zone et numéro, ex. « A/1 », à la place de VHF / UHF).')
        .key('0', (x) => { x.mode = 'canal'; }, 'long');
      sc.step('Nouvel appui long sur 0 : retour au mode fréquence.').key('0', (x) => { x.mode = 'freq'; }, 'long');
    }, init),
  },
  {
    id: 'voie', groupe: 'Bases', titre: 'Voie principale (haut / bas)',
    note: 'Double réception : les deux voies sont écoutées, le repère ▶ indique la voie principale (émission, réglages).',
    steps: () => build((sc) => {
      sc.step('Touche latérale ▼ (sous le PTT) : la voie du bas devient principale.').key('B▼', (x) => { x.main = 'bot'; });
      sc.step('Touche latérale ▲ : retour sur la voie du haut.').key('A▲', (x) => { x.main = 'top'; });
    }, init),
  },
  {
    id: 'canal', groupe: 'Bases', titre: 'Changer de canal',
    params: [P.ch(5)],
    steps: (v) => build((sc, p) => {
      const n = chOk(p.ch);
      sc.step(`En mode canal, PRE + / − fait défiler les canaux mémorisés : ${n - 1 ? `${n - 1} appui(s) sur PRE + jusqu'à « A/${n} »` : '« A/1 » est affiché'}.`);
      if (n > 1) sc.key('PRE+', (x) => { x.top.ch = n; }, 'court', n - 1);
    }, () => ({ ...canalInit(), top: { freq: '446.00625', band: 'UHF', ch: 1 } }), withDefaults([P.ch(5)], v)),
  },
  {
    id: 'zone', groupe: 'Bases', titre: 'Changer de zone (A à H)',
    note: '8 zones de 16 canaux = 128 canaux.',
    params: [P.sel('zone', 'Zone', ZONES, 'B')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 32);
      menuPick(sc, ZONES, 'A', p.zone, (x) => { x.zone = p.zone; });
      exitMenu(sc, `CLR : les canaux de la zone ${p.zone} s'affichent (« ${p.zone}/… »).`);
    }, canalInit, withDefaults([P.sel('zone', '', ZONES, 'B')], v)),
  },
  {
    id: 'verrou', groupe: 'Bases', titre: 'Verrouiller / déverrouiller le clavier',
    note: 'Le manuel indique « CLR : sortie / verrouillage du clavier » sans préciser l\'appui : appui long supposé. Menu 13 AUTOLK = verrouillage automatique.',
    steps: () => build((sc) => {
      sc.step('Appui long sur CLR : « KEY » s\'affiche en bas à droite, le clavier est verrouillé.').key('CLR', (x) => { x.key = 'KEY'; }, 'long');
      sc.step('Nouvel appui long sur CLR : « USE », clavier utilisable.').key('CLR', (x) => { x.key = 'USE'; }, 'long');
    }, init),
  },
  {
    id: 'touches', groupe: 'Bases', titre: 'Haut-parleur, éclairage, radio FM, copie de fréquence',
    note: 'Fonctions secondaires : appui long (~2 s) sur la touche.',
    steps: () => build((sc) => {
      shortcut(sc, '1', 'AUXSPKR', ['OFF', 'ON'], 'OFF', 'ON', '1 (long) : haut-parleur auxiliaire, « AUXSPKR ».');
      sc.step('CLR pour valider et quitter.').key('CLR', (x) => { x.l3 = null; x.l3v = null; x.edit = false; });
      shortcut(sc, '2', 'BACKLIGH', ['AUTO', 'OFF', 'ON'], 'AUTO', 'AUTO', '2 (long) : rétroéclairage, « BACKLIGH » AUTO / OFF / ON.');
      sc.step('CLR pour valider et quitter.').key('CLR', (x) => { x.l3 = null; x.l3v = null; x.edit = false; });
      sc.step('3 (long) : radio FM / AM. ◄ ► : choix FM ou AM ; 6 (▲) / 9 (▼) : recherche de station. 3 (long) pour quitter.')
        .key('3', (x) => { x.l3 = '  102.5'; x.l3v = 'FM'; }, 'long')
        .key('3', (x) => { x.l3 = null; x.l3v = null; }, 'long');
      sc.step('5 (long) : copie de fréquence ZERO, « Freq. / CDC. ». Émettez avec l\'autre radio à 5-10 cm : sa fréquence et sa sous-tonalité sont lues.')
        .key('5', (x) => { x.l3 = 'Freq.  CDC.'; x.l3v = null; }, 'long');
    }, init),
  },

  // ---------------------------------------------------------------- Fréquences et canaux
  {
    id: 'frequence', groupe: 'Fréquences et canaux', titre: 'Saisir une fréquence',
    note: 'Nombre de chiffres non précisé par le manuel : 8 supposés (comme l\'affichage). Si la radio valide plus tôt, c\'est normal.',
    params: [P.freq('freq', 'Fréquence', '446.00625')],
    steps: (v) => build((sc, p) => {
      enterFreq(sc, analyse(p.freq), 'Mode fréquence (appui long sur 0 si besoin). ');
    }, init, withDefaults([P.freq('freq', '', '446.00625')], v)),
  },
  {
    id: 'opt', groupe: 'Fréquences et canaux', titre: 'CTCSS et puissance (réglage rapide OPT)',
    note: 'Raccourci 5 du manuel : 7 (long). Champs de gauche à droite : sous-tonalité, puissance, sens du décalage, valeur du décalage.',
    params: [P.tone('88.5'), P.sel('power', 'Puissance', POWERS, 'LOW')],
    steps: (v) => build((sc, p) => {
      sc.step('7 (long) : les paramètres rapides s\'affichent, le premier champ (sous-tonalité) clignote.')
        .key('7', (x) => { x.opt = ['OFF', x.power, '---', '00.000']; x.optSel = 0; }, 'long');
      if (p.tone !== 'OFF') {
        sc.step(`PRE + / − jusqu'à « ${p.tone} » (la liste des CTCSS défile).`)
          .key('PRE+', (x) => { x.opt[0] = p.tone; }, 'long');
      }
      const dn = 2 - POWERS.indexOf(p.power); // départ : HIGH
      sc.step(`► : champ puissance, ${dn ? `puis ${dn} fois sur PRE − jusqu'à` : 'déjà sur'} « ${p.power} ».`)
        .key('►', (x) => { x.optSel = 1; });
      if (dn) sc.key('PRE-', (x) => { x.opt[1] = p.power; }, 'court', dn);
      sc.step('ENT pour valider.').key('ENT', (x) => {
        x.tone = p.tone === 'OFF' ? '' : p.tone; x.power = p.power; x.opt = null;
      });
    }, init, withDefaults([P.tone('88.5'), P.sel('power', '', POWERS, 'LOW')], v)),
  },
  {
    id: 'memoire', groupe: 'Fréquences et canaux', titre: '★ Enregistrer un canal',
    note: 'Séquence du manuel (p. 17) : en mode fréquence, régler fréquence et sous-tonalité, puis ENT (long) et choisir le numéro.',
    params: [P.freq('freq', 'Fréquence', '446.00625'), P.ch(3), P.tone('OFF')],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      const n = chOk(p.ch);
      enterFreq(sc, f, '1. ');
      if (p.tone !== 'OFF') {
        sc.step(`2. Sous-tonalité : 7 (long), PRE + / − jusqu'à « ${p.tone} », puis ENT.`)
          .key('7', (x) => { x.opt = ['OFF', x.power, '---', '00.000']; x.optSel = 0; }, 'long')
          .key('PRE+', (x) => { x.opt[0] = p.tone; }, 'long')
          .key('ENT', (x) => { x.tone = p.tone; x.opt = null; });
      }
      sc.step(`${p.tone !== 'OFF' ? '3' : '2'}. ENT (long, ~2 s) : mémorisation, le numéro de canal s'affiche.`)
        .key('ENT', (x) => { x.l3 = `MEM ${x.zone}/`; x.l3v = '1'; x.edit = true; }, 'long');
      if (n > 1) sc.step(`PRE + ${n - 1} fois jusqu'au canal ${n}.`).key('PRE+', (x) => { x.l3v = String(n); }, 'court', n - 1);
      sc.step('ENT : canal enregistré. Appui long sur 0 pour passer en mode canal et le retrouver.')
        .key('ENT', (x) => { x.l3 = null; x.l3v = null; x.edit = false; x.top.ch = n; })
        .key('0', (x) => { x.mode = 'canal'; }, 'long');
    }, init, withDefaults([P.freq('freq', '', '446.00625'), P.ch(3), P.tone('OFF')], v)),
  },
  {
    id: 'relais', groupe: 'Fréquences et canaux', titre: 'Relais : émission ≠ réception (décalage)',
    note: 'Sens et valeur du décalage = champs 3 et 4 du réglage rapide OPT (7 long). Saisie de la valeur non détaillée par le manuel : au clavier, sinon PRE + / −.',
    params: [P.freq('rx', 'Fréquence de RÉCEPTION', '438.75000'), P.freq('tx', 'Fréquence d\'ÉMISSION', '430.75000')],
    steps: (v) => build((sc, p) => {
      const o = offset(p.rx, p.tx);
      sc.step(`Réception ${o.rx.label} → émission ${o.tx.label} : décalage ${o.dir} ${o.display} MHz.`);
      enterFreq(sc, o.rx, 'Fréquence de réception. ');
      sc.step('7 (long) : réglage rapide. ► ► : champ « sens du décalage ».')
        .key('7', (x) => { x.opt = ['OFF', x.power, '---', '00.000']; x.optSel = 0; }, 'long')
        .key('►', (x) => { x.optSel = 2; }, 'court', 2);
      sc.step(`PRE + / − jusqu'à « ${o.dir} ».`).key(o.dir === '-' ? 'PRE-' : 'PRE+', (x) => { x.opt[2] = o.dir; });
      const dig = o.display.replace('.', '').split('');
      sc.step(`► : champ « valeur », tapez ${dig.join(' ')} (${o.display} MHz).`).key('►', (x) => { x.optSel = 3; });
      let typed = '';
      dig.forEach((c, i) => { typed += c; const t = typed; sc.key(c, (x) => { x.opt[3] = i === dig.length - 1 ? o.display : `${t.slice(0, 2)}.${t.slice(2)}`; }); });
      sc.step(`ENT : validé. « ${o.dir}${o.display} » s'affiche ; à l'émission, la radio passe sur ${o.tx.label}.`)
        .key('ENT', (x) => { x.dir = o.dir === 'OFF' ? '' : o.dir; x.offset = o.display; x.opt = null; });
    }, init, withDefaults([P.freq('rx', '', '438.75000'), P.freq('tx', '', '430.75000')], v)),
  },
  {
    id: 'pas', groupe: 'Fréquences et canaux', titre: 'Pas de fréquence (STEP)',
    params: [P.sel('step', 'Pas (kHz)', STEPS, '6.25')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 16);
      menuPick(sc, STEPS, '12.5', p.step);
      exitMenu(sc);
    }, init, withDefaults([P.sel('step', '', STEPS, '6.25')], v)),
  },

  // ---------------------------------------------------------------- Réglages
  {
    id: 'puissance', groupe: 'Réglages', titre: 'Puissance d\'émission (PGM)',
    params: [P.sel('power', 'Puissance', POWERS, 'LOW')],
    steps: (v) => build((sc, p) => {
      shortcut(sc, '8', 'TX.POWER', POWERS, 'HIGH', p.power, '8 (long) : « TX.POWER » s\'affiche.');
      sc.step(`ENT pour valider : « ${p.power} » en bas de l'écran.`).key('ENT', (x) => { x.power = p.power; x.l3 = null; x.l3v = null; x.edit = false; });
    }, init, withDefaults([P.sel('power', '', POWERS, 'LOW')], v)),
  },
  {
    id: 'sql', groupe: 'Réglages', titre: 'Squelch (silencieux)',
    note: 'Recommandé : 3 à 5. Raccourci possible : 4 (long), d\'après les guides utilisateurs (à vérifier).',
    params: [P.sel('sql', 'Niveau', SQL, '3')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 5);
      menuPick(sc, SQL, '5', p.sql);
      exitMenu(sc);
    }, init, withDefaults([P.sel('sql', '', SQL, '3')], v)),
  },
  {
    id: 'bande', groupe: 'Réglages', titre: 'Bande étroite (N) / large (W)',
    note: 'PMR446 et la plupart des réseaux airsoft : N (étroite).',
    params: [P.sel('bw', 'Bande', ['W', 'N'], 'N')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 11);
      menuPick(sc, ['W', 'N'], 'W', p.bw);
      exitMenu(sc);
    }, init, withDefaults([P.sel('bw', '', ['W', 'N'], 'N')], v)),
  },
  {
    id: 'dw', groupe: 'Réglages', titre: 'Veille simple / double (D.WAIT)',
    steps: () => build((sc) => {
      menuGo(sc, 6);
      menuPick(sc, ['OFF', 'ON'], 'ON', 'OFF', (x) => { x.dw = false; }, 'Une seule voie est écoutée.');
      exitMenu(sc);
    }, init),
  },
  {
    id: 'discret', groupe: 'Réglages', titre: 'Mode discret : bips et annonces vocales',
    steps: () => build((sc) => {
      menuGo(sc, 8);
      menuPick(sc, ['OFF', 'ON'], 'ON', 'OFF', null, 'Bip des touches coupé.');
      exitMenu(sc, 'CLR.');
      menuGo(sc, 39);
      menuPick(sc, ['CN', 'EN', 'OFF'], 'EN', 'OFF', null, 'Annonces vocales coupées.');
      exitMenu(sc);
    }, init),
  },
  {
    id: 'reset', groupe: 'Réglages', titre: 'Retour aux réglages d\'usine',
    note: 'VFO efface les réglages du menu ; FULL efface aussi tous les canaux mémorisés.',
    params: [P.sel('lvl', 'Niveau', ['VFO', 'FULL'], 'VFO')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 43);
      sc.set((x) => { x.l3v = 'VFO'; });
      sc.step(`${p.lvl === 'FULL' ? 'PRE + jusqu\'à « FULL », puis ' : ''}ENT, puis tapez le mot de passe 0 0 0 0 (par défaut).`);
      if (p.lvl === 'FULL') sc.key('PRE+', (x) => { x.l3v = 'FULL'; });
      sc.key('ENT', (x) => { x.l3v = '----'; });
      ['0', '0', '0', '0'].forEach((d, i) => sc.key(d, (x) => { x.l3v = '*'.repeat(i + 1).padEnd(4, '-'); }));
      sc.step('Réinitialisation effectuée : la radio redémarre.').set(() => {});
    }, init, withDefaults([P.sel('lvl', '', ['VFO', 'FULL'], 'VFO')], v)),
  },
  {
    id: 'kdu', groupe: 'Bases', titre: 'Brancher le KDU (panneau déporté)', supports: ['kdu'],
    note: 'Option vendue à part. Le KDU reproduit exactement l\'écran et le clavier de la radio : mêmes touches, mêmes menus, mêmes raccourcis.',
    steps: () => build((sc) => {
      sc.set((x) => { x.off = true; });
      sc.step('Retirez le capot de protection du port de données (flanc droit de la radio) et branchez-y le câble du KDU, bien serré.');
      sc.step('Le KDU n\'a pas de batterie : il s\'allume avec la radio. Tournez le bouton marche / volume de la radio : l\'écran du KDU affiche la même chose que la radio.')
        .set((x) => { x.off = false; });
      sc.step('Sur le KDU, les chiffres 0-9 sont les touches au-dessus et au-dessous de l\'écran, le joystick remplace ◄ ►, PRE ▲ ▼ remplacent PRE + / −, CLR et ENT sont à droite.')
        .key('ENT', () => {});
      sc.step('Toutes les procédures « clavier » de cette radio se font aussi sur le KDU : choisissez « SUR LE KDU » quand l\'appli le propose.');
      sc.step('Le volume, le sélecteur PT / LD / CT, le PTT et les touches latérales ▲ ▼ restent sur la radio.');
    }, init),
  },
  {
    id: 'rotation', groupe: 'Réglages', titre: 'Retourner l\'affichage du KDU (flip)', supports: ['kdu'],
    note: 'À vérifier sur votre KDU : la touche ou le menu exact n\'est pas publié par TCA.',
    steps: () => build((sc) => {
      sc.step('Selon le côté où le KDU est porté (droitier / gaucher, à l\'envers sur le gilet), l\'affichage peut être retourné de 180°.');
      sc.step('TOOLS (petite touche à gauche de l\'écran) : sur les KDU de ce modèle, elle retourne l\'affichage. Sinon, cherchez le réglage dans le menu d\'affichage du KDU.')
        .key('TOOLS', () => {});
    }, init),
  },
  {
    id: 'scan', groupe: 'Fréquences et canaux', titre: 'Balayage (scan) vers le haut / le bas',
    note: 'Raccourcis 6 (▲) et 9 (▼) en appui long, d\'après les guides utilisateurs : à vérifier sur votre radio. Menu 21 SCANMD : mode d\'arrêt du balayage.',
    steps: () => build((sc) => {
      sc.step('6 (long) : balayage vers le haut. La radio s\'arrête sur un signal reçu.').key('6', (x) => { x.l3 = 'SCAN'; x.l3v = '▲'; }, 'long');
      sc.step('CLR : arrêt du balayage.').key('CLR', (x) => { x.l3 = null; x.l3v = null; });
      sc.step('9 (long) : balayage vers le bas.').key('9', (x) => { x.l3 = 'SCAN'; x.l3v = '▼'; }, 'long');
      sc.step('CLR : arrêt du balayage.').key('CLR', (x) => { x.l3 = null; x.l3v = null; });
    }, canalInit),
  },
];

// Radio ou KDU : une procédure qui n'utilise que des touches du clavier se fait aussi sur le KDU.
for (const a of ACTIONS) {
  if (a.supports) continue; // procédures propres au KDU : déjà écrites pour lui
  const radio = a.steps;
  a.steps = (v, via = 'radio') => (via === 'kdu' ? versKdu(radio(v)) : radio(v));
  const used = radio().flatMap((s) => s.actions.map((x) => x.key));
  a.supports = used.length && used.every((id) => KDU_IDS.includes(id)) ? ['radio', 'kdu'] : ['radio'];
}

export const PRC152 = {
  id: 'prc152',
  marque: 'TCA',
  nom: 'PRC-152A (2023)',
  description: 'Réplique AN/PRC-152A bibande VHF / UHF, double réception, 128 canaux en 8 zones ; pilotable depuis le panneau déporté KDU (option).',
  keys: KEYS,
  actions: ACTIONS,
  figure,
  nested,
  ratio: '300 / 780',
  kdu: KDU,
  avertissement: 'D\'après le guide TCA de mai 2023. Non précisés par le manuel, donc à vérifier sur votre radio : nombre de chiffres '
    + 'd\'une fréquence (8 supposés), saisie de la valeur du décalage, verrouillage par CLR (appui long), affichage exact des menus, '
    + 'raccourcis 6 / 9 (balayage) et réglage du retournement d\'écran du KDU. '
    + 'Ce n\'est pas un talkie-walkie PMR446 en libre usage : renseignez-vous avant d\'émettre (ANFR).',
};
