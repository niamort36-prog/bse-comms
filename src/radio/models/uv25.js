// Baofeng UV-25 (écran couleur, clavier type UV-5R) : touches, menus et procédures pas à pas.
// Source : « BAOFENG UV-25 SERIES OWNER'S MANUAL » (version EU, 44 p., manualslib n° 3461160) :
//   touches §4.1 (MENU/VFO-MR, EXIT-A/B, SK1 recherche, SK2 FM / moniteur, SK3 lampe / alarme),
//   menus §6.1 (MENU + numéro + MENU, valeur ▲/▼ ou clavier, MENU confirme, EXIT quitte),
//   liste des menus annexe B (0 SQL … 46 VERSION), saisie de fréquence en 8 chiffres §5.5
//   (436.61250 → 4 3 6 6 1 2 5 0), canal en 3 chiffres (0 1 2 → canal 12), * long = verrou,
//   ▲/▼ long = scan, MENU long = VFO ↔ MR. Dessin d'après une photo de face.
// Non précisé par le manuel (à vérifier sur la radio) : saisie des sous-tons au clavier, puissance en W.
import { scenario } from '../builder.js';
import { analyse, offset } from '../freq.js';

// ------------------------------------------------------------------ menus (annexe B)
const MENUS = {
  0: { name: 'SQL', values: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] },
  1: { name: 'STEP', values: ['2.5K', '5.0K', '6.25K', '10.0K', '12.5K', '20.0K', '25.0K', '50.0K'] },
  2: { name: 'TXP', values: ['HIGH', 'MIDDLE', 'LOW'] },
  3: { name: 'SAVE', values: ['OFF', '1', '2', '3', '4'] },
  4: { name: 'VOX', values: ['OFF', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] },
  5: { name: 'WN', values: ['WIDE', 'NARR'] },
  6: { name: 'ABR', values: ['ON', '5', '10', '15', '20'] },
  7: { name: 'TDR', values: ['OFF', 'ON'] },
  8: { name: 'BEEP', values: ['OFF', 'ON'] },
  9: { name: 'TOT', values: ['OFF', ...Array.from({ length: 12 }, (_, i) => String((i + 1) * 15))] },
  10: { name: 'R-CTCS', values: ['OFF'] },
  11: { name: 'R-DCS', values: ['OFF'] },
  12: { name: 'T-CTCS', values: ['OFF'] },
  13: { name: 'T-DCS', values: ['OFF'] },
  17: { name: 'VOICE', values: ['OFF', 'ON'] },
  21: { name: 'SC-REV', values: ['TO', 'CO', 'SE'] },
  24: { name: 'MDF-A', values: ['CH', 'NAME', 'FREQ'] },
  26: { name: 'BCL', values: ['OFF', 'ON'] },
  27: { name: 'AUTOLK', values: ['OFF', '5', '10', '15'] },
  28: { name: 'SFT-D', values: ['OFF', '+', '-'] },
  29: { name: 'OFFSET', values: [] },
  30: { name: 'MEMCH', values: [] },
  31: { name: 'DELCH', values: [] },
  36: { name: 'ROGER', values: ['OFF', 'ON'] },
  42: { name: 'RESET', values: ['VFO', 'ALL'] },
};

const PMR = Array.from({ length: 8 }, (_, i) => (446.00625 + i * 0.0125).toFixed(5));

// ------------------------------------------------------------------ écran couleur 160 × 128
const W = 160;
const H = 128;
const BLUE = '#5ab8ff';
const RED = '#ff4d4d';
const GREEN = '#4cd964';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (x, y, t, { size = 10, fill = '#fff', weight = 700, anchor = 'start', family = 'Arial, sans-serif' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(t)}</text>`;
const SEG = "'DSEG7 Classic', 'Digital-7', 'Courier New', monospace";

function statusBar(s) {
  let svg = '';
  let x = 4;
  for (const ic of s.icons ?? []) {
    svg += T(x, 10, ic, { size: 8, fill: BLUE });
    x += ic.length * 6 + 5;
  }
  svg += `<rect x="${W - 22}" y="2" width="17" height="9" rx="1.5" fill="none" stroke="#fff" stroke-width="1"/>
    <rect x="${W - 5}" y="4.5" width="2" height="4" fill="#fff"/>
    ${[0, 1, 2].map((i) => `<rect x="${W - 20 + i * 5}" y="4" width="4" height="5" fill="${GREEN}"/>`).join('')}
    <rect x="0" y="13" width="${W}" height="0.8" fill="#333"/>`;
  return svg;
}

/** Une ligne (A en haut, B en bas) : puissance, fréquence (ou nom), canal / VFO. */
function line(s, id, y) {
  const b = s[id];
  const active = s.active === id;
  const o = active ? 1 : 0.6;
  const typing = s.entry != null && active;
  const pw = (s.settings[2] ?? 'HIGH')[0];
  let svg = `<g opacity="${o}">`;
  svg += T(4, y + 8, pw, { size: 9, fill: active ? '#fff' : '#bbb' });
  if (s.settings[5] === 'NARR') svg += T(14, y + 8, 'N', { size: 8, fill: BLUE });
  if (b.tone) svg += T(24, y + 8, 'CT', { size: 8, fill: BLUE });
  if (b.dir) svg += T(40, y + 8, b.dir, { size: 9, fill: BLUE });
  if (active) svg += `<path d="M2 ${y + 18} l6 5 l-6 5 z" fill="${RED}"/>`;
  const nameMode = s.mode === 'mr' && s.mdf === 'NAME' && b.name && !typing;
  const text = typing ? s.entry : nameMode ? b.name : b.f;
  svg += T(12, y + 30, text, { size: nameMode ? 18 : 19, family: nameMode ? 'Arial, sans-serif' : SEG, weight: 500 });
  svg += s.mode === 'mr' && b.ch
    ? T(W - 4, y + 9, `CH-${String(b.ch).padStart(3, '0')}`, { size: 8, fill: '#ffd400', anchor: 'end' })
    : T(W - 4, y + 9, 'VFO', { size: 8, fill: RED, anchor: 'end' });
  svg += '</g>';
  return svg;
}

function menuView(s) {
  const m = MENUS[s.menu.num] ?? { name: '', values: [''] };
  const value = s.settings[s.menu.num] ?? m.values[0] ?? '';
  return `<rect y="14" width="${W}" height="16" fill="#1565c0"/>${T(W / 2, 26, 'MENU', { size: 10, anchor: 'middle' })}
    ${T(8, 54, String(s.menu.num).padStart(2, '0'), { size: 14, fill: '#ffd400' })}
    ${T(34, 54, m.name, { size: 16 })}
    ${!s.menu.edit ? `<path d="M${W - 14} 44 l8 5 l-8 5 z" fill="${RED}"/>` : ''}
    <rect x="6" y="70" width="${W - 12}" height="30" rx="3" fill="#111" stroke="${s.menu.edit ? BLUE : '#444'}"/>
    ${T(W / 2, 91, value, { size: 16, anchor: 'middle' })}
    ${s.menu.edit ? `<path d="M10 79 l7 6 l-7 6 z" fill="${RED}"/>` : ''}
    ${T(W / 2, 120, s.menu.edit ? 'MENU : valider · EXIT : annuler' : 'MENU : modifier · EXIT : quitter', { size: 7.5, fill: '#888', anchor: 'middle', weight: 500 })}`;
}

function screenSvg(s) {
  let body = '';
  if (!s.off) {
    body = statusBar(s) + (s.mode === 'menu' && s.menu ? menuView(s)
      : `${line(s, 'a', 18)}<rect x="0" y="70" width="${W}" height="0.8" fill="#333"/>${line(s, 'b', 76)}`);
    if (s.popup) body += `<rect x="16" y="48" width="${W - 32}" height="30" rx="4" fill="#1565c0" stroke="#fff"/>${T(W / 2, 67, s.popup, { size: 11, anchor: 'middle' })}`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="tft"><rect width="${W}" height="${H}" fill="#000"/>${body}</svg>`;
}

// ------------------------------------------------------------------ dessin (viewBox 0 0 300 600)
const LCD = { x: 75, y: 250, w: 150, h: 120 };
const KX = [50, 105, 160, 215];
const KY = [440, 482, 524];
const k = (id, label, sub, c, r) => ({ id, label, sub, x: KX[c], y: KY[r], w: 48, h: 34 });
const KEYS = [
  { id: 'MENU', label: '⌂', sub: 'MENU', x: 52, y: 392, w: 44, h: 30, color: 'vert' },
  { id: '▲', label: '▲', x: 104, y: 392, w: 44, h: 30 },
  { id: '▼', label: '▼', x: 156, y: 392, w: 44, h: 30 },
  { id: 'EXIT', label: 'EXIT', sub: 'A/B', x: 208, y: 392, w: 44, h: 30, color: 'rouge' },
  k('1', '1', 'STEP', 0, 0), k('2', '2', 'TXP', 1, 0), k('3', '3', 'SAVE', 2, 0), k('*', '✱', '🔒', 3, 0),
  k('4', '4', 'VOX', 0, 1), k('5', '5', 'WN', 1, 1), k('6', '6', 'ABR', 2, 1), k('0', '0', 'SQL', 3, 1),
  k('7', '7', 'TDR', 0, 2), k('8', '8', 'BEEP', 1, 2), k('9', '9', 'TOT', 2, 2), k('#', '#', 'DTMF', 3, 2),
  { id: 'SK1', label: 'SK1', x: 14, y: 112, w: 12, h: 30, side: true, color: 'orange' },
  { id: 'PTT', label: 'PTT', x: 12, y: 152, w: 14, h: 78, side: true },
  { id: 'SK2', label: 'SK2', x: 14, y: 240, w: 12, h: 26, side: true },
  { id: 'SK3', label: 'SK3', x: 14, y: 274, w: 12, h: 26, side: true },
  { id: 'VOL', label: 'VOL', x: 196, y: 4, w: 46, h: 40, knob: true },
];

const DEFS = `<defs>
  <linearGradient id="u25-body" x1="0" x2="1"><stop offset="0" stop-color="#060606"/><stop offset=".07" stop-color="#2a2a2a"/>
    <stop offset=".2" stop-color="#171717"/><stop offset=".8" stop-color="#171717"/><stop offset=".93" stop-color="#2a2a2a"/><stop offset="1" stop-color="#060606"/></linearGradient>
  <linearGradient id="u25-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2f2f2"/><stop offset=".35" stop-color="#a9a9a9"/>
    <stop offset=".6" stop-color="#e4e4e4"/><stop offset="1" stop-color="#8c8c8c"/></linearGradient>
  <linearGradient id="u25-bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4a4a"/><stop offset=".3" stop-color="#1c1c1c"/><stop offset="1" stop-color="#050505"/></linearGradient>
  <linearGradient id="u25-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a3a"/><stop offset=".55" stop-color="#1c1c1c"/><stop offset="1" stop-color="#0c0c0c"/></linearGradient>
  <linearGradient id="u25-knob" x1="0" x2="1"><stop offset="0" stop-color="#8a8a8a"/><stop offset=".4" stop-color="#f0f0f0"/><stop offset="1" stop-color="#7a7a7a"/></linearGradient>
  <linearGradient id="u25-dark" x1="0" x2="1"><stop offset="0" stop-color="#050505"/><stop offset=".45" stop-color="#333"/><stop offset="1" stop-color="#050505"/></linearGradient>
  <linearGradient id="u25-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".4" stop-color="#fff" stop-opacity=".02"/><stop offset=".41" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>`;

function keySvg(key) {
  if (key.knob) {
    // Bouton volume métal moleté
    const ridges = Array.from({ length: 11 }, (_, i) =>
      `<line x1="${key.x + 3 + i * 4}" y1="${key.y + 3}" x2="${key.x + 3 + i * 4}" y2="${key.y + 27}" stroke="#666" stroke-width="1.4"/>`).join('');
    return `<g data-key="VOL"><rect x="${key.x + 8}" y="${key.y + 26}" width="${key.w - 16}" height="14" fill="url(#u25-dark)" stroke="#000"/>
      <rect x="${key.x}" y="${key.y}" width="${key.w}" height="30" rx="5" fill="url(#u25-knob)" stroke="#666"/>${ridges}
      <ellipse cx="${key.x + key.w / 2}" cy="${key.y + 2}" rx="${key.w / 2 - 2}" ry="2.5" fill="#f6f6f6" stroke="#999" stroke-width=".6"/>
      <text x="${key.x + key.w / 2}" y="${key.y + key.h + 10}" text-anchor="middle" class="rk-sub">VOL</text></g>`;
  }
  if (key.side) {
    const orange = key.color === 'orange';
    return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="4"
      fill="${orange ? '#ee7a22' : 'url(#u25-dark)'}" stroke="${orange ? '#9a4510' : '#000'}"/>
      ${key.id === 'PTT' ? Array.from({ length: 6 }, (_, i) => `<line x1="${key.x + 2}" y1="${key.y + 12 + i * 10}" x2="${key.x + key.w - 2}" y2="${key.y + 12 + i * 10}" stroke="#000" stroke-width="1.4"/>`).join('') : ''}
      <text transform="translate(${key.x - 4} ${key.y + key.h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(key.label)}</text></g>`;
  }
  const ring = key.color === 'rouge' ? '#e53935' : key.color === 'vert' ? '#43a047' : '#4a4a4a';
  const body = `<rect x="${key.x - 2}" y="${key.y - 1.5}" width="${key.w + 4}" height="${key.h + 4}" rx="9" fill="#050505"/>
    <rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="7" fill="url(#u25-key)" stroke="${ring}" stroke-width="${key.color ? 1.8 : .8}"/>
    <rect x="${key.x + 4}" y="${key.y + 2}" width="${key.w - 8}" height="${key.h / 2 - 3}" rx="5" fill="#fff" opacity=".07"/>`;
  if (key.label === '▲' || key.label === '▼') {
    const cx = key.x + key.w / 2;
    const cy = key.y + key.h / 2;
    return `<g data-key="${esc(key.id)}">${body}<path d="${key.label === '▲' ? `M${cx - 7} ${cy + 4} L${cx} ${cy - 5} L${cx + 7} ${cy + 4} Z` : `M${cx - 7} ${cy - 4} L${cx} ${cy + 5} L${cx + 7} ${cy - 4} Z`}" fill="#f2f2f2"/></g>`;
  }
  if (key.sub && key.y > 430) {
    // Chiffre à gauche, fonction en petit à droite (comme sur l'appareil)
    return `<g data-key="${esc(key.id)}">${body}
      <text x="${key.x + 13}" y="${key.y + 24}" text-anchor="middle" class="rk-digit" style="font-style:italic">${esc(key.label)}</text>
      <text x="${key.x + 33}" y="${key.y + 21}" text-anchor="middle" class="rk-fn">${esc(key.sub)}</text></g>`;
  }
  const color = key.color === 'vert' ? 'fill:#7ddc7f' : key.color === 'rouge' ? 'fill:#ff6b6b' : '';
  return `<g data-key="${esc(key.id)}">${body}
    <text x="${key.x + key.w / 2}" y="${key.y + (key.sub ? 15 : 20)}" text-anchor="middle" class="rk-label" style="${color}">${esc(key.label)}</text>
    ${key.sub ? `<text x="${key.x + key.w / 2}" y="${key.y + 26}" text-anchor="middle" class="rk-fn" style="${color}">${esc(key.sub)}</text>` : ''}</g>`;
}

function nested(screen) {
  return screenSvg(screen).replace('<svg ', `<svg x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" `);
}

function figure(screen) {
  // Grille du haut-parleur : cadre métal aux angles coupés, vis cruciformes, 3 lames noires bombées
  const screws = [[70, 84], [230, 84], [70, 216], [230, 216]].map(([x, y]) =>
    `<circle cx="${x}" cy="${y}" r="4.5" fill="url(#u25-metal)" stroke="#555"/><path d="M${x - 2.6} ${y} h5.2 M${x} ${y - 2.6} v5.2" stroke="#444" stroke-width="1.1"/>`).join('');
  const blades = [102, 136, 170].map((y) => `<rect x="84" y="${y}" width="132" height="24" rx="8" fill="url(#u25-bar)" stroke="#000"/>
    <rect x="90" y="${y + 3}" width="120" height="4" rx="2" fill="#777" opacity=".5"/>`).join('');
  return `<svg viewBox="0 0 300 600" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="Baofeng UV-25">
    ${DEFS}
    <!-- Antenne (à gauche) -->
    <path d="M62 0 h26 v50 h-26 z" fill="url(#u25-dark)"/>
    ${Array.from({ length: 5 }, (_, i) => `<rect x="58" y="${3 + i * 8}" width="34" height="4" rx="2" fill="#2a2a2a" stroke="#000" stroke-width=".5"/>`).join('')}
    <rect x="54" y="40" width="42" height="12" rx="3" fill="url(#u25-dark)" stroke="#000"/>
    <!-- Corps -->
    <path d="M54 44 h192 q24 0 24 24 v480 q0 46 -46 46 h-148 q-46 0 -46 -46 v-480 q0 -24 24 -24 z" fill="url(#u25-body)" stroke="#000" stroke-width="2"/>
    <rect x="270" y="104" width="9" height="46" rx="3" fill="url(#u25-dark)" stroke="#000"/>
    <text x="150" y="64" text-anchor="middle" class="rk-brand" style="font-style:italic;fill:#f2f2f2">BAOFENG</text>
    <!-- Grille métal -->
    <path d="M72 72 h156 l14 14 v130 l-14 14 h-156 l-14 -14 v-130 z" fill="url(#u25-metal)" stroke="#777" stroke-width="1.5"/>
    <path d="M86 90 h128 l8 8 v104 l-8 8 h-128 l-8 -8 v-104 z" fill="#1a1a1a" stroke="#555"/>
    ${blades}${screws}
    <!-- Écran couleur -->
    <rect x="${LCD.x - 12}" y="${LCD.y - 12}" width="${LCD.w + 24}" height="${LCD.h + 24}" rx="10" fill="#070707" stroke="#333" stroke-width="1.5"/>
    <g id="lcd-slot">${nested(screen)}</g>
    <rect x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" fill="url(#u25-glass)" pointer-events="none"/>
    <!-- Plaque du clavier -->
    <rect x="42" y="384" width="216" height="186" rx="14" fill="#0e0e0e" stroke="#262626"/>
    ${KEYS.map(keySvg).join('')}
    <rect x="112" y="574" width="76" height="14" rx="7" fill="#101010" stroke="#3a3a3a"/>
    <text x="150" y="585" text-anchor="middle" class="rk-model">UV-25</text>
    <g id="rk-hl"></g>
  </svg>`;
}

// ------------------------------------------------------------------ état et outils
const vfoInit = () => ({
  mode: 'vfo', prevMode: 'vfo', active: 'a', entry: null, mdf: 'FREQ',
  a: { f: '145.50000', ch: '' }, b: { f: '435.50000', ch: '' },
  icons: [], settings: { 0: '5', 1: '12.5K', 2: 'HIGH', 5: 'WIDE', 7: 'OFF', 8: 'ON', 10: 'OFF', 12: 'OFF', 17: 'ON', 36: 'OFF' },
});
const mrInit = () => ({
  ...vfoInit(), mode: 'mr', prevMode: 'mr',
  a: { f: PMR[0], ch: '1', name: 'PMR1' }, b: { f: PMR[1], ch: '2', name: 'PMR2' },
});
const model = { screen: (s) => JSON.parse(JSON.stringify(s)) };
const S = (init) => scenario(model, init);

function build(fn, init, p = {}) {
  const sc = S(init());
  fn(sc, p);
  return sc.build();
}
const withDefaults = (params = [], values = {}) => Object.fromEntries(params.map((p) => [p.id, values[p.id] ?? p.default]));
const spaced = (n) => String(n).split('').join(' ');

/** Réglage d'un menu à liste : MENU, numéro, MENU, ▲/▼ jusqu'à la valeur, MENU, EXIT. */
function menuSetting(sc, num, target, { from, intro, after, effect } = {}) {
  const m = MENUS[num];
  const start = from ?? sc.state.settings[num] ?? m.values[0];
  sc.set((s) => { s.settings[num] = start; });
  sc.step(intro ?? `Appuyez sur MENU (touche maison) puis tapez ${spaced(num)} : « ${m.name} » (menu ${num}) s'affiche avec sa valeur en dessous.`)
    .menuOpen(num);
  sc.step('Appuyez sur MENU pour modifier : la flèche passe sur la valeur.').menuEnter();
  const i0 = m.values.indexOf(start);
  const i1 = m.values.indexOf(target);
  const n = Math.abs(i1 - i0);
  const key = i1 > i0 ? '▼' : '▲';
  if (n) {
    const seq = Array.from({ length: n }, (_, j) => m.values[i0 + (i1 > i0 ? j + 1 : -(j + 1))]);
    sc.step(`Appuyez ${n > 1 ? `${n} fois ` : ''}sur ${key} jusqu'à « ${target} ».`).menuValue(Array(n).fill(key), seq);
  }
  sc.step('Appuyez sur MENU pour confirmer.').menuConfirm(effect);
  sc.step(after ?? 'Appuyez sur EXIT (touche rouge) pour quitter le menu.').exit();
  return sc;
}

/** Saisie d'une tonalité CTCSS (menu déjà ouvert) : ▲/▼ ou chiffres (ex. 88.5 → 8 8 5). */
function typeTone(sc, num, tone) {
  const digits = tone.replace('.', '').split('');
  sc.step('Appuyez sur MENU pour modifier la valeur.').menuEnter();
  sc.step(`Tapez ${digits.join(' ')} (${tone} Hz, sans la virgule) ou faites défiler avec ▲/▼ jusqu'à ${tone}.`);
  let typed = '';
  digits.forEach((d, i) => {
    typed += d;
    const shown = i === digits.length - 1 ? tone : typed;
    sc.key(d, (s) => { s.settings[num] = shown; });
  });
  sc.step('Appuyez sur MENU pour confirmer.').menuConfirm();
}

function tones(sc, tone) {
  sc.step('Sous-ton de RÉCEPTION : MENU puis 1 0, « R-CTCS ».').menuOpen(10);
  typeTone(sc, 10, tone);
  sc.step('Sans quitter le menu, tapez 1 2 : « T-CTCS » (sous-ton d\'ÉMISSION).')
    .key('1', (s) => { s.menu = { num: 1, edit: false }; })
    .key('2', (s) => { s.menu = { num: 12, edit: false }; });
  typeTone(sc, 12, tone);
  sc.step('Appuyez sur EXIT : l\'icône « CT » s\'affiche.').exit();
  sc.set((s) => { s.a.tone = true; });
}

/** Fréquence en 8 chiffres sur la ligne A (ex. 446.00625 → 4 4 6 0 0 6 2 5). */
function typeFreq(sc, f, prefix = '') {
  const label = f.label.padEnd(9, '0').slice(0, 9); // 446.00625
  const d = label.replace('.', '').split('');
  sc.step(`${prefix}Tapez les 8 chiffres : ${d.slice(0, 3).join(' ')} ${d.slice(3).join(' ')} (${label} MHz).`);
  let typed = '';
  d.forEach((c, i) => {
    typed += c;
    const shown = (typed.length > 3 ? `${typed.slice(0, 3)}.${typed.slice(3)}` : typed).padEnd(9, '-');
    sc.key(c, (s) => {
      if (i === d.length - 1) { s.entry = null; s.a = { ...s.a, f: label, ch: '' }; } else s.entry = shown;
    });
  });
}

function ensureStep(sc, f) {
  const want = f.step === '6.25K' ? '6.25K' : f.step === '5.00K' ? '5.0K' : '2.5K';
  if (sc.state.settings[1] === want) return;
  menuSetting(sc, 1, want, {
    intro: `Cette fréquence demande un pas de ${want.replace('K', ' kHz')} : MENU puis 1, « STEP ».`,
    after: `Appuyez sur EXIT. Pas réglé sur ${want}.`,
  });
}

/** Enregistre la ligne A dans un canal (menu 30 MEMCH). */
function memStore(sc, ch, intro) {
  const n = String(ch).padStart(3, '0');
  sc.set((s) => { s.settings[30] = 'CH-000'; });
  sc.step(intro ?? 'Appuyez sur MENU puis tapez 3 0 : « MEMCH » (menu 30).').menuOpen(30);
  sc.step(`Appuyez sur MENU, puis tapez ${spaced(n)} (canal ${Number(ch)}).`).menuEnter();
  n.split('').forEach((d, i) => sc.key(d, (s) => { s.settings[30] = `CH-${n.slice(0, i + 1).padStart(3, '0')}`; }));
  sc.step('Appuyez sur MENU pour enregistrer.').menuConfirm();
  sc.step('Appuyez sur EXIT pour quitter le menu.').exit();
}

const toMr = (sc, ch, text) => sc.step(text ?? `Maintenez MENU 2 secondes : mode Canal, le canal ${Number(ch)} s'affiche.`)
  .key('MENU', (s) => { s.mode = 'mr'; s.prevMode = 'mr'; s.a.ch = String(Number(ch)); s.b.ch = ''; }, 'long');

const P = {
  freq: (def = '446.00625') => ({ id: 'freq', type: 'freq', label: 'Fréquence', default: def }),
  ch: (def = 1, label = 'Numéro de canal (1-127)') => ({ id: 'ch', type: 'channel', label, default: def }),
  tone: (def = 'OFF', label = 'CTCSS (réception et émission)') => ({ id: 'tone', type: 'tone', label, default: def }),
};

// ------------------------------------------------------------------ procédures
export const ACTIONS = [
  {
    id: 'allumer', groupe: 'Bases', titre: 'Allumer et régler le volume',
    steps: () => build((sc) => {
      sc.set((s) => { s.off = true; });
      sc.step('Tournez le bouton VOLUME (en haut à droite) dans le sens horaire jusqu\'au « clic » : l\'écran couleur s\'allume.')
        .key('VOL', (s) => { s.off = false; }, 'tourner');
      sc.step('Maintenez SK2 (moniteur) : le squelch s\'ouvre et vous entendez le souffle. Réglez le volume pendant ce temps, puis relâchez.')
        .key('SK2', () => {}, 'long');
      sc.step('Pour éteindre : tournez VOLUME à fond dans le sens inverse jusqu\'au « clic ».');
    }, vfoInit),
  },
  {
    id: 'vfomr', groupe: 'Bases', titre: 'Passer en mode Fréquence ↔ Canal',
    note: 'Mode Fréquence (VFO) : « VFO » en rouge à droite. Mode Canal (MR) : numéro du canal à droite.',
    steps: () => build((sc) => {
      sc.step('Maintenez MENU (touche maison) 2 secondes : passage en mode Canal.')
        .key('MENU', (s) => { s.mode = 'mr'; s.a.ch = '1'; s.b.ch = '2'; s.a.f = PMR[0]; s.b.f = PMR[1]; }, 'long');
      sc.step('Maintenez de nouveau MENU 2 secondes pour revenir en mode Fréquence.')
        .key('MENU', (s) => { s.mode = 'vfo'; }, 'long');
    }, vfoInit),
  },
  {
    id: 'ab', groupe: 'Bases', titre: 'Choisir la ligne A ou B',
    note: 'La ligne marquée ▶ rouge est celle sur laquelle vous émettez. L\'enregistrement d\'un canal se fait sur la ligne A.',
    steps: () => build((sc) => {
      sc.step('Appui bref sur EXIT (touche rouge, A/B) : la flèche passe sur la ligne B.').key('EXIT', (s) => { s.active = 'b'; });
      sc.step('Nouvel appui bref sur EXIT : retour sur la ligne A.').key('EXIT', (s) => { s.active = 'a'; });
    }, vfoInit),
  },
  {
    id: 'canal', groupe: 'Bases', titre: 'Aller à un canal enregistré',
    note: 'En mode Canal. ▲ / ▼ = canal suivant / précédent ; accès direct en 3 chiffres.',
    params: [P.ch(3, 'Canal à afficher'), P.freq('446.03125')],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      const n = String(p.ch).padStart(3, '0');
      sc.step(`Tapez le numéro du canal sur 3 chiffres : ${spaced(n)}.`);
      n.split('').forEach((d, i) => sc.key(d, (s) => {
        if (i === 2) s.a = { ...s.a, f: f.label.padEnd(9, '0').slice(0, 9), ch: String(Number(p.ch)), name: '' };
      }));
      sc.step(`Canal ${Number(p.ch)} affiché.`);
    }, mrInit, withDefaults([P.ch(3), P.freq('446.03125')], v)),
  },
  {
    id: 'verrou', groupe: 'Bases', titre: 'Verrouiller / déverrouiller le clavier',
    note: 'Le verrou bloque le clavier sauf les touches latérales. Verrou automatique : menu 27 AUTOLK.',
    steps: () => build((sc) => {
      sc.step('Maintenez ✱ environ 2 secondes : l\'icône de verrou s\'affiche.').key('*', (s) => { s.icons.push('🔒'); }, 'long');
      sc.step('Pour déverrouiller : maintenez de nouveau ✱ 2 secondes.')
        .key('*', (s) => { s.icons = s.icons.filter((i) => i !== '🔒'); }, 'long');
    }, mrInit),
  },
  {
    id: 'scan', groupe: 'Bases', titre: 'Lancer / arrêter le scan',
    note: 'En mode Fréquence la radio balaye au pas réglé ; en mode Canal elle balaye les canaux. Reprise : menu 21 SC-REV.',
    steps: () => build((sc) => {
      sc.step('Maintenez ▲ (ou ▼) environ 2 secondes : le scan démarre.')
        .key('▲', (s) => { s.icons.push('SCAN'); s.a = { ...s.a, f: PMR[2], ch: '3', name: 'PMR3' }; }, 'long');
      sc.step('Le scan s\'arrête sur un canal actif.').set((s) => { s.a = { ...s.a, f: PMR[4], ch: '5', name: 'PMR5' }; });
      sc.step('Maintenez de nouveau ▲ 2 secondes pour arrêter le scan.')
        .key('▲', (s) => { s.icons = s.icons.filter((i) => i !== 'SCAN'); }, 'long');
    }, mrInit),
  },
  {
    id: 'lampe', groupe: 'Bases', titre: 'Lampe, radio FM, alarme',
    steps: () => build((sc) => {
      sc.step('Appui bref sur SK3 : la lampe s\'allume ; nouvel appui : clignote ; encore un : s\'éteint.').key('SK3', () => {});
      sc.step('Appui bref sur SK2 : radio FM (65-108 MHz), réglage avec ▲/▼. Nouvel appui sur SK2 : retour.').key('SK2', () => {});
      sc.step('⚠ Appui LONG (3 s) sur SK3 = alarme d\'urgence (sirène). Appui bref sur SK3 pour l\'arrêter.');
    }, mrInit),
  },
  {
    id: 'recherche', groupe: 'Bases', titre: 'Recherche de fréquence (SK1)',
    note: 'Copie la fréquence et le sous-ton d\'une radio émettant tout près (talkie PMR par ex.).',
    steps: () => build((sc) => {
      sc.step('Maintenez SK1 (touche orange en haut du côté) : « SEARCH… » s\'affiche.')
        .key('SK1', (s) => { s.popup = 'SEARCH...'; }, 'long');
      sc.step('Faites émettre l\'autre radio à 1-2 m : la fréquence trouvée s\'affiche.')
        .set((s) => { s.popup = '446.00625'; });
      sc.step('Appuyez sur SK1 pour enregistrer la fréquence et son sous-ton dans un canal.')
        .key('SK1', (s) => { s.popup = null; s.a.f = PMR[0]; });
    }, vfoInit),
  },

  // ---------------------------------------------------------------- Fréquences et canaux
  {
    id: 'frequence', groupe: 'Fréquences et canaux', titre: 'Saisir une fréquence',
    note: 'En mode Fréquence (VFO), ligne A. La fréquence se tape en 8 chiffres.',
    params: [P.freq()],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      sc.step('Vérifiez le mode Fréquence (« VFO » en rouge à droite) et la ligne A (flèche en haut).');
      ensureStep(sc, f);
      typeFreq(sc, f);
    }, vfoInit, withDefaults([P.freq()], v)),
  },
  {
    id: 'ctcss', groupe: 'Fréquences et canaux', titre: 'Régler un sous-ton CTCSS',
    note: 'En mode Fréquence (en mode Canal les menus de tonalité sont sans effet), puis enregistrez le canal.',
    params: [P.tone('88.5')],
    steps: (v) => build((sc, p) => {
      if (p.tone === 'OFF') { sc.step('Aucune tonalité choisie : rien à régler (OFF par défaut).'); return; }
      tones(sc, p.tone);
    }, vfoInit, withDefaults([P.tone('88.5')], v)),
  },
  {
    id: 'memch', groupe: 'Fréquences et canaux', titre: 'Enregistrer un canal',
    note: 'En mode Fréquence, ligne A. Les noms de canaux se programment par logiciel (câble USB).',
    params: [P.freq(), P.ch(1), P.tone('OFF')],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      sc.step('Mode Fréquence, ligne A (sinon : MENU long, puis EXIT).');
      ensureStep(sc, f);
      typeFreq(sc, f);
      if (p.tone !== 'OFF') tones(sc, p.tone);
      memStore(sc, p.ch);
      toMr(sc, p.ch);
    }, vfoInit, withDefaults([P.freq(), P.ch(1), P.tone('OFF')], v)),
  },
  {
    id: 'delch', groupe: 'Fréquences et canaux', titre: 'Supprimer un canal (DELCH)',
    params: [P.ch(3, 'Canal à supprimer')],
    steps: (v) => build((sc, p) => {
      const n = String(p.ch).padStart(3, '0');
      sc.set((s) => { s.settings[31] = 'CH-000'; });
      sc.step('Appuyez sur MENU puis tapez 3 1 : « DELCH » (menu 31).').menuOpen(31);
      sc.step(`Appuyez sur MENU, puis tapez ${spaced(n)}.`).menuEnter();
      n.split('').forEach((d, i) => sc.key(d, (s) => { s.settings[31] = `CH-${n.slice(0, i + 1).padStart(3, '0')}`; }));
      sc.step('Appuyez sur MENU pour supprimer, puis EXIT.').menuConfirm().exit();
    }, vfoInit, withDefaults([P.ch(3)], v)),
  },
  {
    id: 'relais', groupe: 'Fréquences et canaux', titre: 'Canal relais (décalage)',
    note: 'Menus 28 SFT-D (sens) et 29 OFFSET (valeur, pas de 10 kHz).',
    params: [
      { id: 'rx', type: 'freq', label: 'Fréquence de RÉCEPTION', default: '145.600' },
      { id: 'tx', type: 'freq', label: 'Fréquence d\'ÉMISSION', default: '145.000' },
      P.ch(10),
    ],
    steps: (v) => build((sc, p) => {
      const o = offset(p.rx, p.tx);
      sc.step(`Réception ${o.rx.label} → émission ${o.tx.label}. Mode Fréquence, ligne A.`);
      ensureStep(sc, o.rx);
      typeFreq(sc, o.rx, 'Fréquence de réception : ');
      if (o.dir !== 'OFF' && o.method === 'offset') {
        menuSetting(sc, 28, o.dir, { from: 'OFF', intro: 'Sens du décalage : MENU puis 2 8, « SFT-D ».', effect: (s) => { s.a.dir = o.dir; } });
        sc.set((s) => { s.settings[29] = '00.000'; });
        sc.step('Valeur : MENU puis 2 9, « OFFSET ».').menuOpen(29);
        sc.step(`Appuyez sur MENU, puis tapez ${o.typed.join(' ')} (= ${o.display} MHz).`).menuEnter();
        let typed = '';
        o.typed.forEach((d) => {
          typed += d;
          sc.key(d, (s) => { s.settings[29] = typed.length <= 2 ? typed : `${typed.slice(0, 2)}.${typed.slice(2)}`; });
        });
        sc.step('Appuyez sur MENU pour confirmer, puis EXIT.').menuConfirm().exit();
      } else if (o.dir !== 'OFF') {
        sc.step(`Décalage de ${(o.offsetHz / 1000).toLocaleString('fr-FR')} kHz : impossible par le menu OFFSET (pas de 10 kHz). Programmez ce canal par logiciel.`);
      }
      memStore(sc, p.ch);
      toMr(sc, p.ch);
    }, vfoInit, withDefaults([{ id: 'rx', default: '145.600' }, { id: 'tx', default: '145.000' }, P.ch(10)], v)),
  },
  {
    id: 'pmr446', groupe: 'Fréquences et canaux', titre: '★ Programmer un canal PMR446 complet',
    note: 'Enchaîne : pas 6.25K, bande étroite, puissance basse, fréquence, sous-ton, enregistrement. ⚠ Version EU limitée à 430-440 MHz : voir l\'avertissement.',
    params: [
      { id: 'pmr', type: 'select', label: 'Canal PMR446', default: '1', options: PMR.map((_, i) => String(i + 1)) },
      P.ch(1, 'Enregistrer dans le canal mémoire'), P.tone('OFF'),
    ],
    steps: (v) => build((sc, p) => {
      const f = analyse(PMR[Number(p.pmr) - 1]);
      sc.step('1/5 — Mode Fréquence (VFO), ligne A.');
      ensureStep(sc, f);
      menuSetting(sc, 5, 'NARR', { from: 'WIDE', intro: '2/5 — Bande étroite : MENU puis 5, « WN ».', after: 'Appuyez sur EXIT : « N » s\'affiche.' });
      menuSetting(sc, 2, 'LOW', { from: 'HIGH', intro: '3/5 — Puissance basse : MENU puis 2, « TXP ».', after: 'Appuyez sur EXIT : « L » s\'affiche.' });
      typeFreq(sc, f, `4/5 — PMR ${p.pmr} : `);
      if (p.tone !== 'OFF') tones(sc, p.tone);
      memStore(sc, p.ch, '5/5 — Enregistrer : MENU puis 3 0 (« MEMCH »).');
      toMr(sc, p.ch, `Maintenez MENU 2 secondes : votre canal ${Number(p.ch)} est prêt en mode Canal.`);
    }, vfoInit, withDefaults([{ id: 'pmr', default: '1' }, P.ch(1), P.tone('OFF')], v)),
  },

  // ---------------------------------------------------------------- Réglages
  {
    id: 'sql', groupe: 'Réglages', titre: 'Squelch (SQL, menu 0)',
    note: '0 = ouvert (souffle permanent), 9 = le plus fermé. 3 à 5 conseillé.',
    params: [{ id: 'level', type: 'select', label: 'Niveau', default: '4', options: MENUS[0].values }],
    steps: (v) => build((sc, p) => menuSetting(sc, 0, p.level, { from: p.level === '5' ? '3' : '5' }), vfoInit, withDefaults([{ id: 'level', default: '4' }], v)),
  },
  {
    id: 'txp', groupe: 'Réglages', titre: 'Puissance d\'émission (TXP, menu 2)',
    note: 'HIGH / MIDDLE / LOW. En mode Fréquence, enregistrée ensuite avec le canal.',
    params: [{ id: 'power', type: 'select', label: 'Puissance', default: 'LOW', options: MENUS[2].values }],
    steps: (v) => build((sc, p) => menuSetting(sc, 2, p.power, { from: p.power === 'HIGH' ? 'LOW' : 'HIGH' }), vfoInit, withDefaults([{ id: 'power', default: 'LOW' }], v)),
  },
  {
    id: 'wn', groupe: 'Réglages', titre: 'Bande étroite / large (WN, menu 5)',
    note: 'PMR446 = NARR (12,5 kHz).',
    steps: () => build((sc) => menuSetting(sc, 5, 'NARR', { from: 'WIDE', after: 'Appuyez sur EXIT : « N » s\'affiche.' }), vfoInit),
  },
  {
    id: 'tdr', groupe: 'Réglages', titre: 'Double veille A + B (TDR, menu 7)',
    steps: () => build((sc) => menuSetting(sc, 7, 'ON', { from: 'OFF', effect: (s) => { s.icons.push('DW'); } }), mrInit),
  },
  {
    id: 'discret', groupe: 'Réglages', titre: 'Mode discret : bips, voix, roger',
    note: 'BEEP (8) = bip des touches ; VOICE (17) = annonces vocales ; ROGER (36) = bip de fin d\'émission.',
    steps: () => build((sc) => {
      menuSetting(sc, 8, 'OFF', { from: 'ON', after: 'Appuyez sur EXIT. Les touches ne bipent plus.' });
      menuSetting(sc, 17, 'OFF', { from: 'ON', after: 'Appuyez sur EXIT. Les annonces vocales sont coupées.' });
    }, mrInit),
  },
  {
    id: 'reset', groupe: 'Réglages', titre: 'Réinitialiser (RESET, menu 42)',
    note: 'VFO = réglages remis à zéro, canaux conservés ; ALL = tout effacé.',
    steps: () => build((sc) => menuSetting(sc, 42, 'VFO', { from: 'VFO', after: 'Appuyez sur EXIT. La radio redémarre avec les réglages d\'usine.' }), vfoInit),
  },
];

export const UV25 = {
  id: 'uv25',
  marque: 'Baofeng',
  nom: 'UV-25',
  description: 'Bibande VHF/UHF, écran couleur, 999 canaux, recharge USB-C, lampe.',
  keys: KEYS,
  menus: MENUS,
  figure,
  nested,
  ratio: '300 / 600',
  actions: ACTIONS,
  avertissement: 'D\'après le manuel « UV-25 Series » (version EU). La version européenne émet seulement en 144-146 et 430-440 MHz : '
    + 'le PMR446 (446 MHz) n\'est alors pas accessible ; les versions « export » (136-174 / 400-520 MHz) le sont. Saisie des sous-tons '
    + 'au clavier et puissance en watts non précisées par le manuel : vérifiez sur votre radio. Émettre en PMR446 sans licence '
    + 'n\'est autorisé qu\'avec un poste PMR446 homologué (0,5 W, antenne fixe).',
};
