// Baofeng AR-152 : bibande analogique au format « PRC-152 », écran couleur 1,77" (160 × 128).
// Source : manuel utilisateur AR-152 (Baofeng, 44 p.) — touches (§4.4), saisie de fréquence
// à 8 chiffres (§5.5), menus à raccourcis [MENU] + numéro (§7.2), programmation (§6.3).
// Dessin et écran d'accueil d'après une photo de face.
// ⚠ Le manuel numérote différemment le sous-menu « canal » (7) dans ses exemples et dans son
// annexe C : les exemples (séquences de touches explicites) sont suivis ; le nom du menu est
// toujours affiché pour vérifier sur la radio.
import { scenario } from '../builder.js';
import { analyse, offset } from '../freq.js';

// ------------------------------------------------------------------ menus
const MAIN = ['Bank', 'Scan', 'Bluetooth', 'Radio Setting', 'Position', 'Fall Down', 'Program Channel', 'Radio Info'];
const RADIO_SET = ['Step', 'Squelch', 'Power Save', 'VOX Switch', 'VOX Level', 'VOX Delay', 'TOT', 'TOA', 'Voice', 'Language',
  'Roger', 'Beep', 'BackLight', 'Power On Disp', 'Dual Watch', 'AutoLock', 'Alarm Mode', 'Alarm Tone', 'ANI-Edit', 'Dis ANI',
  'DTMF-ST', 'PTT-ID', 'PTT-DLY', 'Alert', 'Tail', 'Press SK2', 'Reset'];
const CHANNEL = ['CH.Name', 'RX Freq', 'TX Freq', 'RX CTCSS', 'RX DCS', 'TX CTCSS', 'TX DCS', 'Trans Power', 'Bandwidth',
  'Encryption', 'Signaling', 'CH-MDF', 'OffSet', 'Direction', 'CH_Memory', 'CH_Delete', 'Scan Add', 'Busy Lockout'];
const STEPS = ['2.5K', '5.0K', '6.25K', '10.0K', '12.5K', '20.0K', '25.0K', '50.0K'];
const SQUELCH = ['OFF', 'LEVEL1', 'LEVEL2', 'LEVEL3', 'LEVEL4', 'LEVEL5'];
const BANKS = Array.from({ length: 10 }, (_, i) => `BANK ${i + 1}`);

// ------------------------------------------------------------------ écran couleur 160 × 128
const W = 160;
const H = 128;
const BLUE = '#6ec6ff';
const RED = '#e53935';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (x, y, t, { size = 10, fill = '#fff', weight = 700, anchor = 'start', family = 'Arial, sans-serif' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(t)}</text>`;
// Chiffres « 7 segments » italiques de l'afficheur (police système à défaut)
const SEG = "'DSEG7 Classic', 'Digital-7', 'Courier New', monospace";

function tag(x, y, txt, color) {
  const w = txt.length * 6 + 6;
  return `<rect x="${x}" y="${y}" width="${w}" height="10" rx="1.5" fill="${color}"/>${T(x + w / 2, y + 8, txt, { size: 8, anchor: 'middle' })}`;
}

function statusBar(s) {
  let svg = `<rect x="2" y="2" width="12" height="8" rx="1" fill="none" stroke="#4cd964" stroke-width="1.2"/><rect x="3.5" y="3.5" width="9" height="5" fill="#4cd964"/>`;
  let x = 18;
  for (const ic of s.icons ?? []) {
    svg += `<rect x="${x}" y="1.5" width="${ic.length * 6 + 4}" height="9" rx="1" fill="none" stroke="${BLUE}" stroke-width="1"/>${T(x + 2, 9, ic, { size: 7.5, fill: BLUE })}`;
    x += ic.length * 6 + 7;
  }
  return svg;
}

/** Une bande (A en haut, B en bas). La bande principale est vive, l'autre atténuée. */
function band(b, { y, main, letter, mode }) {
  const o = main ? 1 : 0.55;
  let svg = `<g opacity="${o}">`;
  svg += mode === 'vfo' ? tag(4, y, 'VFO', RED) : tag(4, y, `CH-${String(b.ch).padStart(3, '0')}`, '#1565c0');
  svg += T(mode === 'vfo' ? 30 : 52, y + 8, b.power ?? 'H', { size: 8, fill: BLUE });
  if (b.tone) svg += T(mode === 'vfo' ? 40 : 62, y + 8, 'CT', { size: 8, fill: BLUE });
  if (b.dir) svg += T(mode === 'vfo' ? 54 : 76, y + 8, b.dir, { size: 9, fill: BLUE });
  if (b.bw === 'N') svg += T(W - 14, y + 8, 'N', { size: 8, fill: BLUE });
  const main7 = mode === 'mr' && b.name ? b.name : b.freq;
  // Fréquence en chiffres fins et penchés, comme l'afficheur de la radio
  svg += `<g transform="skewX(-8)">${T(14, y + 33, main7, { size: mode === 'mr' && b.name ? 20 : 26, family: mode === 'mr' && b.name ? 'Arial, sans-serif' : SEG, weight: 500 })}</g>`;
  if (!(mode === 'mr' && b.name)) svg += T(W - 6, y + 33, b.small ?? '', { size: 12, family: SEG, anchor: 'end' });
  svg += tag(4, y + 38, letter, RED);
  svg += T(W - 6, y + 47, 'SQL', { size: 8, fill: BLUE, anchor: 'end' });
  svg += '</g>';
  return svg;
}

function home(s) {
  return statusBar(s)
    + band(s.a, { y: 14, main: s.main === 'a', letter: 'A', mode: s.mode })
    + `<rect x="0" y="69" width="${W}" height="1" fill="#333"/>`
    + band(s.b, { y: 72, main: s.main === 'b', letter: 'B', mode: s.mode });
}

function menu(s) {
  const m = s.menu;
  let svg = `<rect width="${W}" height="16" fill="#1565c0"/>${T(W / 2, 12, m.title, { size: 10, anchor: 'middle' })}`;
  if (m.edit != null) {
    // Saisie d'une valeur
    svg += T(8, 40, m.items[m.sel], { size: 11, fill: BLUE });
    svg += `<rect x="6" y="50" width="${W - 12}" height="26" rx="3" fill="#111" stroke="${BLUE}"/>`;
    svg += T(12, 68, m.edit, { size: 16, family: 'Consolas, monospace' });
    svg += `<rect x="${13 + String(m.edit).length * 8.8}" y="54" width="1.6" height="18" fill="#ffd400" class="lcd-blink"/>`;
    svg += T(W / 2, 118, 'MENU : valider · EXIT : annuler', { size: 7.5, fill: '#888', anchor: 'middle', weight: 500 });
    return svg;
  }
  const first = Math.max(0, Math.min(m.sel - 2, m.items.length - 5));
  m.items.slice(first, first + 5).forEach((it, i) => {
    const idx = first + i;
    const y = 18 + i * 21;
    const sel = idx === m.sel;
    if (sel) svg += `<rect x="1" y="${y}" width="${W - 6}" height="20" rx="2" fill="#1e88e5"/>`;
    svg += T(5, y + 14, `${idx + 1}`, { size: 9, fill: sel ? '#fff' : '#888' });
    svg += T(22, y + 14, typeof it === 'string' ? it : it.label, { size: 11 });
    const value = m.values?.[idx];
    if (value) svg += T(W - 8, y + 14, value, { size: 9, fill: sel ? '#fff' : '#ffd400', anchor: 'end' });
  });
  return svg;
}

function popup(s) {
  return `${home(s)}<rect width="${W}" height="${H}" fill="rgba(0,0,0,.55)"/>
    <rect x="14" y="44" width="${W - 28}" height="40" rx="4" fill="#1565c0" stroke="#fff"/>
    ${T(W / 2, 68, s.popup, { size: 12, anchor: 'middle' })}`;
}

function screenSvg(s) {
  const body = s.off ? '' : s.view === 'menu' ? menu(s) : s.view === 'popup' ? popup(s) : home(s);
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="tft"><rect width="${W}" height="${H}" fill="#000"/>${body}</svg>`;
}

// ------------------------------------------------------------------ dessin (d'après photo, viewBox 0 0 300 880)
const KX = [46, 104, 162, 220];
const KY = [446, 488, 530, 572];
const k = (id, label, sub, c, r) => ({ id, label, sub, x: KX[c], y: KY[r], w: 50, h: 34 });
const KEYS = [
  k('MENU', 'MENU', '', 0, 0), k('▲', '︿', '', 1, 0), k('▼', '﹀', '', 2, 0), k('EXIT', 'EXIT', '', 3, 0),
  k('1', '1', '.?', 0, 1), k('2', '2', 'TXP', 1, 1), k('3', '3', 'SAVE', 2, 1), k('*', '✱', 'SCAN', 3, 1),
  k('4', '4', 'VOX', 0, 2), k('5', '5', 'WN', 1, 2), k('6', '6', 'ABR', 2, 2), k('0', '0', '␣', 3, 2),
  k('7', '7', 'TDR', 0, 3), k('8', '8', 'BEEP', 1, 3), k('9', '9', 'TOT', 2, 3), k('#', '#', '🔒', 3, 3),
  { id: 'PTT', label: 'PTT', x: 6, y: 150, w: 14, h: 96, side: true },
  { id: 'SK1', label: 'SK1', x: 8, y: 256, w: 12, h: 30, side: true },
  { id: 'SK2', label: 'SK2', x: 8, y: 294, w: 12, h: 30, side: true },
  { id: 'VOL', label: 'VOL', x: 54, y: 10, w: 56, h: 52, knob: true },
  { id: 'TK', label: 'TK', x: 186, y: 50, w: 22, h: 12, top: true },
];
const LCD = { x: 62, y: 264, w: 176, h: 141 };

const DEFS = `<defs>
  <linearGradient id="ar-body" x1="0" x2="1"><stop offset="0" stop-color="#46553a"/><stop offset=".07" stop-color="#6f8059"/>
    <stop offset=".25" stop-color="#66764f"/><stop offset=".75" stop-color="#63734d"/><stop offset=".93" stop-color="#6c7c55"/><stop offset="1" stop-color="#42502f"/></linearGradient>
  <linearGradient id="ar-batt" x1="0" x2="1"><stop offset="0" stop-color="#4a5936"/><stop offset=".08" stop-color="#6c7c55"/>
    <stop offset=".5" stop-color="#63734d"/><stop offset=".92" stop-color="#687851"/><stop offset="1" stop-color="#465532"/></linearGradient>
  <linearGradient id="ar-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3a4c"/><stop offset=".55" stop-color="#18222f"/><stop offset="1" stop-color="#0d141c"/></linearGradient>
  <linearGradient id="ar-knob" x1="0" x2="1"><stop offset="0" stop-color="#47563a"/><stop offset=".4" stop-color="#7d8f66"/><stop offset="1" stop-color="#47563a"/></linearGradient>
  <linearGradient id="ar-ant" x1="0" x2="1"><stop offset="0" stop-color="#050505"/><stop offset=".45" stop-color="#2e2e2e"/><stop offset="1" stop-color="#050505"/></linearGradient>
  <linearGradient id="ar-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".4" stop-color="#fff" stop-opacity=".02"/><stop offset=".41" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <filter id="ar-glow" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="1.6"/></filter>
</defs>`;

function keySvg(key) {
  if (key.knob) {
    // Bouton volume olive moleté
    const ridges = Array.from({ length: 11 }, (_, i) =>
      `<rect x="${key.x + 3 + i * 4.8}" y="${key.y + 6}" width="2.4" height="${key.h - 22}" fill="#33402a" opacity=".85"/>`).join('');
    return `<g data-key="VOL"><rect x="${key.x + 8}" y="${key.y + key.h - 16}" width="${key.w - 16}" height="16" fill="#4d5b3b" stroke="#36422a"/>
      <rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h - 12}" rx="10" fill="url(#ar-knob)" stroke="#36422a"/>${ridges}
      <ellipse cx="${key.x + key.w / 2}" cy="${key.y + 4}" rx="${key.w / 2 - 4}" ry="3.5" fill="#7d8f66"/>
      <text x="${key.x + key.w / 2}" y="${key.y - 2}" text-anchor="middle" class="rk-sub">VOL</text></g>`;
  }
  if (key.top) {
    return `<g data-key="TK"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="3" fill="#ff8f1f" stroke="#a5560c"/>
      <rect x="${key.x + 2}" y="${key.y + 1.5}" width="${key.w - 4}" height="3" rx="1.5" fill="#ffc07a"/>
      <text x="${key.x + key.w / 2}" y="${key.y - 3}" text-anchor="middle" class="rk-sub">TK</text></g>`;
  }
  if (key.side) {
    return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="4" fill="url(#ar-knob)" stroke="#36422a"/>
      ${key.id === 'PTT' ? Array.from({ length: 8 }, (_, i) => `<line x1="${key.x + 2}" y1="${key.y + 12 + i * 10}" x2="${key.x + key.w - 2}" y2="${key.y + 12 + i * 10}" stroke="#36422a" stroke-width="1.4"/>`).join('') : ''}
      <text transform="translate(${key.x + key.w + 9} ${key.y + key.h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(key.label)}</text></g>`;
  }
  // Touche rétroéclairée : liseré bleu clair lumineux (comme sur la photo)
  const word = key.label.length > 1;
  const cx = key.x + key.w / 2;
  const cy = key.y + key.h / 2;
  const sub = key.sub ? `<text x="${key.x + 34}" y="${key.y + 24}" text-anchor="middle" class="rk-fn" style="fill:#cfe9ff">${esc(key.sub)}</text>` : '';
  let label;
  if (key.id === '▲' || key.id === '▼') {
    label = `<path d="${key.id === '▲' ? `M${cx - 9} ${cy + 4} Q${cx} ${cy - 8} ${cx + 9} ${cy + 4}` : `M${cx - 9} ${cy - 4} Q${cx} ${cy + 8} ${cx + 9} ${cy - 4}`}" fill="none" stroke="#e8f6ff" stroke-width="2.4" stroke-linecap="round"/>`;
  } else {
    label = `<text x="${word ? cx : key.x + 15}" y="${key.y + (word ? 22 : 24)}" text-anchor="middle" class="${word ? 'rk-label' : 'rk-digit'}" style="fill:#e8f6ff">${esc(key.label)}</text>${word ? '' : sub}`;
  }
  return `<g data-key="${esc(key.id)}">
    <rect x="${key.x - 1}" y="${key.y - 1}" width="${key.w + 2}" height="${key.h + 2}" rx="13" fill="none" stroke="#8fd3ff" stroke-width="3" opacity=".55" filter="url(#ar-glow)"/>
    <rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="12" fill="url(#ar-key)" stroke="#a6dcff" stroke-width="1.8"/>
    <rect x="${key.x + 6}" y="${key.y + 3}" width="${key.w - 12}" height="${key.h / 2 - 5}" rx="6" fill="#fff" opacity=".07"/>
    ${label}</g>`;
}

function nested(screen) {
  return screenSvg(screen).replace('<svg ', `<svg x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" `);
}

function figure(screen) {
  // Grille du haut-parleur : fentes arrondies en creux, en losange (comme sur la photo)
  let grille = '';
  [[96, 3], [114, 4], [132, 5], [150, 5], [168, 5], [186, 5], [204, 4], [222, 3]].forEach(([y, n], r) => {
    for (let i = 0; i < n; i++) {
      const x = 150 - (n * 34) / 2 + i * 34 + 4;
      grille += `<rect x="${x}" y="${y + r}" width="26" height="9" rx="4.5" fill="#3c4930" stroke="#33402a" stroke-width=".8"/>
        <path d="M${x + 4} ${y + r + 8.4} h18" stroke="#7d8f66" stroke-width=".8"/>`;
    }
  });
  const laterales = [[44, 196], [244, 196], [44, 212], [244, 212]].map(([x, y]) =>
    `<rect x="${x}" y="${y}" width="14" height="7" rx="3.5" fill="#3c4930"/>`).join('');
  return `<svg viewBox="0 0 300 880" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="Baofeng AR-152">
    ${DEFS}
    <!-- Antenne (à droite) -->
    <path d="M216 0 h26 l4 66 h-34 z" fill="url(#ar-ant)"/>
    <rect x="206" y="52" width="48" height="14" rx="4" fill="#1a1a1a" stroke="#000"/>
    <!-- Corps vert olive -->
    <rect x="24" y="58" width="252" height="580" rx="30" fill="url(#ar-body)" stroke="#3f4a31" stroke-width="2"/>
    <path d="M40 64 h220" stroke="#879872" stroke-width="1.4" opacity=".7"/>
    ${grille}${laterales}
    <!-- Écran -->
    <rect x="${LCD.x - 12}" y="${LCD.y - 12}" width="${LCD.w + 24}" height="${LCD.h + 24}" rx="12" fill="#0b0b0b" stroke="#33402a" stroke-width="2"/>
    <g id="lcd-slot">${nested(screen)}</g>
    <rect x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" fill="url(#ar-glass)" pointer-events="none"/>
    ${KEYS.map(keySvg).join('')}
    <!-- Batterie -->
    <path d="M28 634 h244" stroke="#33402a" stroke-width="3"/>
    <rect x="30" y="638" width="240" height="236" rx="22" fill="url(#ar-batt)" stroke="#3f4a31" stroke-width="2"/>
    <path d="M44 652 h212" stroke="#879872" stroke-width="1.2" opacity=".6"/>
    <g id="rk-hl"></g>
  </svg>`;
}

// ------------------------------------------------------------------ état
const init = () => ({
  view: 'home', mode: 'vfo', main: 'a', icons: ['D', 'U'],
  a: { freq: '144.125', small: '00', ch: 1, name: '', power: 'H', bw: 'W', tone: '' },
  b: { freq: '430.125', small: '50', ch: 2, name: '', power: 'H', bw: 'W', tone: '' },
  menu: null, popup: null,
});
const mrInit = () => ({
  ...init(), mode: 'mr',
  a: { freq: '446.006', small: '25', ch: 1, name: 'PMR 1', power: 'L', bw: 'N', tone: '' },
  b: { freq: '446.018', small: '75', ch: 2, name: 'PMR 2', power: 'L', bw: 'N', tone: '' },
});
const model = { screen: (s) => JSON.parse(JSON.stringify(s)) };

function build(fn, initFn, p = {}) {
  const sc = scenario(model, initFn());
  fn(sc, p);
  return sc.build();
}
const withDefaults = (params, v = {}) => Object.fromEntries(params.map((x) => [x.id, v[x.id] ?? x.default]));

/** [MENU] + numéro du menu principal + [MENU] + numéro du sous-menu + [MENU] (raccourcis §7.2). */
function openItem(sc, mainNum, list, subNum, title) {
  const subDigits = String(subNum).split('');
  sc.step(`Appuyez sur MENU, tapez ${mainNum} (« ${MAIN[mainNum - 1]} ») puis MENU.`)
    .key('MENU', (x) => { x.view = 'menu'; x.menu = { title: 'Menu', items: MAIN, sel: 0 }; })
    .key(String(mainNum), (x) => { x.menu.sel = mainNum - 1; })
    .key('MENU', (x) => { x.menu = { title: MAIN[mainNum - 1], items: list, sel: 0 }; });
  sc.step(`Tapez ${subDigits.join(' ')} (« ${list[subNum - 1]} ») puis MENU pour le modifier.`);
  let typed = '';
  subDigits.forEach((d) => { typed += d; const n = Number(typed); sc.key(d, (x) => { x.menu.sel = Math.min(n, list.length) - 1; }); });
  sc.key('MENU', (x) => { x.menu.title = title ?? list[subNum - 1]; });
}

/** Choix d'une valeur dans une liste avec ▲ / ▼ puis MENU. */
function pickValue(sc, values, from, to) {
  const i0 = values.indexOf(from);
  const i1 = values.indexOf(to);
  const d = i1 - i0;
  sc.set((x) => { x.menu.items = values; x.menu.sel = i0; });
  sc.step(`${d ? `Appuyez ${Math.abs(d) > 1 ? `${Math.abs(d)} fois ` : ''}sur ${d > 0 ? '▼' : '▲'} jusqu'à « ${to} »,` : `« ${to} » est affiché :`} puis MENU pour enregistrer.`);
  if (d) sc.key(d > 0 ? '▼' : '▲', (x) => { x.menu.sel = i1; }, 'court', Math.abs(d));
}

/** Saisie au clavier d'une valeur (fréquence, tonalité, décalage, n° de canal) puis MENU. */
function typeValue(sc, digits, display, text) {
  sc.set((x) => { x.menu.edit = ''; });
  sc.step(text);
  let typed = '';
  digits.forEach((d, i) => {
    typed += d;
    const v = i === digits.length - 1 ? display : typed;
    sc.key(d, (x) => { x.menu.edit = v; });
  });
}

const confirm = (sc, apply, text = 'Appuyez sur MENU pour enregistrer.') =>
  sc.step(text).key('MENU', (x) => { apply?.(x); x.menu.edit = null; });
const exitMenu = (sc, text = 'Appuyez sur EXIT jusqu\'à revenir à l\'écran principal.') =>
  sc.step(text).key('EXIT', (x) => { x.view = 'home'; x.menu = null; }, 'court', 2);

/** Fréquence : 8 chiffres (MHz + 5 décimales), ex. 446.00625 → 4 4 6 0 0 6 2 5. */
const freqDigits = (f) => f.label.replace('.', '').split('');

function enterFreq(sc, f, prefix = '') {
  const d = freqDigits(f);
  sc.step(`${prefix}Tapez la fréquence en 8 chiffres : ${d.slice(0, 3).join(' ')} ${d.slice(3).join(' ')} (${f.label} MHz).`);
  let typed = '';
  d.forEach((c, i) => {
    typed += c;
    const shown = typed.length > 3 ? `${typed.slice(0, 3)}.${typed.slice(3, 6)}` : typed;
    sc.key(c, (x) => {
      const b = x[x.main];
      if (i === d.length - 1) { b.freq = f.main; b.small = f.small || '00'; } else { b.freq = shown; b.small = typed.slice(6); }
    });
  });
}

const P = {
  freq: (id, label, def) => ({ id, type: 'freq', label, default: def }),
  ch: (def = 10) => ({ id: 'ch', type: 'channel', label: 'Numéro de canal (1-100)', default: def }),
  tone: (def = '88.5') => ({ id: 'tone', type: 'tone', label: 'CTCSS', default: def }),
  sel: (id, label, options, def) => ({ id, type: 'select', label, options, default: def }),
};

// ------------------------------------------------------------------ procédures
export const ACTIONS = [
  {
    id: 'allumer', groupe: 'Bases', titre: 'Allumer et régler le volume',
    steps: () => build((sc) => {
      sc.set((x) => { x.off = true; });
      sc.step('Tournez le bouton VOLUME (sur le dessus, à gauche) jusqu\'au « clic » : double bip, puis la fréquence ou le canal s\'affiche.')
        .key('VOL', (x) => { x.off = false; }, 'tourner');
      sc.step('Pour régler le volume sur le souffle : maintenez SK2 (moniteur) et tournez VOLUME. Relâchez SK2.').key('SK2', () => {}, 'long');
    }, init),
  },
  {
    id: 'vfomr', groupe: 'Bases', titre: 'Mode Fréquence (VFO) ↔ Canal (MR)',
    steps: () => build((sc) => {
      sc.step('Appui LONG sur MENU : passage en mode Canal (numéro « CH-001 » affiché).').key('MENU', (x) => { Object.assign(x, mrInit()); }, 'long');
      sc.step('Nouvel appui long sur MENU : retour au mode Fréquence (« VFO »).').key('MENU', (x) => { x.mode = 'vfo'; x.a.name = ''; x.b.name = ''; }, 'long');
    }, init),
  },
  {
    id: 'ab', groupe: 'Bases', titre: 'Bande principale A / B',
    note: 'La bande principale est affichée en clair, l\'autre est atténuée.',
    steps: () => build((sc) => {
      sc.step('Appui court sur EXIT : la bande B devient principale.').key('EXIT', (x) => { x.main = 'b'; });
      sc.step('Nouvel appui court sur EXIT : retour sur la bande A.').key('EXIT', (x) => { x.main = 'a'; });
    }, init),
  },
  {
    id: 'canal', groupe: 'Bases', titre: 'Changer de canal',
    params: [P.ch(12)],
    steps: (v) => build((sc, p) => {
      sc.step('En mode Canal : ▲ / ▼ = canal suivant / précédent.').key('▼', (x) => { x.a.ch = 2; x.a.name = 'PMR 2'; });
      const d = String(p.ch).padStart(3, '0').split('');
      sc.step(`Accès direct : tapez le numéro sur 3 chiffres : ${d.join(' ')}.`);
      d.forEach((c, i) => sc.key(c, (x) => { if (i === 2) { x.a.ch = Number(p.ch); x.a.name = `CANAL ${Number(p.ch)}`; } }));
    }, mrInit, withDefaults([P.ch(12)], v)),
  },
  {
    id: 'bank', groupe: 'Bases', titre: 'Changer de banque (BANK)',
    note: '10 banques de 100 canaux. Le nom de la banque s\'affiche en bas de l\'écran.',
    params: [P.sel('bank', 'Banque', BANKS, 'BANK 2')],
    steps: (v) => build((sc, p) => {
      sc.step('Appuyez sur MENU puis 1 (« Bank ») et MENU.')
        .key('MENU', (x) => { x.view = 'menu'; x.menu = { title: 'Menu', items: MAIN, sel: 0 }; })
        .key('1', () => {})
        .key('MENU', (x) => { x.menu = { title: 'Bank', items: BANKS, sel: 0 }; });
      pickValue(sc, BANKS, 'BANK 1', p.bank);
      sc.key('MENU', (x) => { x.view = 'home'; x.menu = null; x.a.ch = 1; x.a.name = `${p.bank} CH1`; });
    }, mrInit, withDefaults([P.sel('bank', '', BANKS, 'BANK 2')], v)),
  },
  {
    id: 'verrou', groupe: 'Bases', titre: 'Verrouiller / déverrouiller le clavier',
    steps: () => build((sc) => {
      sc.step('Maintenez # environ 2 secondes : le clavier se verrouille (icône verrou). Les touches latérales restent actives.')
        .key('#', (x) => { x.icons.push('🔒'); }, 'long');
      sc.step('Pour déverrouiller : maintenez de nouveau # 2 secondes.').key('#', (x) => { x.icons = x.icons.filter((i) => i !== '🔒'); }, 'long');
    }, init),
  },
  {
    id: 'scan', groupe: 'Bases', titre: 'Scanner / inverser émission-réception',
    steps: () => build((sc) => {
      sc.step('Maintenez ✱ SCAN environ 2 secondes : le scan démarre (VFO = au pas réglé ; Canal = canaux mémorisés). ▲ / ▼ changent le sens.')
        .key('*', (x) => { x.a.freq = '144.150'; }, 'long');
      sc.step('Appuyez sur une touche (ex. EXIT) pour arrêter.').key('EXIT', () => {});
      sc.step('Appui COURT sur ✱ (sur un canal relais) : inversion émission / réception ; second appui : talkaround (émission = réception).').key('*', () => {});
    }, init),
  },
  {
    id: 'touches', groupe: 'Bases', titre: 'Lampe, moniteur, radio FM, recherche, alarme',
    note: 'Touches latérales et touche orange TK sur le dessus.',
    steps: () => build((sc) => {
      sc.step('SK2 appui court : lampe ; 2e appui : stroboscope ; 3e appui : éteinte. SK2 appui long : moniteur.').key('SK2', () => {});
      sc.step('SK1 appui court : radio FM (65-108 MHz), nouvel appui pour quitter. SK1 appui long : puissance haute / basse.').key('SK1', () => {});
      sc.step('TK (orange, sur le dessus) appui court : recherche de fréquence (« SEARCH… ») ; MENU enregistre la fréquence et le CTCSS trouvés.').key('TK', () => {});
      sc.step('⚠ TK appui long (3 s) = alarme d\'urgence (sirène + lampe clignotante). Appui court sur TK pour l\'arrêter.');
    }, init),
  },

  // ---------------------------------------------------------------- Fréquences et canaux
  {
    id: 'frequence', groupe: 'Fréquences et canaux', titre: 'Saisir une fréquence (VFO)',
    params: [P.freq('freq', 'Fréquence', '446.00625')],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      sc.step('En mode Fréquence (« VFO » affiché) ; sinon appui long sur MENU.');
      enterFreq(sc, f);
    }, init, withDefaults([P.freq('freq', '', '446.00625')], v)),
  },
  {
    id: 'pas', groupe: 'Fréquences et canaux', titre: 'Régler le pas (Step)',
    params: [P.sel('step', 'Pas', STEPS, '6.25K')],
    steps: (v) => build((sc, p) => {
      openItem(sc, 4, RADIO_SET, 1);
      pickValue(sc, STEPS, '12.5K', p.step);
      confirm(sc, null, 'MENU : enregistré.');
      exitMenu(sc);
    }, init, withDefaults([P.sel('step', '', STEPS, '6.25K')], v)),
  },
  {
    id: 'ctcss', groupe: 'Fréquences et canaux', titre: 'Régler un CTCSS (réception et émission)',
    note: 'En mode Fréquence, puis enregistrer le canal (CH_Memory).',
    params: [P.tone('88.5')],
    steps: (v) => build((sc, p) => {
      const digits = p.tone.split('');
      openItem(sc, 7, CHANNEL, 4);
      typeValue(sc, digits.filter((c) => c !== '.'), p.tone, `Tapez ${p.tone} (${digits.filter((c) => c !== '.').join(' ')}).`);
      confirm(sc);
      sc.step('Même chose pour l\'émission : MENU, 7, MENU, 6 (« TX CTCSS »), MENU.')
        .key('MENU', (x) => { x.menu = { title: 'Menu', items: MAIN, sel: 6 }; })
        .key('7', () => {})
        .key('MENU', (x) => { x.menu = { title: MAIN[6], items: CHANNEL, sel: 0 }; })
        .key('6', (x) => { x.menu.sel = 5; })
        .key('MENU', (x) => { x.menu.title = 'TX CTCSS'; });
      typeValue(sc, digits.filter((c) => c !== '.'), p.tone, `Tapez ${p.tone}.`);
      confirm(sc, (x) => { x.a.tone = p.tone; });
      exitMenu(sc, 'EXIT jusqu\'à l\'écran principal : « CT » s\'affiche sur la bande.');
    }, init, withDefaults([P.tone('88.5')], v)),
  },
  {
    id: 'memoire', groupe: 'Fréquences et canaux', titre: '★ Enregistrer un canal (fréquence + CTCSS)',
    note: 'Séquence du manuel (§6.3) : supprimer l\'ancien contenu du canal, régler les tonalités, saisir la fréquence, enregistrer.',
    params: [P.freq('freq', 'Fréquence', '446.00625'), P.ch(10), P.tone('OFF')],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      const n = String(p.ch).split('');
      sc.step('Appui long sur MENU si besoin : mode Fréquence (« VFO » affiché).');
      openItem(sc, 7, CHANNEL, 16);
      typeValue(sc, n, `CH${String(p.ch).padStart(3, '0')}`, `1. Libérez le canal : tapez ${n.join(' ')} (canal ${p.ch}).`);
      confirm(sc, null, 'MENU : l\'ancien contenu du canal est effacé.');
      if (p.tone !== 'OFF') {
        exitMenu(sc, 'EXIT.');
        openItem(sc, 7, CHANNEL, 4);
        typeValue(sc, p.tone.replace('.', '').split(''), p.tone, `2. CTCSS de réception : tapez ${p.tone}.`);
        confirm(sc);
        exitMenu(sc, 'EXIT.');
        openItem(sc, 7, CHANNEL, 6);
        typeValue(sc, p.tone.replace('.', '').split(''), p.tone, `CTCSS d'émission : tapez ${p.tone}.`);
        confirm(sc, (x) => { x.a.tone = p.tone; });
      }
      exitMenu(sc, 'EXIT jusqu\'à l\'écran principal.');
      enterFreq(sc, f, '3. ');
      openItem(sc, 7, CHANNEL, 15);
      typeValue(sc, n, `CH${String(p.ch).padStart(3, '0')}`, `4. Enregistrez dans le canal : tapez ${n.join(' ')}.`);
      confirm(sc, null, 'MENU : « canal ajouté ».');
      exitMenu(sc, 'EXIT.');
      sc.step(`Appui long sur MENU : mode Canal, le canal ${p.ch} s'affiche.`)
        .key('MENU', (x) => { x.mode = 'mr'; x.a.ch = Number(p.ch); x.a.name = ''; }, 'long');
    }, init, withDefaults([P.freq('freq', '', '446.00625'), P.ch(10), P.tone('OFF')], v)),
  },
  {
    id: 'relais', groupe: 'Fréquences et canaux', titre: 'Relais : émission ≠ réception (offset)',
    note: 'Le décalage (sens + / - et valeur) est calculé à partir des fréquences de réception et d\'émission.',
    params: [P.freq('rx', 'Fréquence de RÉCEPTION', '432.550'), P.freq('tx', 'Fréquence d\'ÉMISSION', '437.550')],
    steps: (v) => build((sc, p) => {
      const o = offset(p.rx, p.tx);
      sc.step(`Réception ${o.rx.label} → émission ${o.tx.label} : décalage ${o.dir} ${o.display} MHz. Mode Fréquence (VFO).`);
      enterFreq(sc, o.rx, 'Fréquence de réception : ');
      const dig = o.display.replace('.', '').split('');
      openItem(sc, 7, CHANNEL, 13);
      typeValue(sc, dig, o.display, `Valeur du décalage : tapez ${dig.join(' ')} (${o.display} MHz).`);
      confirm(sc);
      sc.step('Sens du décalage : MENU, 7, MENU, 1 4 (« Direction »), MENU.')
        .key('MENU', (x) => { x.menu = { title: 'Menu', items: MAIN, sel: 6 }; })
        .key('7', () => {})
        .key('MENU', (x) => { x.menu = { title: MAIN[6], items: CHANNEL, sel: 0 }; })
        .key('1', (x) => { x.menu.sel = 0; }).key('4', (x) => { x.menu.sel = 13; })
        .key('MENU', (x) => { x.menu.title = 'Direction'; });
      const DIR = ['None', 'Plus', 'Minus'];
      pickValue(sc, DIR, 'None', o.dir === '+' ? 'Plus' : o.dir === '-' ? 'Minus' : 'None');
      sc.key('MENU', (x) => { x.a.dir = o.dir === 'OFF' ? '' : o.dir; x.menu.items = CHANNEL; });
      exitMenu(sc, `EXIT : « ${o.dir} » s'affiche ; en émission, la radio passe sur ${o.tx.label}.`);
    }, init, withDefaults([P.freq('rx', '', '432.550'), P.freq('tx', '', '437.550')], v)),
  },

  // ---------------------------------------------------------------- Réglages
  {
    id: 'sql', groupe: 'Réglages', titre: 'Squelch',
    note: 'OFF = squelch ouvert (souffle permanent), LEVEL5 = le plus fermé.',
    params: [P.sel('level', 'Niveau', SQUELCH, 'LEVEL3')],
    steps: (v) => build((sc, p) => {
      openItem(sc, 4, RADIO_SET, 2);
      pickValue(sc, SQUELCH, 'LEVEL1', p.level);
      confirm(sc, null, 'MENU : enregistré.');
      exitMenu(sc);
    }, init, withDefaults([P.sel('level', '', SQUELCH, 'LEVEL3')], v)),
  },
  {
    id: 'puissance', groupe: 'Réglages', titre: 'Puissance d\'émission',
    params: [P.sel('power', 'Puissance', ['High', 'Middle', 'Low'], 'Low')],
    steps: (v) => build((sc, p) => {
      sc.step('Raccourci : SK1 appui long = puissance haute / basse.').key('SK1', (x) => { x.a.power = 'L'; }, 'long');
      openItem(sc, 7, CHANNEL, 8);
      pickValue(sc, ['High', 'Middle', 'Low'], 'High', p.power);
      confirm(sc, (x) => { x.a.power = p.power[0]; }, 'MENU : enregistré.');
      exitMenu(sc);
    }, init, withDefaults([P.sel('power', '', [], 'Low')], v)),
  },
  {
    id: 'bande', groupe: 'Réglages', titre: 'Bande étroite (PMR446) / large',
    steps: () => build((sc) => {
      openItem(sc, 7, CHANNEL, 9);
      pickValue(sc, ['Wide', 'Narrow'], 'Wide', 'Narrow');
      confirm(sc, (x) => { x.a.bw = 'N'; }, 'MENU : enregistré.');
      exitMenu(sc, 'EXIT : « N » s\'affiche sur la bande.');
    }, init),
  },
  {
    id: 'dw', groupe: 'Réglages', titre: 'Double veille A + B (Dual Watch)',
    steps: () => build((sc) => {
      openItem(sc, 4, RADIO_SET, 15);
      pickValue(sc, ['OFF', 'ON'], 'OFF', 'ON');
      confirm(sc, (x) => { x.icons.push('DW'); }, 'MENU : enregistré.');
      exitMenu(sc, 'EXIT : l\'icône de double veille s\'affiche en haut.');
    }, init),
  },
  {
    id: 'discret', groupe: 'Réglages', titre: 'Mode discret : bips et voix',
    steps: () => build((sc) => {
      openItem(sc, 4, RADIO_SET, 12);
      pickValue(sc, ['OFF', 'ON'], 'ON', 'OFF');
      confirm(sc, null, 'MENU : bip des touches coupé.');
      exitMenu(sc, 'EXIT.');
      openItem(sc, 4, RADIO_SET, 9);
      pickValue(sc, ['OFF', 'ON'], 'ON', 'OFF');
      confirm(sc, null, 'MENU : annonces vocales coupées.');
      exitMenu(sc);
    }, init),
  },
];

export const AR152 = {
  id: 'ar152',
  marque: 'Baofeng',
  nom: 'AR-152',
  description: 'Bibande analogique format PRC-152, écran couleur, 1000 canaux en 10 banques.',
  keys: KEYS,
  actions: ACTIONS,
  figure,
  nested,
  ratio: '300 / 880',
  avertissement: 'Le manuel numérote différemment le menu « canal » selon les pages : vérifiez le nom affiché (ex. « RX CTCSS ») avant de valider. '
    + 'Émettre en PMR446 sans licence n\'est autorisé qu\'avec un poste PMR446 homologué (0,5 W, antenne fixe).',
};
