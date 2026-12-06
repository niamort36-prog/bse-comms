// FCS AN/PRC-117G : réplique « manpack » bibande VHF 136-174 / UHF 400-480 MHz, 99 canaux.
// Source : « FCS PRC-117G Quick Reference Operating Guide », août 2025, rév. A (partie anglaise, p. 39-62) :
// bouton multifonction (clic = OK, double-clic = retour, rotation = réglage, appui long 3 s = marche / arrêt),
// VOL + / −, PRE + / − (canaux), ENT (champs de l'écran / validation), CLR (retour), ◄ / ► (choix),
// raccourcis 0 (affichage), 2 (écran), 3 (FM), 5 (remise à zéro), 7 (OPT : verrouillage), 8 (menu PGM).
import { scenario } from '../builder.js';
import { analyse, CTCSS } from '../freq.js';

// ------------------------------------------------------------------ écran LCD 4 lignes (240 × 100), d'après p. 39 du manuel
const W = 240;
const H = 100;
const INK = '#1d2408';
const BG = '#d3e15a';
const MONO = "'Consolas', 'Courier New', monospace";
const xesc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** Texte, en négatif si `inv` (champ sélectionné). */
const T = (x, y, t, size = 15, inv = false, anchor = 'start') => {
  const w = String(t).length * size * 0.6;
  const x0 = anchor === 'end' ? x - w : x;
  return `${inv ? `<rect x="${x0 - 1}" y="${y - size * 0.85}" width="${w + 2}" height="${size}" fill="${INK}"/>` : ''}`
    + `<text x="${x}" y="${y}" font-family="${MONO}" font-size="${size}" font-weight="700" fill="${inv ? BG : INK}" text-anchor="${anchor}">${xesc(t)}</text>`;
};

export function screenSvg(s) {
  let b = '';
  if (!s.off) {
    const vol = '▪'.repeat(s.vol) + '-'.repeat(8 - s.vol);
    b += T(3, 12, 'R BAT', 9) + `<rect x="33" y="4" width="30" height="8" fill="none" stroke="${INK}"/><rect x="35" y="6" width="24" height="4" fill="${INK}"/>`;
    b += T(68, 12, `VULOS MOI ${vol}PT`, 9);
    if (s.view === 'set') {
      const st = s.set;
      const f = st.page === 0
        ? [[`R:${st.rx}`, 3, 36], [st.rxt, 150, 36], [`T:${st.tx}`, 3, 58], [st.txt, 150, 58]]
        : [[`PWR:${st.pwr}`, 3, 36], [`BW:${st.bw}`, 130, 36], [`CN:${st.name}`, 3, 58], [`CH-${String(st.ch).padStart(2, '0')}`, 150, 58]];
      f.forEach(([t, x, y], i) => { b += T(x, y, t, 15, i === st.cur % 4); });
      b += T(120, 92, 'PUSH ▲▼ OR ◄► SET ENT', 9, false, 'middle');
    } else if (s.view === 'menu') {
      const m = s.menu;
      if (m.title) b += T(3, 30, m.title, 12);
      const it = m.done ?? (m.val != null ? `${m.items[m.i]}:${m.val}` : m.items[m.i]);
      b += T(3, 56, it, 15, true);
      if (m.items[m.i + 1] && !m.done) b += T(3, 78, m.items[m.i + 1], 15);
    } else if (s.disp === 'big') {
      b += T(120, 54, `${String(s.ch).padStart(2, '0')}-CH-${String(s.ch).padStart(2, '0')}`, 28, false, 'middle');
      b += T(3, 90, 'THE NICKNAME OF YOUR CHANNEL', 9);
    } else if (s.disp === 'dual') {
      b += T(3, 36, `VHF:${s.freq.startsWith('1') ? s.freq : '145.50000'} ✓`, 15);
      b += T(3, 58, `UHF:${s.freq.startsWith('4') ? s.freq : '435.50000'}`, 15);
      b += T(3, 90, 'DUAL STANDBY MODE', 9);
    } else {
      b += T(3, 36, s.typed ?? s.freq, 18) + T(150, 36, 'CHAN', 15);
      b += `<rect x="200" y="24" width="34" height="11" fill="none" stroke="${INK}"/><rect x="202" y="26" width="18" height="7" fill="${INK}"/>`;
      const l3 = [['LOS', 3], [s.gain, 50], [s.fm ? 'WFM' : 'FM', 104], [String(s.ch).padStart(3, '0'), 150]];
      l3.forEach(([t, x], i) => { b += T(x, 60, t, 16, s.field === i); });
      b += `<rect x="0" y="72" width="${W}" height="1" fill="${INK}" opacity=".4"/>`;
      [['TYPE', 3], ['TRF', 50], ['MOD', 104], ['CHAN', 150]].forEach(([t, x]) => { b += T(x, 90, t, 11); });
      b += T(204, 90, 'KEY', 11, s.lock || s.field === 4);
    }
  }
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" rx="3" fill="${s.off ? '#5d6338' : BG}"/>${b}</svg>`;
}

// ------------------------------------------------------------------ dessin (viewBox 0 0 600 340)
const CX = [240, 278, 316, 354, 392];
const RY = [168, 200, 232, 264];
const kk = (id, label, letters, fn, c, r) => ({ id, label, letters, fn, x: CX[c], y: RY[r], w: 34, h: 28 });
export const KEYS = [
  { id: 'VOL+', label: '+', x: CX[0], y: RY[0], w: 34, h: 30, tall: 'top', name: 'VOL' },
  { id: 'VOL-', label: '−', x: CX[0], y: RY[0] + 30, w: 34, h: 30, tall: 'bot' },
  kk('1', '1', 'ABC', 'CALL', 1, 0), kk('2', '2', 'DEF', 'LT', 2, 0), kk('3', '3', 'GHI', 'MODE', 3, 0),
  { id: 'PRE+', label: '+', x: CX[4], y: RY[0], w: 34, h: 30, tall: 'top', name: 'PRE' },
  { id: 'PRE-', label: '−', x: CX[4], y: RY[0] + 30, w: 34, h: 30, tall: 'bot' },
  kk('4', '4', 'JKL', '', 1, 1), kk('5', '5', 'MNO', 'ZERO', 2, 1), kk('6', '6', 'PQR', '▲', 3, 1),
  kk('CLR', 'CLR', '', '', 0, 2), kk('7', '7', 'STU', 'OPT', 1, 2), kk('8', '8', 'VWX', 'PGM', 2, 2), kk('9', '9', 'YZ?', '▼', 3, 2),
  kk('ENT', 'ENT', '', '', 4, 2),
  kk('0', '0', '', '⟲', 1, 3), kk('◄', '◄', '', '', 2, 3), kk('►', '►', '', '', 3, 3),
  { id: 'KNOB', label: 'BOUTON', x: 448, y: 96, w: 44, h: 44, sel: true },
];
const LCD = { x: 246, y: 80, w: 168, h: 70 };
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const KEYFILL = 'url(#p117-key)';
const DEFS = `<defs>
  <linearGradient id="p117-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a684e"/><stop offset=".1" stop-color="#4e5b44"/>
    <stop offset=".9" stop-color="#46523c"/><stop offset="1" stop-color="#353f2d"/></linearGradient>
  <linearGradient id="p117-face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#46513b"/><stop offset="1" stop-color="#394331"/></linearGradient>
  <linearGradient id="p117-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#60665a"/><stop offset=".5" stop-color="#4a4f46"/><stop offset="1" stop-color="#363a33"/></linearGradient>
  <radialGradient id="p117-knob" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#4a4a4a"/><stop offset="1" stop-color="#0c0c0c"/></radialGradient>
  <linearGradient id="p117-handle" x1="0" x2="1"><stop offset="0" stop-color="#0c0c0c"/><stop offset=".5" stop-color="#2e2e2e"/><stop offset="1" stop-color="#0c0c0c"/></linearGradient>
  <linearGradient id="p117-metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8d8d0"/><stop offset="1" stop-color="#85867e"/></linearGradient>
</defs>`;

function keySvg(key) {
  if (key.sel) {
    const cx = key.x + key.w / 2;
    const cy = key.y + key.h / 2;
    return `<g data-key="KNOB"><circle cx="${cx}" cy="${cy}" r="22" fill="url(#p117-knob)" stroke="#000" stroke-width="2"/>
      ${Array.from({ length: 12 }, (_, i) => `<line x1="${cx + 19 * Math.cos(i * Math.PI / 6)}" y1="${cy + 19 * Math.sin(i * Math.PI / 6)}" x2="${cx + 22 * Math.cos(i * Math.PI / 6)}" y2="${cy + 22 * Math.sin(i * Math.PI / 6)}" stroke="#000" stroke-width="2"/>`).join('')}
      <circle cx="${cx}" cy="${cy}" r="15" fill="#2a2a2a"/><rect x="${cx - 3}" y="${cy - 17}" width="6" height="20" rx="2" fill="#0c0c0c"/></g>`;
  }
  if (key.tall) {
    const top = key.tall === 'top';
    return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" fill="transparent"/>
      <text x="${key.x + key.w / 2}" y="${key.y + (top ? 14 : 24)}" text-anchor="middle" class="rk-p" style="fill:#eee;font-size:13px">${esc(key.label)}</text>
      ${top ? `<text x="${key.x + key.w / 2}" y="${key.y + 32}" text-anchor="middle" class="rk-fn" style="fill:#eee;font-size:9px">${key.name}</text>` : ''}</g>`;
  }
  const word = key.label.length > 1;
  return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="7" fill="${KEYFILL}" stroke="#1d1f1b" stroke-width="1.5"/>
    <rect x="${key.x + 4}" y="${key.y + 2}" width="${key.w - 8}" height="${key.h / 2 - 3}" rx="4" fill="#fff" opacity=".08"/>
    <text x="${word ? key.x + key.w / 2 : key.x + 9}" y="${key.y + (word ? 18 : 17)}" text-anchor="middle" class="rk-fn" style="fill:#f2f2ee;font-size:${word ? 9 : 12}px">${esc(key.label)}</text>
    ${key.letters ? `<text x="${key.x + 23}" y="${key.y + 11}" text-anchor="middle" class="rk-fn" style="fill:#e6e6e0;font-size:6px">${esc(key.letters)}</text>` : ''}
    ${key.fn ? `<text x="${key.x + 21}" y="${key.y + 23}" text-anchor="middle" class="rk-fn" style="fill:#e6e6e0;font-size:6px">${esc(key.fn)}</text>` : ''}</g>`;
}

function nested(screen) {
  return screenSvg(screen).replace('<svg ', `<svg x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" `);
}

/** Connecteur rond (vue de face). */
const conn = (cx, cy, r, inner = '#b9b9b0') =>
  `<circle cx="${cx}" cy="${cy}" r="${r + 6}" fill="#343b2d" stroke="#232820"/><circle cx="${cx}" cy="${cy}" r="${r + 3}" fill="none" stroke="#59654c" stroke-width="1.5"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${inner === '#b9b9b0' ? 'url(#p117-metal)' : inner}" stroke="#555"/>`;
const label = (x, y, t, size = 10, anchor = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" class="rk-sub" style="fill:#f0f0ea;font-size:${size}px;font-weight:700">${t}</text>`;

function figure(screen) {
  const hd = (x, dir) => `M${x} 70 q${-dir * 40} 0 ${-dir * 40} 40 l0 150 q0 40 ${dir * 40} 40`;
  const handle = (x, dir) => `<path d="${hd(x, dir)}" fill="none" stroke="#000" stroke-width="16" stroke-linecap="round"/>`
    + `<path d="${hd(x, dir)}" fill="none" stroke="#262626" stroke-width="12" stroke-linecap="round"/>`
    + `<path d="${hd(x, dir)}" fill="none" stroke="#4a4a4a" stroke-width="3" stroke-linecap="round" transform="translate(${-dir * 2} -2)"/>`;
  const j1pins = [[0, -8], [7, -3], [5, 6], [-5, 6], [-7, -3], [0, 0]].map(([dx, dy]) => `<circle cx="${478 + dx}" cy="${212 + dy}" r="2.6" fill="#ddd"/>`).join('');
  return `<svg viewBox="0 0 600 340" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="FCS AN/PRC-117G">
    ${DEFS}
    <!-- Dessus : plaque et grilles -->
    <rect x="118" y="6" width="364" height="44" rx="8" fill="#4a5640" stroke="#2c3326"/>
    <rect x="150" y="18" width="90" height="12" rx="6" fill="#2f3729"/><rect x="330" y="18" width="90" height="12" rx="6" fill="#2f3729"/>
    <rect x="200" y="0" width="200" height="12" rx="3" fill="url(#p117-metal)" stroke="#666"/>
    <!-- Corps -->
    <rect x="62" y="40" width="476" height="290" rx="22" fill="url(#p117-body)" stroke="#2c3326" stroke-width="2"/>
    <rect x="72" y="52" width="456" height="10" rx="5" fill="#56634b"/>
    ${handle(64, 1)}${handle(536, -1)}
    <!-- Connecteurs de gauche -->
    ${label(118, 86, 'GPS')}${conn(118, 112, 10, '#1c1c1c')}${label(118, 140, 'J2', 9)}
    ${label(184, 86, 'USB/KDU')}${conn(184, 112, 10, '#1c1c1c')}${label(194, 140, 'J4', 9)}
    <rect x="80" y="148" width="148" height="182" rx="6" fill="#465139" stroke="#2c3326"/>
    ${conn(150, 200, 18)}<circle cx="150" cy="200" r="8" fill="#555"/><circle cx="150" cy="200" r="3" fill="#ddd"/>
    ${label(98, 174, 'J8', 10)}${label(98, 196, '225-', 9)}${label(98, 208, '2000', 9)}${label(98, 220, 'MHz', 9)}
    ${label(150, 250, '30-512MHz', 9)}
    ${conn(150, 286, 14)}<circle cx="150" cy="286" r="6" fill="#555"/>${label(196, 302, 'J5', 9)}
    <!-- Face avant (KDU) -->
    <rect x="232" y="68" width="202" height="232" rx="12" fill="url(#p117-face)" stroke="#262c21" stroke-width="2"/>
    <rect x="236" y="72" width="194" height="224" rx="10" fill="none" stroke="#56634a" stroke-width=".8"/>
    <rect x="${LCD.x - 6}" y="${LCD.y - 5}" width="${LCD.w + 12}" height="${LCD.h + 10}" rx="5" fill="#0c0c0c"/>
    <g id="lcd-slot">${nested(screen)}</g>
    <text x="333" y="162" text-anchor="middle" class="rk-model" style="fill:#f0f0ea;font-size:10px;font-style:italic">AN/PRC-117G</text>
    <rect x="${CX[0]}" y="${RY[0]}" width="34" height="60" rx="8" fill="${KEYFILL}" stroke="#1d1f1b" stroke-width="1.5"/>
    <rect x="${CX[4]}" y="${RY[0]}" width="34" height="60" rx="8" fill="${KEYFILL}" stroke="#1d1f1b" stroke-width="1.5"/>
    ${KEYS.map(keySvg).join('')}
    <!-- Sélecteur et connecteurs de droite -->
    ${['OFF', 'CT', 'PT', 'LD', 'Z'].map((t, i) => label(512, 92 + i * 13, t, 9, 'start')).join('')}
    <rect x="507" y="83" width="26" height="11" fill="none" stroke="#f0f0ea"/>
    ${label(456, 194, 'J1', 10)}${conn(478, 212, 16, '#5d84a8')}${j1pins}
    ${label(514, 212, 'AUDIO', 8)}
    ${conn(478, 286, 13)}<circle cx="478" cy="286" r="5" fill="#555"/>
    <text x="300" y="322" text-anchor="middle" class="rk-brand" style="fill:#e4e4de;font-size:11px">FCS</text>
    <g id="rk-hl"></g>
  </svg>`;
}

// ------------------------------------------------------------------ état
const init = () => ({
  off: false, vol: 2, view: 'main', disp: 'main', field: null, lock: false, gain: 'T-M', fm: false,
  freq: '409.75000', ch: 1, typed: null,
  set: { page: 0, cur: 0, rx: '409.75000', rxt: 'OFF', tx: '409.75000', txt: 'OFF', pwr: 'LOW', bw: 'WIDE', name: 'LOW136', ch: 1 },
  menu: null,
});
const offInit = () => ({ ...init(), off: true });
const model = { screen: (s) => JSON.parse(JSON.stringify(s)) };
function build(fn, initFn, p = {}) {
  const sc = scenario(model, initFn());
  fn(sc, p);
  return sc.build();
}
const withDefaults = (params, v = {}) => Object.fromEntries(params.map((x) => [x.id, v[x.id] ?? x.default]));
const nn = (n) => String(n).padStart(2, '0');
const TONES = ['OFF', ...CTCSS];
const FIELDS = ['LOS', 'T-M', 'FM', 'CHAN', 'KEY'];
const SET_FIELDS = ['fréquence de réception (R)', 'sous-tonalité de réception', 'fréquence d\'émission (T)', 'sous-tonalité d\'émission',
  'puissance (PWR)', 'bande (BW)', 'nom (CN)', 'canal (CH)'];
export const PGM = ['01.AUDIO_SET', '02.SQL', '03.STEP', '04.TOT', '05.LAMPTIME', '06.POWEROUT', '07.PTT TONE', '08.TIMETOSLEEP',
  '09.BLE SWITCH', '10.UPDATE SYSTEM'];
const SQL = ['LEVEL0', 'LEVEL1', 'LEVEL2', 'LEVEL3', 'LEVEL4', 'LEVEL5', 'LEVEL6', 'LEVEL7', 'LEVEL8'];
const TOT = ['NO TOT', '1MINUTE', '2MINUTE', '3MINUTE', '4MINUTE', '5MINUTE', '6MINUTE', '7MINUTE', '8MINUTE'];
const PTTTONE = ['PRE', 'END', 'OFF', 'PRE+END'];
const P = {
  freq: (id, label, def) => ({ id, type: 'freq', label, default: def }),
  tone: (id, label, def = 'OFF') => ({ id, type: 'tone', label, default: def }),
  sel: (id, label, options, def) => ({ id, type: 'select', label, options, default: def }),
  ch: (def) => ({ id: 'ch', type: 'select', label: 'Canal (1-99)', options: Array.from({ length: 99 }, (_, i) => String(i + 1)), default: def }),
};

/** Déplacement avec ◄ / ► (de `from` à `to`, positions dans une liste). */
function arrows(sc, from, to, mutate) {
  const d = to - from;
  if (d) sc.key(d > 0 ? '►' : '◄', mutate, 'court', Math.abs(d));
}

/** Saisie au clavier de 8 chiffres (ex. 409.75000 → 4 0 9 7 5 0 0 0) ; `show` reçoit la saisie partielle. */
function typeFreq(sc, f, show) {
  const d = f.label.replace('.', '').split('');
  let typed = '';
  d.forEach((c) => {
    typed += c;
    const t = `${typed.slice(0, 3)}${typed.length > 3 ? `.${typed.slice(3)}` : ''}`.padEnd(9, '-');
    sc.key(c, (x) => show(x, t));
  });
}

/** Ouvre les paramètres du canal (champ LOS) : ENT, ENT. */
function openSettings(sc) {
  sc.step('ENT : « LOS » est surligné (ligne 3). ENT à nouveau : réglages du canal (fréquences, sous-tonalités, puissance…).')
    .key('ENT', (x) => { x.field = 0; })
    .key('ENT', (x) => { x.field = null; x.view = 'set'; x.set.page = 0; x.set.cur = 0; });
}

/** Va sur un champ des réglages avec ◄ / ► (deux pages de 4 champs). */
function goField(sc, from, to) {
  if (from === to) return;
  sc.step(`${to > from ? '►' : '◄'} jusqu'au champ ${SET_FIELDS[to]}${(to > 3) !== (from > 3) ? ' (page suivante)' : ''}.`);
  arrows(sc, from, to, (x) => { x.set.cur = to; x.set.page = to > 3 ? 1 : 0; });
}

/** Choix d'une sous-tonalité dans un champ des réglages. */
function pickTone(sc, field, tone) {
  const n = TONES.indexOf(tone);
  sc.step(`ENT, puis ${n ? `► ${n} fois (ou tournez le bouton) jusqu'à « ${tone} »` : '« OFF » (pas de sous-tonalité)'}, puis ENT.`)
    .key('ENT', () => {});
  if (n) sc.key('►', (x) => { x.set[field] = tone; }, 'court', n);
  sc.key('ENT', () => {});
}

const exitSettings = (sc, text = 'CLR : retour à l\'écran principal.') =>
  sc.step(text).key('CLR', (x) => { x.view = 'main'; x.field = null; });

/** Menu PGM (touche 8) : ◄ / ► jusqu'à l'entrée, ENT, ◄ / ► jusqu'à la valeur, ENT, 8 pour revenir. */
function pgm(sc, n, values, from, to, after = '') {
  sc.step(`8 : menu PGM. ${n > 1 ? `► ${n - 1} fois jusqu'à « ${PGM[n - 1]} »` : `« ${PGM[0]} » est surligné`}, puis ENT.`)
    .key('8', (x) => { x.view = 'menu'; x.menu = { title: 'PGM', items: PGM, i: 0, val: null }; });
  if (n > 1) sc.key('►', (x) => { x.menu.i = n - 1; }, 'court', n - 1);
  sc.key('ENT', (x) => { x.menu.val = from; });
  const d = values.indexOf(to) - values.indexOf(from);
  sc.step(`${d ? `${d > 0 ? '►' : '◄'} jusqu'à « ${to} »,` : `« ${to} » :`} puis ENT pour valider. ${after}`);
  arrows(sc, values.indexOf(from), values.indexOf(to), (x) => { x.menu.val = to; });
  sc.key('ENT', (x) => { x.menu.val = null; x.menu.done = `${PGM[n - 1].split('.')[1]}:${to}`; });
  sc.step('8 : retour à l\'écran principal.').key('8', (x) => { x.view = 'main'; x.menu = null; });
}

// ------------------------------------------------------------------ procédures
export const ACTIONS = [
  {
    id: 'allumer', groupe: 'Bases', titre: 'Allumer / éteindre et volume',
    note: 'Le sélecteur OFF / CT / PT / LD / Z gravé autour du bouton est décoratif : c\'est le bouton multifonction qui commande le poste.',
    steps: () => build((sc) => {
      sc.step('Appui long (~3 s) sur le bouton multifonction (en haut à droite) : l\'écran s\'allume.')
        .key('KNOB', (x) => { x.off = false; }, 'long');
      sc.step('VOL + / − (à gauche du clavier) : la barre de volume (ligne du haut) monte ou descend.')
        .key('VOL+', (x) => { x.vol = 5; }, 'court', 3);
      sc.step('Bouton multifonction : clic = valider, double-clic = retour, rotation = choisir / régler. Appui long ~3 s pour éteindre.');
    }, offInit),
  },
  {
    id: 'canal', groupe: 'Bases', titre: 'Changer de canal (1 à 99)',
    params: [P.ch('5')],
    steps: (v) => build((sc, p) => {
      const n = Number(p.ch);
      sc.step(`PRE + / − (à droite du clavier) fait défiler les canaux : ${n > 1 ? `${n - 1} appui(s) sur PRE + jusqu'à « ${String(n).padStart(3, '0')} »` : 'canal 001'}. Le bouton multifonction fait de même en tournant.`);
      if (n > 1) sc.key('PRE+', (x) => { x.ch = n; x.set.ch = n; }, 'court', Math.min(n - 1, 98));
    }, init, withDefaults([P.ch('5')], v)),
  },
  {
    id: 'affichage', groupe: 'Bases', titre: 'Grands caractères et double veille (VHF + UHF)',
    steps: () => build((sc) => {
      sc.step('0 : affichage en grands caractères (numéro et nom du canal).').key('0', (x) => { x.disp = 'big'; });
      sc.step('0 à nouveau : double veille, une fréquence VHF et une UHF écoutées en même temps. ◄ / ► choisit la ligne VHF ou UHF, PRE + / − change sa fréquence, ENT ouvre ses réglages.')
        .key('0', (x) => { x.disp = 'dual'; });
      sc.step('0 : retour à l\'écran principal.').key('0', (x) => { x.disp = 'main'; });
    }, init),
  },
  {
    id: 'verrou', groupe: 'Bases', titre: 'Verrouiller / déverrouiller le clavier',
    steps: () => build((sc) => {
      sc.step('ENT, puis ► 4 fois jusqu\'à « KEY » (en bas à droite), puis ENT : clavier verrouillé (« KEY » en négatif). Autre chemin : 7 (OPT) → 1.LOCK KEYPAD → ENT.')
        .key('ENT', (x) => { x.field = 0; })
        .key('►', (x) => { x.field = 4; }, 'court', 4)
        .key('ENT', (x) => { x.field = null; x.lock = true; });
      sc.step('Pour déverrouiller : appui long sur VOL + (ou VOL −).').key('VOL+', (x) => { x.lock = false; }, 'long');
    }, init),
  },

  // ---------------------------------------------------------------- Fréquences et canaux
  {
    id: 'frequence', groupe: 'Fréquences et canaux', titre: 'Saisir une fréquence (raccourci)',
    note: 'Raccourci : même fréquence en réception et en émission. Pour des fréquences différentes (relais), voir « Relais ».',
    params: [P.freq('freq', 'Fréquence', '446.00625')],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      sc.step(`Depuis l'écran principal, tapez directement la fréquence (elle commence par 1 en VHF, 4 en UHF) : ${f.label.replace('.', '').split('').join(' ')}, puis ENT.`);
      typeFreq(sc, f, (x, t) => { x.typed = t; });
      sc.key('ENT', (x) => { x.typed = null; x.freq = f.label; Object.assign(x.set, { rx: f.label, tx: f.label }); });
    }, init, withDefaults([P.freq('freq', '', '446.00625')], v)),
  },
  {
    id: 'memoire', groupe: 'Fréquences et canaux', titre: '★ Programmer un canal (fréquence et sous-tonalité)',
    params: [P.ch('3'), P.freq('freq', 'Fréquence', '446.00625'), P.tone('tone', 'Sous-tonalité (CTCSS)', 'OFF')],
    steps: (v) => build((sc, p) => {
      const n = Number(p.ch);
      const f = analyse(p.freq);
      openSettings(sc);
      goField(sc, 0, 7);
      sc.step(`ENT, puis PRE + / − jusqu'au canal ${nn(n)}, puis ENT.`).key('ENT', () => {});
      if (n > 1) sc.key('PRE+', (x) => { x.set.ch = n; x.ch = n; }, 'court', Math.min(n - 1, 98));
      sc.key('ENT', () => {});
      goField(sc, 7, 0);
      sc.step(`Tapez la fréquence de réception ${f.label.replace('.', '').split('').join(' ')}, puis ENT.`);
      typeFreq(sc, f, (x, t) => { x.set.rx = t; });
      sc.key('ENT', (x) => { x.set.rx = f.label; });
      goField(sc, 0, 1);
      pickTone(sc, 'rxt', p.tone);
      goField(sc, 1, 2);
      sc.step(`Même fréquence en émission : tapez ${f.label.replace('.', '').split('').join(' ')}, puis ENT.`);
      typeFreq(sc, f, (x, t) => { x.set.tx = t; });
      sc.key('ENT', (x) => { x.set.tx = f.label; });
      goField(sc, 2, 3);
      pickTone(sc, 'txt', p.tone);
      exitSettings(sc, `CLR : le canal ${nn(n)} est programmé.`);
      sc.set((x) => { x.freq = f.label; });
    }, init, withDefaults([P.ch('3'), P.freq('freq', '', '446.00625'), P.tone('tone', '', 'OFF')], v)),
  },
  {
    id: 'relais', groupe: 'Fréquences et canaux', titre: 'Relais : émission ≠ réception',
    params: [P.freq('rx', 'Fréquence de RÉCEPTION', '438.75000'), P.freq('tx', 'Fréquence d\'ÉMISSION', '430.75000'),
      P.tone('tone', 'Sous-tonalité d\'émission (CTCSS)', '88.5')],
    steps: (v) => build((sc, p) => {
      const rx = analyse(p.rx);
      const tx = analyse(p.tx);
      sc.step(`Le poste règle directement les deux fréquences : réception ${rx.label}, émission ${tx.label}.`);
      openSettings(sc);
      sc.step(`Champ R : tapez ${rx.label.replace('.', '').split('').join(' ')}, puis ENT.`);
      typeFreq(sc, rx, (x, t) => { x.set.rx = t; });
      sc.key('ENT', (x) => { x.set.rx = rx.label; });
      goField(sc, 0, 2);
      sc.step(`Champ T : tapez ${tx.label.replace('.', '').split('').join(' ')}, puis ENT.`);
      typeFreq(sc, tx, (x, t) => { x.set.tx = t; });
      sc.key('ENT', (x) => { x.set.tx = tx.label; });
      goField(sc, 2, 3);
      pickTone(sc, 'txt', p.tone);
      exitSettings(sc);
      sc.set((x) => { x.freq = rx.label; });
    }, init, withDefaults([P.freq('rx', '', '438.75000'), P.freq('tx', '', '430.75000'), P.tone('tone', '', '88.5')], v)),
  },
  {
    id: 'puissance', groupe: 'Fréquences et canaux', titre: 'Puissance d\'émission (LOW / HIGH)',
    params: [P.sel('pwr', 'Puissance', ['LOW', 'HIGH'], 'HIGH')],
    steps: (v) => build((sc, p) => {
      openSettings(sc);
      goField(sc, 0, 4);
      sc.step(`ENT, ${p.pwr === 'LOW' ? '« LOW » est affiché' : '► jusqu\'à « HIGH »'}, puis ENT.`).key('ENT', () => {});
      if (p.pwr === 'HIGH') sc.key('►', (x) => { x.set.pwr = 'HIGH'; });
      sc.key('ENT', () => {});
      exitSettings(sc);
    }, init, withDefaults([P.sel('pwr', '', ['LOW', 'HIGH'], 'HIGH')], v)),
  },
  {
    id: 'bande', groupe: 'Fréquences et canaux', titre: 'Bande large (25 kHz) / étroite (12,5 kHz)',
    note: 'PMR446 et la plupart des réseaux airsoft : NARROW (étroite).',
    params: [P.sel('bw', 'Bande', ['WIDE', 'NARROW'], 'NARROW')],
    steps: (v) => build((sc, p) => {
      openSettings(sc);
      goField(sc, 0, 5);
      sc.step(`ENT, ${p.bw === 'WIDE' ? '« WIDE » est affiché' : '► jusqu\'à « NARROW »'}, puis ENT.`).key('ENT', () => {});
      if (p.bw === 'NARROW') sc.key('►', (x) => { x.set.bw = 'NARROW'; });
      sc.key('ENT', () => {});
      exitSettings(sc);
    }, init, withDefaults([P.sel('bw', '', ['WIDE', 'NARROW'], 'NARROW')], v)),
  },

  // ---------------------------------------------------------------- Réglages
  {
    id: 'sql', groupe: 'Réglages', titre: 'Squelch (réduction de bruit)',
    note: 'LEVEL0 = pas de réduction, LEVEL8 = la plus forte. Le manuel conseille LEVEL1 ou LEVEL2.',
    params: [P.sel('sql', 'Niveau', SQL, 'LEVEL2')],
    steps: (v) => build((sc, p) => { pgm(sc, 2, SQL, 'LEVEL1', p.sql); }, init, withDefaults([P.sel('sql', '', SQL, 'LEVEL2')], v)),
  },
  {
    id: 'gain', groupe: 'Réglages', titre: 'Gain du micro (T-M / T-H / T-L)',
    params: [P.sel('gain', 'Gain', ['T-M', 'T-H', 'T-L'], 'T-H')],
    steps: (v) => build((sc, p) => {
      const G = ['T-M', 'T-H', 'T-L'];
      sc.step('ENT, puis ► : le champ « T-M » (gain micro) est surligné. ENT pour le modifier.')
        .key('ENT', (x) => { x.field = 0; })
        .key('►', (x) => { x.field = 1; })
        .key('ENT', () => {});
      sc.step(`► jusqu'à « ${p.gain} » (T-M moyen, T-H fort, T-L faible), puis ENT.`);
      arrows(sc, 0, G.indexOf(p.gain), (x) => { x.gain = p.gain; });
      sc.key('ENT', (x) => { x.field = null; });
    }, init, withDefaults([P.sel('gain', '', ['T-M', 'T-H', 'T-L'], 'T-H')], v)),
  },
  {
    id: 'pas', groupe: 'Réglages', titre: 'Pas de fréquence (STEP)',
    params: [P.sel('step', 'Pas', ['5K', '6.25K'], '6.25K')],
    steps: (v) => build((sc, p) => { pgm(sc, 3, ['5K', '6.25K'], '5K', p.step); }, init, withDefaults([P.sel('step', '', ['5K', '6.25K'], '6.25K')], v)),
  },
  {
    id: 'tot', groupe: 'Réglages', titre: 'Durée d\'émission maximale (TOT)',
    params: [P.sel('tot', 'Limite', TOT, '1MINUTE')],
    steps: (v) => build((sc, p) => { pgm(sc, 4, TOT, 'NO TOT', p.tot); }, init, withDefaults([P.sel('tot', '', TOT, '1MINUTE')], v)),
  },
  {
    id: 'bip', groupe: 'Réglages', titre: 'Bip de début / fin d\'émission (PTT TONE)',
    params: [P.sel('pt', 'Bip', PTTTONE, 'OFF')],
    steps: (v) => build((sc, p) => { pgm(sc, 7, PTTTONE, 'PRE', p.pt, p.pt === 'OFF' ? 'Mode discret : aucun bip.' : ''); },
      init, withDefaults([P.sel('pt', '', PTTTONE, 'OFF')], v)),
  },
  {
    id: 'ecran', groupe: 'Réglages', titre: 'Luminosité et contraste de l\'écran',
    steps: () => build((sc) => {
      sc.step('2 : réglage de l\'éclairage (« LIGHT MODE »). ENT : « LIGHT INTENSITY ».')
        .key('2', (x) => { x.view = 'menu'; x.menu = { title: 'LIGHT MODE', items: ['MOMENTARY'], i: 0, val: null }; })
        .key('ENT', (x) => { x.menu = { title: 'LIGHT INTENSITY', items: ['▮▮▮▮▮▯▯▯'], i: 0, val: null }; });
      sc.step('◄ moins lumineux, ► plus lumineux. ENT : réglage du contraste.')
        .key('►', (x) => { x.menu.items = ['▮▮▮▮▮▮▮▯']; }, 'court', 2)
        .key('ENT', (x) => { x.menu = { title: 'SCREEN CONTRAST', items: ['▮▮▮▮▯▯▯▯'], i: 0, val: null }; });
      sc.step('◄ / ► pour le contraste, ENT pour valider, puis 2 pour revenir à l\'écran principal.')
        .key('ENT', () => {})
        .key('2', (x) => { x.view = 'main'; x.menu = null; });
    }, init),
  },
  {
    id: 'fm', groupe: 'Réglages', titre: 'Radio FM (88-108 MHz, réception)',
    steps: () => build((sc) => {
      sc.step('3 : écran de la radio FM. ENT, ► jusqu\'à « ON », ENT : la radio FM s\'allume.')
        .key('3', (x) => { x.view = 'menu'; x.menu = { title: 'FM RADIO', items: ['OFF'], i: 0, val: null }; })
        .key('ENT', () => {})
        .key('►', (x) => { x.menu.items = ['ON  98.500'];  x.fm = true; })
        .key('ENT', () => {});
      sc.step('◄ / ► : recherche de la station précédente / suivante. Le bouton multifonction affine la fréquence. 3 pour revenir.')
        .key('►', (x) => { x.menu.items = ['ON  102.300']; })
        .key('3', (x) => { x.view = 'main'; x.menu = null; });
    }, init),
  },
  {
    id: 'reset', groupe: 'Réglages', titre: 'Retour aux réglages d\'usine (ZEROIZE)',
    note: 'Efface tous les canaux et réglages.',
    steps: () => build((sc) => {
      sc.step('5 : « 1.ZEROIZEALL » est surligné. ENT.')
        .key('5', (x) => { x.view = 'menu'; x.menu = { title: '', items: ['1.ZEROIZEALL'], i: 0, val: null }; })
        .key('ENT', (x) => { x.menu = { title: 'ZEROIZE RADIO', items: ['NO'], i: 0, val: null }; });
      sc.step('► jusqu\'à « YES », puis ENT : le poste s\'efface et s\'éteint.')
        .key('►', (x) => { x.menu.items = ['YES']; })
        .key('ENT', (x) => { x.off = true; x.view = 'main'; x.menu = null; });
      sc.step('Appui long sur le bouton multifonction pour rallumer.').key('KNOB', (x) => { Object.assign(x, init()); }, 'long');
    }, init),
  },
];

export const PRC117 = {
  id: 'prc117',
  marque: 'FCS',
  nom: 'PRC-117G',
  description: 'Réplique AN/PRC-117G bibande VHF / UHF, 99 canaux, double veille, 5-20 W.',
  keys: KEYS,
  actions: ACTIONS,
  figure,
  nested,
  ratio: '600 / 340',
  avertissement: 'D\'après le guide FCS d\'août 2025 (rév. A). Le manuel illustre les touches sans tout détailler : '
    + 'nombre de pressions exact (sous-tonalités, réglages PGM) et valeur de départ à vérifier sur votre poste. '
    + 'Ce n\'est pas un talkie-walkie PMR446 en libre usage : renseignez-vous avant d\'émettre (ANFR).',
};
