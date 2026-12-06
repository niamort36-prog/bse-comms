// Écran LCD d'une radio, dessiné en SVG (pur JS, sans DOM).
// UV-5R : afficheur matriciel 2 lignes × 7 caractères (points 5×7), petits
// chiffres 7 segments à droite (décimales « 25 / 75 » et n° de canal / menu),
// rangée d'icônes en haut (barres de signal, +, -, R, CT, DCS, N, L, S, VOX, verrou, batterie).

// Police matricielle 5×7 (style HD44780) : 7 lignes de 5 bits par caractère.
const FONT = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  A: ['01110', '10001', '10001', '10001', '11111', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '10001', '11001', '10101', '10011', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '10001', '01010', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '/': ['00000', '00001', '00010', '00100', '01000', '10000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

// 7 segments des petits chiffres : a b c d e f g
const SEG7 = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd',
  '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': '',
};

const DOT = 3.2; // taille d'un point
const PITCH = 4; // pas entre deux points
const CHAR_W = 5 * PITCH + 4; // largeur d'un caractère (+ espace)

/** Couleurs de l'écran selon le rétroéclairage. */
const THEMES = {
  bleu: { bg: '#4f8fd6', on: '#0a1630', off: 'rgba(10,22,48,.10)' },
  orange: { bg: '#f47a36', on: '#1c0700', off: 'rgba(40,10,0,.09)' },
  violet: { bg: '#a77ad8', on: '#1d0b33', off: 'rgba(29,11,51,.10)' },
  gris: { bg: '#bcc4b6', on: '#1d2219', off: 'rgba(29,34,25,.07)' }, // UV-82 rétroéclairage éteint
  eteint: { bg: '#8f9a86', on: '#1b2016', off: 'rgba(27,32,22,.08)' },
};

/** Une ligne de 7 caractères matriciels (les points éteints restent visibles, comme sur un vrai LCD). */
function dotLine(text, x0, y0, t, blink) {
  const chars = String(text ?? '').toUpperCase().padEnd(7).slice(0, 7);
  let on = '';
  let off = '';
  [...chars].forEach((ch, i) => {
    const glyph = FONT[ch] ?? FONT[' '];
    glyph.forEach((row, r) => {
      [...row].forEach((bit, c) => {
        const x = (x0 + i * CHAR_W + c * PITCH).toFixed(1);
        const y = (y0 + r * PITCH * 1.25).toFixed(1);
        const rect = `<rect x="${x}" y="${y}" width="${DOT}" height="${DOT * 1.2}" rx=".5"/>`;
        if (bit === '1') on += rect;
        else off += rect;
      });
    });
  });
  return `<g fill="${t.off}">${off}</g><g fill="${t.on}" class="${blink ? 'lcd-blink' : ''}">${on}</g>`;
}

/** Petits chiffres 7 segments (hauteur ~14). */
function seg7(text, x0, y0, t, h = 14) {
  const w = h * 0.5;
  const s = 1.8;
  let out = '';
  [...String(text ?? '')].forEach((d, i) => {
    const x = x0 + i * (w + 4);
    const segs = SEG7[d] ?? '';
    const P = {
      a: [x + s, y0, w - 2 * s, s], d: [x + s, y0 + h - s, w - 2 * s, s], g: [x + s, y0 + h / 2 - s / 2, w - 2 * s, s],
      f: [x, y0 + s, s, h / 2 - s], b: [x + w - s, y0 + s, s, h / 2 - s],
      e: [x, y0 + h / 2 + s / 2, s, h / 2 - s * 1.5], c: [x + w - s, y0 + h / 2 + s / 2, s, h / 2 - s * 1.5],
    };
    for (const [k, [px, py, pw, ph]] of Object.entries(P)) {
      out += `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" fill="${segs.includes(k) ? t.on : t.off}"/>`;
    }
  });
  return out;
}

/** Petite icône texte de la rangée du haut (allumée ou en filigrane). */
function icon(label, x, on, t) {
  return `<text x="${x}" y="13" font-family="Arial Narrow, Arial, sans-serif" font-size="11" font-weight="700"
    fill="${on ? t.on : t.off}">${label}</text>`;
}

/**
 * Dessine l'écran.
 * @param {object} screen {
 *   lines: [{ text, small, ch, arrow, blink }, { … }],  // ligne A (haut) et B (bas)
 *   icons: ['CT','DCS','N','L','S','VOX','R','+','-','LOCK'], bars: 0-5, battery: 0-3, light: 'bleu'
 * }
 */
export function lcdSvg(screen) {
  const t = THEMES[screen.light ?? 'orange'];
  const icons = new Set(screen.icons ?? []);
  const W = 250;
  const H = 104;
  let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="lcd">
    <rect width="${W}" height="${H}" rx="6" fill="${t.bg}"/>`;

  // Rangée d'icônes : signal à gauche, batterie à droite
  const bars = screen.bars ?? 0;
  for (let i = 0; i < 5; i++) {
    const h = 3 + i * 2.2;
    svg += `<rect x="${8 + i * 5}" y="${15 - h}" width="3.4" height="${h}" fill="${i < bars ? t.on : t.off}"/>`;
  }
  svg += `<path d="M5 3 l4 5 l4 -5 z M9 8 v8" stroke="${bars ? t.on : t.off}" fill="none" stroke-width="1.4"/>`;
  const iconRow = [['+', 40], ['-', 50], ['R', 60], ['CT', 74], ['DCS', 92], ['N', 120], ['L', 132], ['S', 144], ['VOX', 156]];
  iconRow.forEach(([l, x]) => { svg += icon(l, x, icons.has(l), t); });
  // Verrou clavier
  const lk = icons.has('LOCK') ? t.on : t.off;
  svg += `<g stroke="${lk}" fill="none" stroke-width="1.5"><rect x="190" y="7" width="9" height="7" fill="${lk}"/><path d="M191.8 7 v-2.5 a2.7 2.7 0 0 1 5.4 0 V7"/></g>`;
  // Batterie (3 segments)
  const bat = screen.battery ?? 3;
  svg += `<rect x="214" y="4" width="26" height="11" rx="1.5" fill="none" stroke="${t.on}" stroke-width="1.3"/>
    <rect x="240" y="7" width="2.5" height="5" fill="${t.on}"/>`;
  for (let i = 0; i < 3; i++) svg += `<rect x="${216.5 + i * 7.8}" y="6.5" width="6.4" height="6" fill="${i < bat ? t.on : t.off}"/>`;

  // Deux lignes matricielles
  (screen.lines ?? []).slice(0, 2).forEach((line, i) => {
    if (!line) return;
    const y = 22 + i * 41;
    // Petit triangle ▲ à gauche de la ligne active (comme sur l'appareil)
    svg += `<path d="M5 ${y + 30} l5 -9 l5 9 z" fill="${line.arrow ? t.on : t.off}"/>`;
    svg += dotLine(line.text, 20, y, t, line.blink);
    // Petits chiffres : décimales (25 / 75) juste après, n° de canal / menu à droite
    svg += seg7((line.small ?? '').padStart(2), 192, y + 20, t, 13);
    svg += seg7((line.ch ?? '').padStart(3), 215, y + 1, t, 13);
  });
  return `${svg}</svg>`;
}
