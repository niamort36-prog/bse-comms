// FCS AN/PRC-152(A) « FALCON III » : réplique analogique VHF / UHF, avec panneau déporté KDU (option).
// Source : « FCS AN/PRC-152A Multiband Handheld Radio Quick Reference Guide » (PN 689740, rév. A, 2021) :
// touches (p. 6-9), écran (p. 7), fréquence / CTCSS (p. 13-14), puissance / bande (p. 15), canaux (p. 16-17),
// double veille (p. 18), FM (p. 19), audio (p. 20), squelch (p. 21), pas / TOT (p. 22), éclairage / sortie 6 broches
// (p. 23), bips PTT (p. 24), luminosité (p. 25), verrou (p. 26), remise à zéro (p. 28) ; KDU : p. 29-55 ;
// caractéristiques (p. 56) : 0,7 à 4,5 W, -120 dBm, pas 5 / 10 / 12,5 kHz, 99 canaux.
// Une même procédure se joue sur la radio ou sur le KDU : les touches sont traduites (◄ ► → joystick, PRE → PRE ▲▼…).
// ⚠ Supposé (non précisé ou illisible dans le guide) : position initiale du curseur des menus, noms exacts de
// certaines valeurs (LAMPTIME), saisie d'une fréquence au pas de 6,25 kHz (4 décimales affichées).
import { scenario } from '../builder.js';
import { analyse, CTCSS } from '../freq.js';

// ------------------------------------------------------------------ menus
export const PGM = ['1.AUDIO_SET', '2.SQL', '3.SETP', '4.TOT', '5.LAMPTIME', '6.POWEROUT', '7.PTT TONE'];
const SQL = ['LEVEL0', 'LEVEL1', 'LEVEL2', 'LEVEL3', 'LEVEL4', 'LEVEL5', 'LEVEL6', 'LEVEL7', 'LEVEL8'];
const STEPS = ['5K', '10K', '12.5K'];
const TOT = ['NO TOT', '1MINUTE', '2MINUTE', '3MINUTE', '4MINUTE', '5MINUTE', '6MINUTE', '7MINUTE', '8MINUTE'];
const TONES = ['OFF', ...CTCSS];

// ------------------------------------------------------------------ appareil en cours (radio ou KDU) pendant la construction
let VIA = 'radio';
const KDU_KEY = { '◄': 'J◄', '►': 'J►', 'PRE+': 'PRE▲', 'PRE-': 'PRE▼', 'VOL+': 'VOL▲', 'VOL-': 'VOL▼', KNOB: 'J●' };
const NOMS = {
  radio: { '◄': '◄', '►': '►', 'PRE+': 'PRE +', 'PRE-': 'PRE −', 'VOL+': 'VOL +', 'VOL-': 'VOL −', KNOB: 'le bouton multifonction' },
  kdu: { '◄': 'joystick ◄', '►': 'joystick ►', 'PRE+': 'PRE ▲', 'PRE-': 'PRE ▼', 'VOL+': 'VOL ▲', 'VOL-': 'VOL ▼', KNOB: 'le joystick (appui)' },
};
/** Identifiant de touche sur l'appareil en cours. */
const K = (id) => (VIA === 'kdu' ? KDU_KEY[id] ?? id : id);
/** Nom de touche à afficher dans le texte. */
const N = (id) => NOMS[VIA][id] ?? id;

// ------------------------------------------------------------------ écran
const INK = '#14200a';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const MONO = "'Consolas', 'Courier New', monospace";
const CW = 0.6; // largeur d'un caractère (em)

/** Une ligne faite de segments [texte, inversé ?]. */
function seg(line, x, y, size, bg) {
  let out = '';
  let cx = x;
  for (const [txt, inv] of line) {
    const w = String(txt).length * size * CW;
    if (inv) out += `<rect x="${cx - 1}" y="${y - size * 0.85}" width="${w + 2}" height="${size * 1.05}" fill="${INK}"/>`;
    out += `<text x="${cx}" y="${y}" font-family="${MONO}" font-size="${size}" font-weight="700" fill="${inv ? bg : INK}" xml:space="preserve">${esc(txt)}</text>`;
    cx += w;
  }
  return out;
}

/** Contenu commun (ligne d'état + 3 lignes) dans une zone de 250 × 72 décalée de dy. */
function corps(s, dy, bg) {
  let b = seg([[`${s.tx ? 'T' : 'R'} BAT`, false]], 4, dy + 10, 9, bg);
  b += `<rect x="38" y="${dy + 3}" width="26" height="7" fill="none" stroke="${INK}"/><rect x="40" y="${dy + 5}" width="18" height="3" fill="${INK}"/>`;
  b += seg([['VULOS MOI ▪▪-----PT', false]], 70, dy + 10, 9, bg);
  if (s.page) {
    s.page.forEach((line, i) => { b += seg(line, 4, dy + 30 + i * 19, i === 2 && s.page.length === 3 && s.hint ? 11 : 15, bg); });
    return b;
  }
  const sel = (id) => (s.sel === id ? '◄' : ' ');
  b += seg([[`${s.entry ?? s.freq}`, false], ['  ', false], [s.mode === 'chan' ? 'CHAN' : s.band, false]], 4, dy + 30, 16, bg);
  b += `<rect x="196" y="${dy + 21}" width="44" height="9" fill="none" stroke="${INK}"/><rect x="198" y="${dy + 23}" width="${s.rx ? 34 : 8}" height="5" fill="${INK}"/>`;
  b += seg([[`LOS${sel('TYPE')}`, false], [`${s.trf}${sel('TRF')}`, false], [`${s.fm ? 'WFM' : 'FM'}${sel('MOD')} `, false],
    [`${s.chan}${sel('CHAN')}`, false]], 4, dy + 50, 15, bg);
  b += seg([['TYPE  TRF  MOD  CHAN ', false], ['KEY', s.lock], [sel('KEY'), false]], 4, dy + 66, 10, bg);
  return b;
}

const RADIO_BG = '#c9e04a';
export function screenSvg(s) {
  const body = s.off ? '' : corps(s, 2, RADIO_BG);
  return `<svg viewBox="0 0 250 74" xmlns="http://www.w3.org/2000/svg" class="lcd152fcs"><rect width="250" height="74" rx="3" fill="${s.off ? '#5a6338' : RADIO_BG}"/>${body}</svg>`;
}

// Écran du KDU : touches programmables écrites en haut et en bas de l'écran
const KDU_BG = '#8fe05a';
const HAUT = [['0', '⟲', ''], ['1', 'ABC', 'CALL'], ['2', 'EDF', 'LT'], ['3', 'GHI', 'MODE'], ['4', 'JKL', 'SQ.']];
const BAS = [['5', 'MNO', 'ZERO'], ['6', 'PQR', '▲'], ['7', 'STU', 'OPT'], ['8', 'VWX', 'PGM'], ['9', 'YZ?', '▼']];
const softRow = (row, y) => row.map(([n, a, b], i) => {
  const x = 3 + i * 49;
  return `<text x="${x}" y="${y + 24}" font-family="${MONO}" font-size="26" font-weight="900" fill="${INK}">${n}</text>
    <text x="${x + 19}" y="${y + 11}" font-family="${MONO}" font-size="9" font-weight="700" fill="${INK}">${esc(a)}</text>
    <text x="${x + 19}" y="${y + 23}" font-family="${MONO}" font-size="9" font-weight="700" fill="${INK}">${esc(b)}</text>
    <line x1="${x + 46}" y1="${y + 2}" x2="${x + 46}" y2="${y + 26}" stroke="${INK}" stroke-width="1.5"/>`;
}).join('');
export function kduScreenSvg(s) {
  const body = s.off ? '' : softRow(HAUT, 2) + corps(s, 38, KDU_BG) + softRow(BAS, 126);
  return `<svg viewBox="0 0 250 158" xmlns="http://www.w3.org/2000/svg" class="lcd152kdu"><rect width="250" height="158" rx="3" fill="${s.off ? '#4b5a3a' : KDU_BG}"/>${body}</svg>`;
}

// ------------------------------------------------------------------ dessin de la radio (viewBox 0 0 300 840, d'après la photo × 0,6)
const KX = [74, 113, 151, 189];
const KY = [384, 415, 448, 480];
const k = (id, label, letters, fn, c, r) => ({ id, label, letters, fn, x: KX[c], y: KY[r], w: 33, h: 24 });
export const KEYS = [
  k('1', '1', 'ABC', 'CALL', 0, 0), k('2', '2', 'DEF', 'LT', 1, 0), k('3', '3', 'GHI', 'MODE', 2, 0), k('CLR', 'CLR', '', '', 3, 0),
  k('4', '4', 'JKL', '', 0, 1), k('5', '5', 'MNO', 'ZERO', 1, 1), k('6', '6', 'PQR', '▲', 2, 1), k('ENT', 'ENT', '', '', 3, 1),
  k('7', '7', 'STU', 'OPT', 0, 2), k('8', '8', 'VWX', 'PGM', 1, 2), k('9', '9', 'YZ?', '▼', 2, 2),
  { id: 'PRE+', label: '+', x: 189, y: 448, w: 33, h: 28, pre: 'top' },
  { id: 'PRE-', label: '−', x: 189, y: 478, w: 33, h: 28, pre: 'bot' },
  k('0', '0', '', '⟲', 0, 3), { id: '◄', label: '◄', x: KX[1], y: KY[3], w: 33, h: 24 }, { id: '►', label: '►', x: KX[2], y: KY[3], w: 33, h: 24 },
  // Côté gauche (de haut en bas) : VOL −, VOL +, alternat, squelch
  { id: 'VOL-', label: 'VOL−', x: 18, y: 140, w: 12, h: 22, side: true },
  { id: 'VOL+', label: 'VOL+', x: 18, y: 166, w: 12, h: 22, side: true },
  { id: 'PTT', label: 'PTT', x: 13, y: 222, w: 17, h: 82, side: true, ptt: true },
  { id: 'SQL', label: 'SQL', x: 18, y: 312, w: 12, h: 20, side: true },
  // Dessus : bouton multifonction (marche, validation, réglage)
  { id: 'KNOB', label: 'BOUTON', x: 132, y: 10, w: 62, h: 76, knob: true },
];
const LCD = { x: 60, y: 285, w: 178, h: 53 };

const DEFS_RADIO = `<defs>
  <linearGradient id="f1-body" x1="0" x2="1"><stop offset="0" stop-color="#46552f"/><stop offset=".08" stop-color="#61734a"/>
    <stop offset=".55" stop-color="#5b6c43"/><stop offset=".93" stop-color="#53633c"/><stop offset="1" stop-color="#3f4c2a"/></linearGradient>
  <linearGradient id="f1-batt" x1="0" x2="1"><stop offset="0" stop-color="#4a5932"/><stop offset=".1" stop-color="#63754b"/>
    <stop offset=".9" stop-color="#5a6b43"/><stop offset="1" stop-color="#44522d"/></linearGradient>
  <linearGradient id="f1-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4d46"/><stop offset="1" stop-color="#25281f"/></linearGradient>
  <linearGradient id="f1-metal" x1="0" x2="1"><stop offset="0" stop-color="#8d8f88"/><stop offset=".4" stop-color="#e2e2dc"/><stop offset="1" stop-color="#9a9c94"/></linearGradient>
  <linearGradient id="f1-knob" x1="0" x2="1"><stop offset="0" stop-color="#0c0c0c"/><stop offset=".45" stop-color="#2c2c2c"/><stop offset="1" stop-color="#0c0c0c"/></linearGradient>
</defs>`;

function keySvg(key) {
  if (key.knob) {
    const ridges = Array.from({ length: 10 }, (_, i) =>
      `<rect x="${key.x + 3 + i * 5.8}" y="${key.y + 44}" width="3" height="${key.h - 47}" rx="1" fill="#000" opacity=".7"/>`).join('');
    return `<g data-key="KNOB">
      <rect x="${key.x - 3}" y="${key.y + 40}" width="${key.w + 6}" height="${key.h - 40}" rx="4" fill="url(#f1-knob)"/>${ridges}
      <rect x="${key.x}" y="${key.y}" width="${key.w}" height="42" rx="7" fill="url(#f1-knob)" stroke="#000"/>
      <rect x="${key.x + 2}" y="${key.y + 1}" width="${key.w - 4}" height="7" rx="4" fill="#383838"/>
      <text x="${key.x + 9}" y="${key.y + 29}" style="font: 700 10px Arial; fill: #eee">4</text>
      <text x="${key.x + 22}" y="${key.y + 29}" style="font: 700 10px Arial; fill: #eee">5</text>
      <text transform="translate(${key.x + 38} ${key.y + 12}) rotate(90)" style="font: 700 8px Arial; fill: #eee">SCAN</text>
      <text transform="translate(${key.x + 50} ${key.y + 16}) rotate(90)" style="font: 700 7px Arial; fill: #eee">EP</text></g>`;
  }
  if (key.side) {
    return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="${key.ptt ? 7 : 4}" fill="${key.ptt ? '#4c5b35' : '#3f4c2a'}" stroke="#2c361e"/>
      ${key.ptt ? Array.from({ length: 6 }, (_, i) => `<line x1="${key.x + 3}" y1="${key.y + 14 + i * 10}" x2="${key.x + key.w - 3}" y2="${key.y + 14 + i * 10}" stroke="#36421f" stroke-width="1.5"/>`).join('') : ''}
      <text transform="translate(${key.x - 5} ${key.y + key.h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(key.label)}</text></g>`;
  }
  if (key.pre) {
    const top = key.pre === 'top';
    return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" fill="transparent"/>
      <text x="${key.x + key.w / 2}" y="${key.y + (top ? 17 : 21)}" text-anchor="middle" style="font: 700 15px Arial; fill: #ececec">${esc(key.label)}</text>
      ${top ? `<text x="${key.x + key.w / 2}" y="${key.y + 32}" text-anchor="middle" style="font: 700 9.5px Arial; fill: #ececec">PRE</text>` : ''}</g>`;
  }
  const word = key.label.length > 1;
  const cx = key.x + key.w / 2;
  const tri = key.id === '◄' || key.id === '►';
  return `<g data-key="${esc(key.id)}">
    <rect x="${key.x - 1.5}" y="${key.y - 1}" width="${key.w + 3}" height="${key.h + 3}" rx="12" fill="#0a0a0a"/>
    <rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="11" fill="url(#f1-key)" stroke="#5a5d55" stroke-width=".8"/>
    ${tri ? `<path d="${key.id === '◄' ? `M${cx + 5} ${key.y + 5} L${cx - 6} ${key.y + 12} L${cx + 5} ${key.y + 19} Z` : `M${cx - 5} ${key.y + 5} L${cx + 6} ${key.y + 12} L${cx - 5} ${key.y + 19} Z`}" fill="#ececec"/>`
    : `<text x="${word ? cx : key.x + 8}" y="${key.y + (word ? 16.5 : 16)}" text-anchor="middle" style="font: 700 ${word ? 10 : 13}px Arial; fill: #ececec">${esc(key.label)}</text>
    ${key.letters ? `<text x="${key.x + 22}" y="${key.y + 10}" text-anchor="middle" style="font: 700 6px Arial; fill: #dcdcdc">${esc(key.letters)}</text>` : ''}
    ${key.fn ? `<text x="${key.x + 22}" y="${key.y + 20}" text-anchor="middle" style="font: 700 ${key.fn.length > 1 ? 6 : 8.5}px Arial; fill: #dcdcdc">${esc(key.fn)}</text>` : ''}`}</g>`;
}

const nested = (s) => screenSvg(s).replace('<svg ', `<svg x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" `);

// Grille du haut-parleur : alvéoles lisses (p) ou à fentes (s), relevées sur la photo
const GRILLE = [[5, 0, 'p'], [6, 0, 'p'], [7, 0, 'p'], [3, 1, 's'], [4, 1, 's'], [5, 1, 's'], [6, 1, 's'], [7, 1, 'p'],
  [2, 2, 'p'], [3, 2, 's'], [4, 2, 's'], [5, 2, 's'], [6, 2, 's'], [0, 3, 's'], [2, 3, 'p'], [3, 3, 's'], [4, 3, 's'], [8, 3, 's']];

function figure(s) {
  const grille = GRILLE.map(([c, r, t]) => {
    const x = 52 + c * 22.5;
    const y = 120 + r * 28;
    const alv = `<rect x="${x}" y="${y}" width="20" height="23" rx="4" fill="#4f5f39" stroke="#3b4728" stroke-width="1.4"/>
      <path d="M${x + 1} ${y + 22} h18 v-21" fill="none" stroke="#6e8155" stroke-width="1"/>`;
    if (t === 's') return alv + [5, 11, 17].map((d) => `<rect x="${x + 2}" y="${y + d - 1}" width="16" height="4" rx="2" fill="#151a10"/>`).join('');
    return alv;
  }).join('');
  return `<svg viewBox="0 0 300 840" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="FCS AN/PRC-152">
    ${DEFS_RADIO}
    <!-- Dragonne olive à points jaunes -->
    <path d="M66 34 q-36 10 -30 64 q6 44 -12 86 q-8 18 6 26" fill="none" stroke="#3d4a2a" stroke-width="4"/>
    <path d="M66 34 q-36 10 -30 64 q6 44 -12 86 q-8 18 6 26" fill="none" stroke="#c8c84a" stroke-width="1.6" stroke-dasharray="1.5 5"/>
    <!-- Prise 6 broches : embase métal + capuchon caoutchouc -->
    <rect x="63" y="46" width="62" height="42" rx="3" fill="url(#f1-metal)" stroke="#666"/>
    <line x1="63" y1="60" x2="125" y2="60" stroke="#777"/><line x1="63" y1="74" x2="125" y2="74" stroke="#888"/>
    <rect x="66" y="6" width="56" height="44" rx="12" fill="url(#f1-knob)" stroke="#000"/>
    <ellipse cx="94" cy="10" rx="24" ry="4" fill="#2a2a2a"/>
    <!-- Connecteur d'antenne TNC -->
    <rect x="214" y="30" width="28" height="30" rx="3" fill="url(#f1-metal)" stroke="#777"/>
    ${[36, 42, 48, 54].map((y) => `<line x1="214" y1="${y}" x2="242" y2="${y}" stroke="#8a8a84"/>`).join('')}
    <path d="M206 60 h44 l-3 12 h-38 z" fill="url(#f1-metal)" stroke="#666"/>
    <rect x="200" y="72" width="56" height="16" rx="3" fill="#3f4c2a"/>
    <!-- Corps olive, taille resserrée au clavier -->
    <path d="M44 86 h212 q12 0 12 12 v250 q-10 10 -10 24 v160 q0 12 -12 12 h-192 q-12 0 -12 -12 v-160 q0 -14 -10 -24 v-250 q0 -12 12 -12 z"
      fill="url(#f1-body)" stroke="#33401f" stroke-width="2"/>
    <path d="M48 92 h204" stroke="#76885c" stroke-width="1.5"/>
    <text x="98" y="123" text-anchor="middle" style="font: italic 900 18px Arial, sans-serif; fill: #f4f4ec; letter-spacing: .3px">HARRIS</text>
    <path d="M52 128 l14 -9 l-4 9 l16 -6" fill="none" stroke="#f4f4ec" stroke-width="1.2"/>
    ${grille}
    <text x="124" y="263" text-anchor="middle" style="font: 700 11.5px Arial, sans-serif; fill: #f4f4ec; letter-spacing: .6px">WIDEBAND NETWORKING</text>
    <!-- Écran en creux -->
    <rect x="${LCD.x - 6}" y="${LCD.y - 6}" width="${LCD.w + 12}" height="${LCD.h + 12}" rx="7" fill="#46552f" stroke="#2f3a1c" stroke-width="1.5"/>
    <rect x="${LCD.x - 2}" y="${LCD.y - 2}" width="${LCD.w + 4}" height="${LCD.h + 4}" rx="3" fill="#1d2414"/>
    <g id="lcd-slot">${nested(s)}</g>
    <!-- Clavier caoutchouc noir -->
    <rect x="62" y="372" width="174" height="142" rx="14" fill="#151713" stroke="#000" stroke-width="2"/>
    <rect x="186" y="446" width="39" height="62" rx="12" fill="#0a0a0a"/>
    <rect x="187.5" y="447" width="36" height="59" rx="11" fill="url(#f1-key)" stroke="#5a5d55" stroke-width=".8"/>
    ${KEYS.map(keySvg).join('')}
    <text x="150" y="532" text-anchor="middle" style="font: italic 900 12.5px Arial, sans-serif; fill: #f4f4ec">FALCON III</text>
    <!-- Batterie -->
    <rect x="32" y="542" width="232" height="292" rx="8" fill="url(#f1-batt)" stroke="#33401f" stroke-width="2"/>
    <path d="M36 546 h224" stroke="#73865a" stroke-width="1.5"/>
    <rect x="96" y="548" width="82" height="18" rx="3" fill="#43512c" stroke="#33401f"/><rect x="104" y="552" width="66" height="9" rx="2" fill="#2f3a1e"/>
    <line x1="32" y1="604" x2="264" y2="604" stroke="#4b5a35" stroke-width="1.5"/>
    <g id="rk-hl"></g>
  </svg>`;
}

// ------------------------------------------------------------------ dessin du KDU (viewBox 0 0 400 250, d'après la photo × 0,385)
const soft = (id, x, y) => ({ id, label: '', x, y, w: 23, h: 15, soft: true });
const SX = [129, 157, 186, 215, 243];
export const KDU_KEYS = [
  ...SX.map((x, i) => soft(String(i), x, 41)), ...SX.map((x, i) => soft(String(i + 5), x, 189)),
  { id: 'VOL▲', label: '▲', sub: 'VOL', x: 68, y: 64, w: 44, h: 38, coin: 'hg' },
  { id: 'TOOLS', label: 'TOOLS', x: 98, y: 110, w: 14, h: 36, tools: true },
  { id: 'VOL▼', label: '▼', sub: 'VOL', x: 68, y: 152, w: 44, h: 38, coin: 'bg' },
  { id: 'PRE▲', label: '▲', sub: 'PRE', x: 287, y: 64, w: 44, h: 38, coin: 'hd' },
  { id: 'CLR', label: 'CLR', x: 324, y: 109, w: 16, h: 15, small: true },
  { id: 'ENT', label: 'ENT', x: 324, y: 130, w: 16, h: 15, small: true },
  { id: 'PRE▼', label: '▼', sub: 'PRE', x: 287, y: 152, w: 44, h: 38, coin: 'bd' },
  // Joystick : appui (●) et 4 directions
  // Centré entre PRE ▲ et PRE ▼ (axe des flèches x = 303), CLR / ENT alignés à sa droite
  { id: 'J●', label: '●', x: 293, y: 117, w: 20, h: 20, joy: true },
  { id: 'J▲', label: '▲', x: 297, y: 104, w: 12, h: 10, joyDir: true },
  { id: 'J▼', label: '▼', x: 297, y: 140, w: 12, h: 10, joyDir: true },
  { id: 'J◄', label: '◄', x: 280, y: 121, w: 10, h: 12, joyDir: true },
  { id: 'J►', label: '►', x: 316, y: 121, w: 6, h: 12, joyDir: true },
];
const KDU_LCD = { x: 133, y: 82, w: 134, h: 85 };

const DEFS_KDU = `<defs>
  <linearGradient id="kd-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c8b60"/><stop offset=".5" stop-color="#6c7a52"/><stop offset="1" stop-color="#5c6946"/></linearGradient>
  <linearGradient id="kd-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f7d55"/><stop offset="1" stop-color="#626f4a"/></linearGradient>
  <linearGradient id="kd-frame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2e4dc"/><stop offset="1" stop-color="#a9ad9f"/></linearGradient>
  <linearGradient id="kd-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a3a"/><stop offset="1" stop-color="#121212"/></linearGradient>
  <radialGradient id="kd-joy" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#e4e4e0"/><stop offset="1" stop-color="#b9b9b2"/></radialGradient>
</defs>`;

/** Grande touche d'angle : cadre clair, touche noire biseautée vers l'extérieur, flèche et nom. */
function coinSvg(key) {
  const { x, y, w, h } = key;
  const gauche = key.coin.endsWith('g');
  const haut = key.coin.startsWith('h');
  // Biseau sur l'angle extérieur (comme sur la photo)
  const cut = 14;
  const pts = gauche
    ? (haut ? [[x + cut, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y + cut]] : [[x, y], [x + w, y], [x + w, y + h], [x + cut, y + h], [x, y + h - cut]])
    : (haut ? [[x, y], [x + w - cut, y], [x + w, y + cut], [x + w, y + h], [x, y + h]] : [[x, y], [x + w, y], [x + w, y + h - cut], [x + w - cut, y + h], [x, y + h]]);
  const poly = (d) => pts.map(([px, py]) => `${px + (px < x + w / 2 ? d : -d)},${py + (py < y + h / 2 ? d : -d)}`).join(' ');
  const cx = x + w / 2 + (gauche ? 6 : -6);
  const cy = y + h / 2;
  const tri = key.label === '▲' ? `M${cx - 8} ${cy + 5} L${cx} ${cy - 7} L${cx + 8} ${cy + 5} Z` : `M${cx - 8} ${cy - 5} L${cx} ${cy + 7} L${cx + 8} ${cy - 5} Z`;
  const lx = gauche ? x + 12 : x + w - 12;
  return `<g data-key="${esc(key.id)}">
    <polygon points="${poly(0)}" fill="url(#kd-frame)" stroke="#7e8374" stroke-width="1"/>
    <polygon points="${poly(4)}" fill="url(#kd-key)"/>
    <path d="${tri}" fill="#f2f2f2"/>
    <text x="${lx}" y="${haut ? y + h - 7 : y + 12}" text-anchor="middle" style="font: 700 6.5px Arial; fill: #f2f2f2">${key.sub}</text></g>`;
}

function kduKeySvg(key) {
  if (key.soft) {
    return `<g data-key="${key.id}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="5" fill="url(#kd-frame)" stroke="#7e8374" stroke-width=".8"/>
      <rect x="${key.x + 3.5}" y="${key.y + 3}" width="${key.w - 7}" height="${key.h - 6}" rx="3" fill="url(#kd-key)"/>
      <rect x="${key.x + 7}" y="${key.y + 6.5}" width="${key.w - 14}" height="2.2" rx="1.1" fill="#e8e8e8"/></g>`;
  }
  if (key.coin) return coinSvg(key);
  if (key.tools) {
    return `<g data-key="TOOLS"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="5" fill="url(#kd-frame)" stroke="#7e8374" stroke-width=".8"/>
      <rect x="${key.x + 2.5}" y="${key.y + 3}" width="${key.w - 5}" height="${key.h - 6}" rx="3" fill="url(#kd-key)"/>
      <text transform="translate(${key.x + 9.5} ${key.y + key.h / 2}) rotate(-90)" text-anchor="middle" style="font: 700 6px Arial; fill: #f2f2f2">TOOLS</text></g>`;
  }
  if (key.small) {
    return `<g data-key="${key.id}"><g>
      <rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="3.5" fill="url(#kd-frame)" stroke="#7e8374" stroke-width=".8"/>
      <rect x="${key.x + 2}" y="${key.y + 2}" width="${key.w - 4}" height="${key.h - 4}" rx="2.5" fill="url(#kd-key)"/>
      <text x="${key.x + key.w / 2}" y="${key.y + 9.8}" text-anchor="middle" style="font: 700 5px Arial; fill: #f2f2f2">${key.label}</text></g></g>`;
  }
  if (key.joy) {
    const cx = key.x + key.w / 2;
    const cy = key.y + key.h / 2;
    return `<g data-key="J●"><circle cx="${cx}" cy="${cy}" r="17" fill="url(#kd-frame)" stroke="#7e8374"/>
      <circle cx="${cx}" cy="${cy}" r="13.5" fill="#5f6b49"/>
      <circle cx="${cx}" cy="${cy}" r="11" fill="url(#kd-joy)" stroke="#a6a69e"/>
      <ellipse cx="${cx - 3}" cy="${cy - 4}" rx="4" ry="2.5" fill="#fff" opacity=".8"/></g>`;
  }
  return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" fill="transparent"/></g>`;
}

const kduNested = (s) => kduScreenSvg(s).replace('<svg ', `<svg x="${KDU_LCD.x}" y="${KDU_LCD.y}" width="${KDU_LCD.w}" height="${KDU_LCD.h}" `);

/** Boîtier du KDU (réplique du KDU Harris), partagé avec la TCA : nestedFn dessine l'écran dans KDU_LCD. */
export function dessinKdu(s, nestedFn = kduNested, label = 'KDU FCS PRC-152') {
  const L = KDU_LCD;
  return `<svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="${label}">
    ${DEFS_KDU}
    <!-- Barres de fixation (haut et bas) -->
    <rect x="92" y="18" width="216" height="9" rx="4.5" fill="#56633f" stroke="#414c2f"/>
    <rect x="92" y="223" width="216" height="9" rx="4.5" fill="#56633f" stroke="#414c2f"/>
    <!-- Connecteur du câble KN6 -->
    <rect x="30" y="108" width="18" height="36" rx="4" fill="#161616"/>
    ${[113, 119, 125, 131, 137].map((y) => `<line x1="30" y1="${y}" x2="48" y2="${y}" stroke="#2c2c2c"/>`).join('')}
    <path d="M46 104 L62 98 L62 152 L46 146 Z" fill="#5f6c48" stroke="#414c2f"/>
    <!-- Boîtier caoutchouc olive aux angles coupés -->
    <path d="M96 26 H304 Q314 26 322 32 L352 56 Q360 62 360 72 V178 Q360 188 352 194 L322 218 Q314 224 304 224 H96 Q86 224 78 218 L48 194 Q40 188 40 178 V72 Q40 62 48 56 L78 32 Q86 26 96 26 Z"
      fill="url(#kd-body)" stroke="#475333" stroke-width="2"/>
    <path d="M100 32 H300 L340 60 V190 L300 218 H100 L60 190 V60 Z" fill="none" stroke="#8a9a6c" stroke-width="1" opacity=".6"/>
    <!-- Nervures d'angle -->
    <path d="M62 58 L120 36 M338 58 L280 36 M62 192 L120 214 M338 192 L280 214" stroke="#5b6845" stroke-width="2"/>
    <!-- Plaque centrale (touches programmables + écran) -->
    <rect x="121" y="34" width="158" height="182" rx="10" fill="url(#kd-plate)" stroke="#4d5937" stroke-width="1.5"/>
    <!-- Écran -->
    <rect x="${L.x - 6}" y="${L.y - 6}" width="${L.w + 12}" height="${L.h + 12}" rx="5" fill="url(#kd-frame)" stroke="#7e8374"/>
    <rect x="${L.x - 2}" y="${L.y - 2}" width="${L.w + 4}" height="${L.h + 4}" rx="2" fill="#1e2a12"/>
    <g id="lcd-slot">${nestedFn(s)}</g>
    ${KDU_KEYS.map(kduKeySvg).join('')}
    <g id="rk-hl"></g>
  </svg>`;
}

export const KDU_LCD_ZONE = KDU_LCD;
const kduFigure = (s) => dessinKdu(s);
export const KDU = { id: 'fcs152-kdu', nom: 'KDU', keys: KDU_KEYS, figure: kduFigure, nested: kduNested, ratio: '400 / 250' };

// ------------------------------------------------------------------ état
export const init = () => ({
  off: false, freq: '435.0250', band: 'UHF', mode: 'vfo', trf: 'MID', chan: '000', fm: false, lock: false,
  sel: null, entry: null, page: null, hint: false, rx: false, tx: false,
});
const chanInit = () => ({ ...init(), mode: 'chan', chan: '001', freq: '446.0062' });
const model = { screen: (s) => JSON.parse(JSON.stringify(s)) };

/** Construit les étapes pour l'appareil choisi (radio ou KDU). */
function build(fn, initFn, p = {}, via = 'radio') {
  VIA = via;
  try {
    const sc = scenario(model, initFn());
    fn(sc, p);
    return sc.build();
  } finally {
    VIA = 'radio';
  }
}
const withDefaults = (params, v = {}) => Object.fromEntries(params.map((x) => [x.id, v[x.id] ?? x.default]));
const f4 = (f) => f.label.slice(0, f.label.indexOf('.') + 5); // 4 décimales affichées

// ---------------------------------------------------------------- briques
/** Saisie directe au clavier : 3 chiffres + 4 décimales, puis ENT. */
function tapeFreq(sc, f, prefix = '', apply = (x, v) => { x.freq = v; x.band = f.band; }) {
  const aff = f4(f);
  const d = aff.replace('.', '').split('');
  sc.step(`${prefix}Tapez ${d.slice(0, 3).join(' ')} ${d.slice(3).join(' ')} (${aff}${f.label.length > aff.length ? `, la radio affiche 4 décimales pour ${f.label}` : ''}), puis ENT.`);
  let typed = '';
  d.forEach((c) => {
    typed += c;
    const shown = `${typed.slice(0, 3)}${typed.length > 3 ? `.${typed.slice(3)}` : ''}`;
    sc.key(c, (x) => { x.entry = shown; });
  });
  sc.key('ENT', (x) => { x.entry = null; apply(x, aff); });
}

/** Menu de la voie : ENT, puis ◄ / ► jusqu'à l'élément de la ligne 3, ENT. */
const ITEMS = ['TYPE', 'TRF', 'MOD', 'CHAN', 'KEY'];
function choisir(sc, item, text) {
  const n = ITEMS.indexOf(item);
  sc.step(text ?? `ENT : un repère ◄ apparaît sur la ligne du bas. ${n ? `${n} fois ${N('►')} jusqu'à « ${item} »` : `Repère sur « ${item} »`}.`)
    .key('ENT', (x) => { x.sel = 'TYPE'; });
  if (n) sc.key(K('►'), (x) => { x.sel = item; }, 'court', n);
}

// Pages de réglage de la voie (p. 13-15)
const pageFreq = (v, sel) => [
  [['R:', false], [v.rx, sel === 'rx'], [' ', false], [v.rt, sel === 'rt']],
  [['T:', false], [v.tx, sel === 'tx'], [' ', false], [v.tt, sel === 'tt']],
  [['PUSH ▲ OR ▼ SET ENT', false]],
];
const pagePwr = (v, sel) => [
  [[`PWR:${v.pwr}`, sel === 'pwr'], ['  ', false], [`BW:${v.bw}`, sel === 'bw']],
  [[`CN:${v.cn}`, false], ['   FREQ', false]],
  [['PUSH ▲ OR ▼ SET ENT', false]],
];
const pageListe = (titre, items, cur) => {
  const start = Math.max(0, Math.min(cur - 1, items.length - 2));
  return [[[titre, false]], ...items.slice(start, start + 2).map((t, i) => [[t.padEnd(18), start + i === cur]])];
};

/** Ouvre le réglage détaillé de la voie (TYPE → ENT) et renvoie l'état de la page. */
function ouvrirVoie(sc, intro) {
  choisir(sc, 'TYPE', intro);
  sc.step('ENT : page de réglage, R = réception, T = émission (fréquence puis sous-tonalité).')
    .key('ENT', (x) => { x.sel = null; x.v = { rx: x.freq, rt: 'OFF', tx: x.freq, tt: 'OFF', pwr: 'LOW', bw: 'WIDE', cn: x.band }; x.page = pageFreq(x.v, 'rx'); x.hint = true; });
}

/** Fréquence d'une ligne R ou T de la page (curseur déjà dessus). */
function voieFreq(sc, champ, f, prefix) {
  const aff = f4(f);
  const d = aff.replace('.', '').split('');
  sc.step(`${prefix}Tapez ${d.join(' ')} (${aff}), puis ENT.`);
  d.forEach((c, i) => sc.key(c, i === d.length - 1 ? (x) => { x.v[champ] = aff; x.page = pageFreq(x.v, champ); } : () => {}));
  sc.key('ENT', () => {});
}

/** Sous-tonalité : ENT, 5 (liste rapide), ► jusqu'à la tonalité, ENT. */
function voieTon(sc, champ, tone) {
  const i = TONES.indexOf(tone);
  sc.step(`${N('►')} : champ sous-tonalité. ENT, puis 5 (liste rapide) et ${i ? `${i} fois ${N('►')} jusqu'à « ${tone} »` : '« OFF »'}, puis ENT.`)
    .key(K('►'), (x) => { x.page = pageFreq(x.v, champ); })
    .key('ENT', () => {})
    .key('5', () => {});
  if (i) sc.key(K('►'), (x) => { x.v[champ] = tone; x.page = pageFreq(x.v, champ); }, 'court', i);
  sc.key('ENT', () => {});
}

/** Menu PGM (touche 8) : ► jusqu'à l'entrée, ENT, ◄ / ► jusqu'à la valeur, ENT, 8 pour revenir. */
function pgm(sc, n, values, from, to, apply) {
  const items = [...PGM];
  sc.step(`8 (PGM) : menu de réglages. ${n ? `${n} fois ${N('►')} jusqu'à « ${PGM[n]} »` : `« ${PGM[0]} » est sélectionné`}, puis ENT.`)
    .key('8', (x) => { x.page = pageListe('PGM', items, 0); x.hint = false; });
  if (n) sc.key(K('►'), (x) => { x.page = pageListe('PGM', items, n); }, 'court', n);
  sc.key('ENT', (x) => { items[n] = `${PGM[n]}:${from}`; x.page = pageListe('PGM', items, n); });
  const d = values.indexOf(to) - values.indexOf(from);
  sc.step(`${d ? `${Math.abs(d)} fois ${N(d > 0 ? '►' : '◄')} jusqu'à « ${to} », puis` : `« ${to} » est affiché :`} ENT, puis 8 pour revenir à l'écran principal.`);
  if (d) sc.key(K(d > 0 ? '►' : '◄'), (x) => { items[n] = `${PGM[n]}:${to}`; x.page = pageListe('PGM', items, n); }, 'court', Math.abs(d));
  sc.key('ENT', () => {}).key('8', (x) => { x.page = null; apply?.(x); });
}

const P = {
  freq: (id = 'freq', label = 'Fréquence', def = '435.02500') => ({ id, type: 'freq', label, default: def }),
  ch: (def = 1) => ({ id: 'ch', type: 'channel', label: 'Numéro de canal (1-99)', default: def }),
  tone: (def = '88.5') => ({ id: 'tone', type: 'tone', label: 'CTCSS', default: def }),
  sel: (id, label, options, def) => ({ id, type: 'select', label, options, default: def }),
};
const chOk = (n) => Math.min(99, Math.max(1, Number(n) || 1));
const pad3 = (n) => String(n).padStart(3, '0');
const LES2 = ['radio', 'kdu'];

/** Procédure : `supports` = appareils sur lesquels elle se joue ; steps(v, via). */
const A = (def, fn, initFn = init) => ({
  supports: LES2, ...def,
  steps: (v, via = def.supports?.[0] ?? 'radio') => build(fn, initFn, withDefaults(def.params ?? [], v), via),
});

// ------------------------------------------------------------------ procédures
export const ACTIONS = [
  A({ id: 'allumer', groupe: 'Bases', titre: 'Allumer, volume, squelch', supports: ['radio'] }, (sc) => {
    sc.set((x) => { x.off = true; });
    sc.step('Appui long (~3 s) sur le bouton multifonction du dessus : l\'écran s\'allume.').key('KNOB', (x) => { x.off = false; }, 'long');
    sc.step('Volume : touches VOL + / VOL − sur le côté gauche (au-dessus du PTT).').key('VOL+', () => {});
    sc.step('Touche SQL (sous le PTT), appui court : ouvre le squelch pour entendre un signal faible.').key('SQL', (x) => { x.rx = true; });
  }),
  A({ id: 'kdu', groupe: 'Bases', titre: 'Brancher le KDU (panneau déporté)', supports: ['kdu'],
    note: 'Option vendue à part, reliée par le câble KN6 au connecteur de données de la radio.' }, (sc) => {
    sc.step('Alignez le câble KN6 sur le connecteur de données (côté droit de la radio), ergot de verrouillage vers le bas, et vissez dans le sens horaire.');
    sc.step('Connexion réussie : la radio affiche « LDU CONTROL » et se pilote depuis le KDU. Sinon, vérifiez l\'alignement et le serrage.');
    sc.step('Sur le KDU, les chiffres 0-9 sont les touches au-dessus et au-dessous de l\'écran ; le joystick remplace ◄ ► (et l\'appui = validation).')
      .key('J●', () => {});
  }),
  A({ id: 'vfochan', groupe: 'Bases', titre: 'Mode fréquence ↔ mode canal' }, (sc) => {
    sc.step(`${N('◄')} : passage en mode canal (« CHAN » à la place de UHF / VHF).`).key(K('◄'), (x) => { x.mode = 'chan'; x.chan = '001'; });
    sc.step(`${N('◄')} à nouveau : retour au mode fréquence.`).key(K('◄'), (x) => { x.mode = 'vfo'; x.chan = '000'; });
  }),
  A({ id: 'bande', groupe: 'Bases', titre: 'Changer de bande VHF ↔ UHF' }, (sc) => {
    sc.step(`${N('►')} : passage en VHF (136-174 MHz). Le n° de canal affiché 000 = mode fréquence VHF, 100 = UHF.`)
      .key(K('►'), (x) => { x.band = 'VHF'; x.freq = '145.0000'; });
    sc.step(`${N('►')} à nouveau : retour en UHF (400-480 MHz).`).key(K('►'), (x) => { x.band = 'UHF'; x.freq = '435.0250'; });
  }),
  A({ id: 'canal', groupe: 'Bases', titre: 'Changer de canal', params: [P.ch(5)] }, (sc, p) => {
    const n = chOk(p.ch);
    sc.step(`En mode canal, ${N('PRE+')} / ${N('PRE-')}${VIA === 'radio' ? ' (ou le bouton multifonction)' : ''} fait défiler les canaux : ${n - 1 ? `${n - 1} appui(s) jusqu'au canal ${pad3(n)}` : 'canal 001 affiché'}.`);
    if (n > 1) sc.key(K('PRE+'), (x) => { x.chan = pad3(n); }, 'court', n - 1);
  }, chanInit),
  A({ id: 'verrou', groupe: 'Bases', titre: 'Verrouiller / déverrouiller le clavier' }, (sc) => {
    choisir(sc, 'KEY');
    sc.step('ENT : « KEY » passe en inverse vidéo, clavier verrouillé.').key('ENT', (x) => { x.lock = true; x.sel = null; });
    sc.step(`Déverrouiller : appui long sur ${N('VOL+')} (ou ${N('VOL-')}).`).key(K('VOL+'), (x) => { x.lock = false; }, 'long');
  }),
  A({ id: 'fm', groupe: 'Bases', titre: 'Radio FM' }, (sc) => {
    sc.step('3 (GHI) : réglage de la radio FM. ENT pour l\'allumer (« WFM » s\'affiche).')
      .key('3', (x) => { x.page = [[['FM RADIO', false]], [['OFF', true], ['  88.0MHz', false]], [['SEEK ◄ ►  CLR', false]]]; x.hint = false; })
      .key('ENT', (x) => { x.page = [[['FM RADIO', false]], [['ON ', true], ['  88.0MHz', false]], [['SEEK ◄ ►  CLR', false]]]; x.fm = true; });
    sc.step(`${N('◄')} / ${N('►')} : recherche de la station précédente / suivante. CLR : retour à l'écran principal.`)
      .key(K('►'), (x) => { x.page = [[['FM RADIO', false]], [['ON ', true], [' 101.4MHz', false]], [['SEEK ◄ ►  CLR', false]]]; })
      .key('CLR', (x) => { x.page = null; });
  }),
  A({ id: 'dual', groupe: 'Bases', titre: 'Double veille (2 canaux)', note: 'En mode canal, canaux déjà enregistrés.' }, (sc) => {
    sc.step('0 : affichage en grands caractères du canal.').key('0', (x) => { x.page = [[['98-CH-98', false]], [['THE NICKNAME', false]], [['', false]]]; });
    sc.step('0 à nouveau : double veille, deux canaux A et B écoutés.')
      .key('0', (x) => { x.page = [[['A:03-LOW 141 ✔', false]], [['B:03-LOW 145', false]], [['DUAL STANDBYMODE', false]]]; });
    sc.step(`${N('►')} : choisir la ligne B, puis ${N('PRE+')} pour changer son canal. 0 pour revenir à l'écran principal.`)
      .key(K('►'), (x) => { x.page = [[['A:03-LOW 141', false]], [['B:03-LOW 145 ✔', false]], [['DUAL STANDBYMODE', false]]]; })
      .key(K('PRE+'), () => {})
      .key('0', (x) => { x.page = null; });
  }, chanInit),

  // ---------------------------------------------------------------- Fréquences et canaux
  A({ id: 'frequence', groupe: 'Fréquences et canaux', titre: 'Saisir une fréquence (rapide)', params: [P.freq()],
    note: 'Méthode rapide : émission = réception. Pour des fréquences différentes, voir « Fréquences R / T et CTCSS ». Pas de 6,25 kHz : à vérifier sur votre radio (4 décimales affichées).' },
  (sc, p) => { tapeFreq(sc, analyse(p.freq), 'Sur l\'écran principal, '); }),
  A({ id: 'ctcss', groupe: 'Fréquences et canaux', titre: '★ Fréquences R / T et CTCSS',
    params: [P.freq('rx', 'Fréquence de réception (R)', '435.02500'), P.freq('tx', 'Fréquence d\'émission (T)', '438.00000'), P.tone('67.0')] },
  (sc, p) => {
    ouvrirVoie(sc);
    voieFreq(sc, 'rx', analyse(p.rx), 'R : ');
    voieTon(sc, 'rt', p.tone);
    sc.step(`${N('►')} : ligne T (émission).`).key(K('►'), (x) => { x.page = pageFreq(x.v, 'tx'); });
    voieFreq(sc, 'tx', analyse(p.tx), 'T : ');
    voieTon(sc, 'tt', p.tone);
    sc.step('CLR : retour à l\'écran principal.').key('CLR', (x) => { x.freq = x.v.rx; x.page = null; });
  }),
  A({ id: 'puissance', groupe: 'Fréquences et canaux', titre: 'Puissance (LOW / HIGH) et bande (WIDE / NARR)',
    params: [P.sel('pwr', 'Puissance', ['LOW', 'HIGH'], 'HIGH'), P.sel('bw', 'Bande', ['WIDE', 'NARR'], 'NARR')],
    note: 'NARR = 12,5 kHz (PMR446 et la plupart des réseaux airsoft), WIDE = 25 kHz. LOW ≈ 0,7 W, HIGH ≈ 4,5 W.' },
  (sc, p) => {
    ouvrirVoie(sc);
    sc.step(`${N('►')} (×4) jusqu'à la page suivante : « PWR » est sélectionné. ENT pour le modifier.`)
      .key(K('►'), (x) => { x.page = pagePwr(x.v, 'pwr'); }, 'court', 4)
      .key('ENT', () => {});
    if (p.pwr !== 'LOW') sc.step(`${N('►')} : « HIGH », puis ENT.`).key(K('►'), (x) => { x.v.pwr = 'HIGH'; x.page = pagePwr(x.v, 'pwr'); });
    else sc.step('« LOW » est affiché : ENT.');
    sc.key('ENT', (x) => { x.trf = x.v.pwr === 'HIGH' ? 'HIGH' : 'MID'; });
    sc.step(`${N('►')} : « BW », ENT, ${p.bw === 'NARR' ? `${N('►')} jusqu'à « NARR », ` : ''}ENT.`)
      .key(K('►'), (x) => { x.page = pagePwr(x.v, 'bw'); })
      .key('ENT', () => {});
    if (p.bw === 'NARR') sc.key(K('►'), (x) => { x.v.bw = 'NARR'; x.page = pagePwr(x.v, 'bw'); });
    sc.key('ENT', () => {});
    sc.step('CLR : retour à l\'écran principal.').key('CLR', (x) => { x.page = null; });
  }),
  A({ id: 'memoire', groupe: 'Fréquences et canaux', titre: 'Enregistrer un canal (et son nom)',
    params: [P.ch(1), P.freq(), { id: 'name', type: 'text', label: 'Nom (facultatif, 7 car.)', default: '', max: 7 }],
    note: '99 canaux. Le nom se tape avec les lettres des touches (appuis successifs), 7 caractères maximum.' },
  (sc, p) => {
    const n = chOk(p.ch);
    const f = analyse(p.freq);
    sc.step(`${N('◄')} : mode canal.`).key(K('◄'), (x) => { x.mode = 'chan'; x.chan = '001'; });
    choisir(sc, 'CHAN');
    sc.step(`ENT, puis ${n - 1 ? `${n - 1} fois ${N('►')} jusqu'au canal ${pad3(n)}, ` : ''}ENT : réglage de ce canal.`).key('ENT', () => {});
    if (n > 1) sc.key(K('►'), (x) => { x.chan = pad3(n); }, 'court', n - 1);
    sc.key('ENT', (x) => { x.sel = null; x.v = { rx: x.freq, rt: 'OFF', tx: x.freq, tt: 'OFF' }; x.page = pageFreq(x.v, 'rx'); x.hint = true; });
    voieFreq(sc, 'rx', f, 'R : ');
    sc.step(`${N('►')} ${N('►')} : ligne T, même fréquence.`).key(K('►'), (x) => { x.page = pageFreq(x.v, 'tx'); }, 'court', 2);
    voieFreq(sc, 'tx', f, 'T : ');
    if (p.name) {
      const nm = String(p.name).toUpperCase().slice(0, 7);
      sc.step(`Nom : sur la page suivante, sélectionnez « CH-${String(n).padStart(2, '0')} », ENT, tapez « ${nm} » avec les lettres des touches (ex. 1 = A B C), puis ENT.`)
        .key(K('►'), (x) => { x.page = [[[`CN:${x.band}`, false], ['  ', false], [`CH-${String(n).padStart(2, '0')}`, true]], [['', false]], [['PUSH ▲ OR ▼ SET ENT', false]]]; }, 'court', 3)
        .key('ENT', (x) => { x.page[0][2] = [nm.padEnd(7, '_'), true]; })
        .key('ENT', () => {});
    }
    sc.step(`CLR : canal ${pad3(n)} enregistré.`).key('CLR', (x) => { x.page = null; x.chan = pad3(n); x.freq = f4(f); });
  }),

  // ---------------------------------------------------------------- Réglages (menu PGM, touche 8)
  A({ id: 'sql', groupe: 'Réglages', titre: 'Squelch (2.SQL)', params: [P.sel('lvl', 'Niveau', SQL, 'LEVEL2')],
    note: 'LEVEL0 = squelch ouvert, LEVEL8 = le plus fermé. Conseillé : LEVEL1 à LEVEL3.' },
  (sc, p) => { pgm(sc, 1, SQL, 'LEVEL1', p.lvl); }),
  A({ id: 'pas', groupe: 'Réglages', titre: 'Pas de fréquence (3.SETP)', params: [P.sel('step', 'Pas', STEPS, '12.5K')],
    note: 'Pas pour PRE + / − et le bouton : 5, 10 ou 12,5 kHz.' },
  (sc, p) => { pgm(sc, 2, STEPS, '5K', p.step); }),
  A({ id: 'tot', groupe: 'Réglages', titre: 'Limite d\'émission (4.TOT)', params: [P.sel('tot', 'Durée', TOT, '1MINUTE')] },
    (sc, p) => { pgm(sc, 3, TOT, 'NO TOT', p.tot); }),
  A({ id: 'lamp', groupe: 'Réglages', titre: 'Rétroéclairage (5.LAMPTIME)', note: 'Deux modes : extinction automatique ou toujours allumé (noms des valeurs supposés).' },
    (sc) => { pgm(sc, 4, ['AUTO', 'ALWAYS'], 'AUTO', 'ALWAYS'); }),
  A({ id: 'pttTone', groupe: 'Réglages', titre: 'Bips de début / fin d\'émission (7.PTT TONE)', note: 'Mode discret : coupez les deux bips.' },
    (sc) => { pgm(sc, 6, ['ON', 'OFF'], 'ON', 'OFF'); }),
  A({ id: 'audio', groupe: 'Réglages', titre: 'Casque / micro : gain audio (1.AUDIO_SET)',
    note: 'Choisissez la prise utilisée (INT = haut-parleur et micro internes, TOP = prise 6 broches du dessus, SIDE = prise latérale), puis le gain LOW / MID / HIGH. Raccourci : TRF sur l\'écran principal.' },
  (sc) => { pgm(sc, 0, ['INT', 'TOP', 'SIDE'], 'INT', 'TOP'); }),
  A({ id: 'lumiere', groupe: 'Réglages', titre: 'Luminosité et contraste (touche 2)' }, (sc) => {
    sc.step(`2 (LT) : réglage de la luminosité. ${N('◄')} baisse, ${N('►')} augmente.`)
      .key('2', (x) => { x.page = [[['LIGHT MODE', false]], [['LIGHT ▮▮▮▯▯', true]], [['CONTRAST ▮▮▮▯▯', false]]]; x.hint = false; })
      .key(K('►'), (x) => { x.page[1] = [['LIGHT ▮▮▮▮▯', true]]; });
    sc.step(`ENT : contraste, ${N('◄')} / ${N('►')} ; ENT pour valider, CLR pour revenir.`)
      .key('ENT', (x) => { x.page[1] = [['LIGHT ▮▮▮▮▯', false]]; x.page[2] = [['CONTRAST ▮▮▮▯▯', true]]; })
      .key('ENT', () => {}).key('CLR', (x) => { x.page = null; });
  }),
  A({ id: 'zeroize', groupe: 'Réglages', titre: 'Retour aux réglages d\'usine (ZEROIZE)', note: '⚠ Efface tous les canaux et réglages.' }, (sc) => {
    sc.step(`5 (ZERO) : « ZEROIZE RADIO ». ${N('►')} jusqu'à « YES », puis ENT.`)
      .key('5', (x) => { x.page = [[['ZEROIZE RADIO', false]], [['NO ', true], [' YES', false]], [['', false]]]; x.hint = false; })
      .key(K('►'), (x) => { x.page[1] = [['NO  ', false], ['YES', true]]; })
      .key('ENT', (x) => { x.off = true; x.page = null; });
    sc.step('La radio s\'éteint : rallumez-la par un appui long sur le bouton multifonction.');
  }),
  A({ id: 'rotation', groupe: 'Réglages', titre: 'Retourner l\'affichage du KDU', supports: ['kdu'],
    note: 'Pratique quand le KDU est porté à l\'envers sur la poitrine. Les chiffres suivent l\'affichage.' }, (sc) => {
    sc.step('TOOLS (petite touche à gauche de l\'écran) : l\'affichage pivote de 180° (menu LCD INVERTED).').key('TOOLS', () => {});
  }),
];

export const FCS152 = {
  id: 'fcs152',
  marque: 'FCS',
  nom: 'AN/PRC-152(A)',
  description: 'Réplique PRC-152 « Falcon III » bibande VHF / UHF, 99 canaux, double veille ; pilotable depuis le panneau déporté KDU (option).',
  keys: KEYS,
  actions: ACTIONS,
  figure,
  nested,
  ratio: '300 / 840',
  kdu: KDU,
  avertissement: 'D\'après le guide FCS (2021, en chinois). À vérifier sur votre radio : position initiale du curseur des menus, '
    + 'noms des valeurs LAMPTIME, saisie au pas de 6,25 kHz (4 décimales affichées). '
    + 'Ce n\'est pas un talkie-walkie PMR446 en libre usage : renseignez-vous avant d\'émettre (ANFR).',
};
