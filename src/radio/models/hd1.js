// Ailunce HD1 : portatif DMR (Tier II) + analogique, bibande VHF 136-174 / UHF 400-480 MHz, 3000 canaux, 256 zones.
// Source : « HD1 English Manual » (Ailunce) : vue de la radio (p. 10-11), opérations de base (p. 17-21),
// menu (p. 22), raccourcis (p. 35-37), tableaux « Main Set » (p. 38) et « Channel Setting » (p. 45),
// détail de chaque réglage (p. 39-52). Écran : d'après une photo de l'appareil.
// ⚠ Non précisé par le manuel : ordre des entrées du menu principal (Zone, Main Set, Channel Setting…),
// passage en mode fréquence (VFO), nombre de chiffres d'une fréquence, verrouillage par appui long sur #.
import { scenario } from '../builder.js';
import { analyse, offset, CTCSS } from '../freq.js';

// ------------------------------------------------------------------ menus (p. 38 et 45)
export const MAIN_SET = ['Squelch', 'Save', 'Voice', 'Vox Delay', 'Hang Up', 'Tx Channel', 'Key Define', 'Backlight', 'Beep',
  'Key Lock', 'CH-Mode', 'Scan Mode', 'Save Ch', 'Delete Ch', 'Roger', 'Time', 'Voice Tail'];
export const CH_SET = ['Zone', 'Step', 'Power', 'Vox', 'Vox Level', 'W/N', 'TOT', 'C-CDC', 'R-CDC', 'T-CDC', 'Ch.Name', 'Busy Lock',
  'Shift Up', 'Shift Freq', 'Color Code', 'Encrypt Type', 'Encrypt No', 'DMR Mode', 'DMR Slot', 'Promiscuous', 'RadioID',
  'Contacts', 'Rx List'];
const TOP = ['Contacts', 'Message', 'Call Log', 'Zone', 'Radio', 'Radio ID', 'Main Set', 'Channel Setting', 'Version'];
const SQL = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const POWERS = ['Low', 'Middle', 'High'];
const STEPS = ['2.5K', '5K', '6.25K', '10K', '12.5K', '25K'];
const LIGHT = ['Cont', 'Auto', '1S', '2S', '3S', '5S', '10S', '20S'];

// ------------------------------------------------------------------ écran couleur 160 × 128 (d'après la photo)
const W = 160;
const H = 128;
const BLUE = '#1f5fd8';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (x, y, t, { size = 11, fill = '#111', weight = 700, anchor = 'start' } = {}) =>
  `<text x="${x}" y="${y}" font-family="Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(t)}</text>`;

function statusBar(s) {
  let b = `<rect width="${W}" height="13" fill="#e9eef7"/>`;
  b += [0, 1, 2, 3].map((i) => `<rect x="${3 + i * 3}" y="${10 - i * 2}" width="2" height="${2 + i * 2}" fill="#333"/>`).join('');
  b += T(20, 10, s.digital ? 'D' : 'A', { size: 9, fill: s.digital ? '#c22' : '#1a7a1a' });
  if (s.dw) b += T(32, 10, 'DW', { size: 9, fill: BLUE });
  if (s.lock) b += T(52, 10, '🔒', { size: 8 });
  if (s.scan) b += T(66, 10, 'SCAN', { size: 9, fill: '#c22' });
  b += T(W - 30, 10, s.power[0], { size: 9, fill: '#333' });
  b += `<rect x="${W - 20}" y="3" width="15" height="7" fill="none" stroke="#333"/><rect x="${W - 18}" y="5" width="11" height="3" fill="#2a2"/>`;
  return b;
}

const band = (s, k, y, active) => {
  const b = s[k];
  return `${active ? `<rect x="2" y="${y - 13}" width="${W - 4}" height="34" rx="2" fill="#dfe8fb"/>` : ''}`
    + T(5, y, k.toUpperCase(), { size: 9, fill: active ? BLUE : '#777' })
    + T(18, y, s.vfo ? 'VFO' : `${b.zone}  CH-${String(b.ch).padStart(4, '0')}`, { size: 9, fill: '#555' })
    + T(W - 5, y, `${b.tone !== 'OFF' ? `CT ${b.tone}` : ''}${b.shift ? `  ${b.shift}` : ''}`, { size: 8, fill: '#c22', anchor: 'end' })
    + T(W / 2, y + 17, s.typed && active ? s.typed : b.freq, { size: 17, anchor: 'middle', fill: active ? '#111' : '#666' });
};

export function screenSvg(s) {
  let b = '';
  if (!s.off) {
    if (s.menu) {
      const m = s.menu;
      b += `<rect width="${W}" height="20" fill="${BLUE}"/>` + T(W / 2, 15, m.title, { size: 12, fill: '#fff', anchor: 'middle' });
      if (m.value != null) {
        b += T(W / 2, 52, m.item, { size: 12, fill: '#c22', anchor: 'middle' });
        b += `<rect x="20" y="62" width="${W - 40}" height="24" rx="3" fill="#dfe8fb" stroke="${BLUE}"/>`
          + T(W / 2, 79, m.value, { size: 14, anchor: 'middle' });
      } else {
        const start = Math.max(0, Math.min(m.i - 1, m.items.length - 4));
        m.items.slice(start, start + 4).forEach((it, k) => {
          const i = start + k;
          const y = 22 + k * 20;
          if (i === m.i) b += `<rect x="0" y="${y}" width="${W}" height="20" fill="#c9d8f7"/>`;
          b += T(6, y + 14, `${String(i + 1).padStart(2, '0')} ${it}`, { size: 11, fill: i === m.i ? '#c22' : '#222' });
        });
      }
      b += `<rect y="${H - 20}" width="${W}" height="20" fill="${BLUE}"/>`
        + T(6, H - 5, 'Confirm', { size: 12, fill: '#fff' }) + T(W - 6, H - 5, 'Back', { size: 12, fill: '#fff', anchor: 'end' });
    } else {
      b += statusBar(s);
      if (s.dw) {
        b += band(s, 'a', 30, s.main === 'a') + band(s, 'b', 74, s.main === 'b');
      } else {
        const k = s.main;
        b += band(s, k, 40, true);
        b += T(W / 2, 96, s[k].name, { size: 11, fill: '#555', anchor: 'middle' });
        b += T(W / 2, 118, s.msg ?? '12:00', { size: s.msg ? 11 : 13, fill: s.msg ? '#c22' : '#333', anchor: 'middle' });
      }
      if (s.dw && s.msg) b += T(W / 2, 122, s.msg, { size: 10, fill: '#c22', anchor: 'middle' });
    }
  }
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" fill="${s.off ? '#0b0d12' : '#fbfcff'}"/>${b}</svg>`;
}

// ------------------------------------------------------------------ dessin (viewBox 0 0 300 740)
const KX = [51, 104, 157, 210];
const KY = [406, 450, 494, 538];
const kk = (id, label, sub, c, r) => ({ id, label, sub, x: KX[c], y: KY[r], w: 46, h: 34 });
export const KEYS = [
  kk('MENU', 'MENU', '', 0, 0), kk('▲', '▲', '', 1, 0), kk('▼', '▼', '', 2, 0), kk('EXIT', 'EXIT', '', 3, 0),
  kk('1', '1', '|<', 0, 1), kk('2', '2', 'ABC', 1, 1), kk('3', '3', 'DEF', 2, 1), kk('*', '*', 'SCAN', 3, 1),
  kk('4', '4', 'GHI', 0, 2), kk('5', '5', 'JKL', 1, 2), kk('6', '6', 'MNO', 2, 2), kk('0', '0', '⏎', 3, 2),
  kk('7', '7', 'PQRS', 0, 3), kk('8', '8', 'TUV', 1, 3), kk('9', '9', 'WXYZ', 2, 3), kk('#', '#', 'LOCK', 3, 3),
  { id: 'PTT', label: 'PTT', x: 16, y: 210, w: 16, h: 74, side: true },
  { id: 'SK1', label: 'SK1', x: 16, y: 292, w: 16, h: 28, side: true },
  { id: 'SK2', label: 'SK2', x: 16, y: 326, w: 16, h: 28, side: true },
  { id: 'CHK', label: 'CH', x: 112, y: 46, w: 34, h: 52, knob: 'ch' },
  { id: 'VOL', label: 'VOL', x: 166, y: 62, w: 40, h: 40, knob: 'vol' },
];
const LCD = { x: 70, y: 250, w: 160, h: 128 };

const DEFS = `<defs>
  <linearGradient id="hd1-body" x1="0" x2="1"><stop offset="0" stop-color="#050505"/><stop offset=".05" stop-color="#2b2b2b"/>
    <stop offset=".14" stop-color="#191919"/><stop offset=".86" stop-color="#191919"/><stop offset=".95" stop-color="#2b2b2b"/><stop offset="1" stop-color="#050505"/></linearGradient>
  <linearGradient id="hd1-face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e1e1e"/><stop offset="1" stop-color="#121212"/></linearGradient>
  <linearGradient id="hd1-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a3a"/><stop offset=".5" stop-color="#1e1e1e"/><stop offset="1" stop-color="#0c0c0c"/></linearGradient>
  <linearGradient id="hd1-knob" x1="0" x2="1"><stop offset="0" stop-color="#050505"/><stop offset=".35" stop-color="#3d3d3d"/><stop offset=".55" stop-color="#262626"/><stop offset="1" stop-color="#050505"/></linearGradient>
  <linearGradient id="hd1-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".45" stop-color="#fff" stop-opacity=".02"/><stop offset=".46" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>`;

function keySvg(k) {
  if (k.knob) {
    const ch = k.knob === 'ch';
    const top = k.h - 16;
    const n = ch ? 8 : 9;
    const ridges = Array.from({ length: n }, (_, i) =>
      `<rect x="${k.x + 2 + i * (k.w - 4) / n}" y="${k.y + 5}" width="${(k.w - 4) / n * 0.45}" height="${top - 8}" rx="1" fill="#000" opacity=".75"/>`).join('');
    return `<g data-key="${k.id}">
      <rect x="${k.x + 5}" y="${k.y + top}" width="${k.w - 10}" height="16" fill="#121212" stroke="#000"/>
      ${ch ? `<rect x="${k.x + 3}" y="${k.y + top + 2}" width="${k.w - 6}" height="5" rx="1" fill="#2d7df5"/>` : ''}
      <rect x="${k.x}" y="${k.y}" width="${k.w}" height="${top}" rx="6" fill="url(#hd1-knob)" stroke="#000"/>${ridges}
      <ellipse cx="${k.x + k.w / 2}" cy="${k.y + 3}" rx="${k.w / 2 - 2}" ry="3.5" fill="#333" stroke="#111"/></g>`;
  }
  if (k.side) {
    return `<g data-key="${k.id}"><rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="5" fill="url(#hd1-knob)" stroke="#000"/>
      ${k.id === 'PTT' ? Array.from({ length: 6 }, (_, i) => `<line x1="${k.x + 3}" y1="${k.y + 10 + i * 10}" x2="${k.x + k.w - 2}" y2="${k.y + 10 + i * 10}" stroke="#000" stroke-width="1.6"/>`).join('') : ''}
      <text transform="translate(${k.x + k.w + 9} ${k.y + k.h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(k.label)}</text></g>`;
  }
  const word = k.label.length > 1;
  const cy = k.y + k.h / 2;
  let txt;
  if (k.id === '▲' || k.id === '▼') {
    const cx = k.x + k.w / 2;
    txt = `<path d="${k.id === '▲' ? `M${cx - 8} ${cy + 5} L${cx} ${cy - 5} L${cx + 8} ${cy + 5} Z` : `M${cx - 8} ${cy - 5} L${cx} ${cy + 5} L${cx + 8} ${cy - 5} Z`}" fill="#f2f2f2"/>`;
  } else if (word) {
    txt = `<text x="${k.x + k.w / 2}" y="${cy + 4.5}" text-anchor="middle" style="font: 700 12px Arial; fill: ${k.id === 'EXIT' ? '#ff4b4b' : '#f2f2f2'}">${esc(k.label)}</text>`;
  } else {
    txt = `<text x="${k.x + 14}" y="${cy + 6}" text-anchor="middle" style="font: 700 17px Arial; fill: #f2f2f2">${esc(k.label)}</text>
      ${k.sub ? `<text x="${k.x + 34}" y="${cy + 4}" text-anchor="middle" style="font: 700 ${k.sub.length > 3 ? 8 : 9}px Arial; fill: #cfcfcf">${esc(k.sub)}</text>` : ''}`;
  }
  return `<g data-key="${esc(k.id)}"><rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="9" fill="#000"/>
    <rect x="${k.x + 1}" y="${k.y + .5}" width="${k.w - 2}" height="${k.h - 2}" rx="8.5" fill="url(#hd1-key)" stroke="#4a4a4a" stroke-width=".8"/>
    <rect x="${k.x + 5}" y="${k.y + 2}" width="${k.w - 10}" height="${k.h / 2 - 4}" rx="6" fill="#fff" opacity=".07"/>${txt}</g>`;
}

function nested(screen) {
  return screenSvg(screen).replace('<svg ', `<svg x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" `);
}

function figure(screen) {
  const fente = (y) => `<path d="M76 ${y} h148 l8 10 l-8 10 h-148 l-8 -10 z" fill="#232323" stroke="#3a3a3a" stroke-width="1.2"/>
    <path d="M82 ${y + 4} h136 l5 6 l-5 6 h-136 l-5 -6 z" fill="#030303"/>`;
  const stries = (x, y0, y1) => Array.from({ length: Math.floor((y1 - y0) / 7) }, (_, i) =>
    `<line x1="${x}" y1="${y0 + i * 7}" x2="${x + 7}" y2="${y0 + i * 7}" stroke="#050505" stroke-width="2"/>`).join('');
  return `<svg viewBox="0 0 300 740" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="Ailunce HD1">
    ${DEFS}
    <!-- Antenne et embase -->
    <path d="M74 0 h20 q4 0 4 4 l2 88 h-32 l2 -88 q0 -4 4 -4 z" fill="url(#hd1-knob)"/>
    <rect x="62" y="90" width="46" height="14" rx="4" fill="url(#hd1-knob)" stroke="#000"/>
    <rect x="108" y="94" width="110" height="10" rx="3" fill="#111" stroke="#000"/>
    <!-- Corps -->
    <rect x="34" y="100" width="232" height="520" rx="22" fill="url(#hd1-body)" stroke="#000" stroke-width="2"/>
    ${stries(36, 160, 390)}${stries(257, 160, 390)}
    <rect x="44" y="108" width="212" height="500" rx="16" fill="url(#hd1-face)" stroke="#2c2c2c" stroke-width="1.2"/>
    <!-- Logo -->
    <text x="150" y="146" text-anchor="middle" style="font: 700 24px Arial, sans-serif; fill: #f6f6f6; letter-spacing: .5px">Ailunce</text>
    <!-- Haut-parleur -->
    <rect x="58" y="164" width="184" height="72" rx="12" fill="#101010" stroke="#262626"/>
    ${fente(174)}${fente(206)}
    <!-- Écran -->
    <rect x="${LCD.x - 12}" y="${LCD.y - 10}" width="${LCD.w + 24}" height="${LCD.h + 24}" rx="9" fill="#060606" stroke="#3a3a3a" stroke-width="1.2"/>
    <rect x="${LCD.x - 2}" y="${LCD.y - 2}" width="${LCD.w + 4}" height="${LCD.h + 4}" fill="#1a1d24"/>
    <g id="lcd-slot">${nested(screen)}</g>
    <rect x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" fill="url(#hd1-glass)" pointer-events="none"/>
    <!-- Clavier -->
    <rect x="45" y="398" width="216" height="182" rx="12" fill="#090909" stroke="#2a2a2a"/>
    ${KEYS.map(keySvg).join('')}
    <!-- Batterie -->
    <path d="M36 592 h228" stroke="#000" stroke-width="2.5"/><path d="M36 594 h228" stroke="#2e2e2e"/>
    <rect x="40" y="600" width="220" height="130" rx="14" fill="url(#hd1-body)" stroke="#000"/>
    <rect x="110" y="700" width="80" height="10" rx="5" fill="#0a0a0a" stroke="#2c2c2c"/>
    <g id="rk-hl"></g>
  </svg>`;
}

// ------------------------------------------------------------------ état et outils
const bandInit = (freq, ch, name) => ({ freq, ch, zone: 'Zone1', name, tone: 'OFF', shift: '' });
const init = () => ({
  off: false, digital: false, dw: true, main: 'a', lock: false, scan: false, vfo: false, power: 'High',
  a: bandInit('446.00625', 1, 'PMR 1'), b: bandInit('145.50000', 2, 'VHF 2'),
  typed: null, menu: null, msg: null,
});
const vfoInit = () => ({ ...init(), vfo: true });
const model = { screen: (s) => JSON.parse(JSON.stringify(s)) };
function build(fn, initFn, p = {}) {
  const sc = scenario(model, initFn());
  fn(sc, p);
  return sc.build();
}
const withDefaults = (params, v = {}) => Object.fromEntries(params.map((x) => [x.id, v[x.id] ?? x.default]));
const cur = (x) => x[x.main];
const P = {
  freq: (id, label, def) => ({ id, type: 'freq', label, default: def }),
  tone: (def = '88.5') => ({ id: 'tone', type: 'tone', label: 'CTCSS', default: def }),
  sel: (id, label, options, def) => ({ id, type: 'select', label, options, default: def }),
  ch: (def) => ({ id: 'ch', type: 'channel', label: 'Numéro de canal', default: def }),
};

/** MENU, puis ▲ / ▼ jusqu'à l'entrée du menu principal (ordre non donné par le manuel), MENU. */
function openTop(sc, name, title) {
  sc.step(`MENU : menu principal. ▲ / ▼ jusqu'à « ${name} », puis MENU.`)
    .key('MENU', (x) => { x.menu = { title: 'Menu', items: TOP, i: 0 }; })
    .key('▼', (x) => { x.menu.i = TOP.indexOf(name); })
    .key('MENU', (x) => { x.menu = { title: title ?? name, items: [], i: 0 }; });
}

/** Sous-menu de liste connue (Main Set / Channel Setting) : ▼ jusqu'au n° voulu, MENU. */
function goItem(sc, items, n) {
  sc.set((x) => { x.menu.items = items; x.menu.i = 0; });
  sc.step(`${n > 1 ? `▼ ${n - 1} fois jusqu'à « ${String(n).padStart(2, '0')} ${items[n - 1]} »` : `« 01 ${items[0]} » est surligné`}, puis MENU.`);
  if (n > 1) sc.key('▼', (x) => { x.menu.i = n - 1; }, 'court', n - 1);
  sc.key('MENU', (x) => { x.menu.item = items[n - 1]; });
}

/** Choix d'une valeur avec ▲ / ▼, MENU pour valider, EXIT jusqu'à l'écran principal. */
function pickValue(sc, values, from, to, apply, after = '') {
  sc.set((x) => { x.menu.value = from; });
  const d = values.indexOf(to) - values.indexOf(from);
  sc.step(`${d ? `${d > 0 ? '▼' : '▲'} jusqu'à « ${to} »,` : `« ${to} » :`} puis MENU pour valider. ${after}`);
  if (d) sc.key(d > 0 ? '▼' : '▲', (x) => { x.menu.value = to; }, 'court', Math.abs(d));
  sc.key('MENU', (x) => { apply?.(x); });
}

const exitMenu = (sc, text = 'EXIT (plusieurs fois) ou PTT : retour à l\'écran principal.') =>
  sc.step(text).key('EXIT', (x) => { x.menu = null; });

/** Réglage complet : MENU → entrée → n° → valeur → MENU → EXIT. */
function setting(sc, top, items, n, values, from, to, apply, after) {
  openTop(sc, top);
  goItem(sc, items, n);
  pickValue(sc, values, from, to, apply, after);
  exitMenu(sc);
}

/** Saisie au clavier de la fréquence (8 chiffres, ex. 446.00625 → 4 4 6 0 0 6 2 5). */
function typeFreq(sc, f, text) {
  const d = f.label.replace('.', '').split('');
  sc.step(`${text} ${d.slice(0, 3).join(' ')} ${d.slice(3).join(' ')} (${f.label} MHz).`);
  let typed = '';
  d.forEach((c, i) => {
    typed += c;
    const t = `${typed.slice(0, 3)}${typed.length > 3 ? `.${typed.slice(3)}` : ''}`.padEnd(9, '_');
    sc.key(c, (x) => {
      if (i === d.length - 1) { cur(x).freq = f.label; x.typed = null; } else x.typed = t;
    });
  });
}

/** Clavier multi-appui (noms de contacts). */
const T9 = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ', 0: ' ' };

// ------------------------------------------------------------------ procédures
export const ACTIONS = [
  {
    id: 'allumer', groupe: 'Bases', titre: 'Allumer et régler le volume',
    steps: () => build((sc) => {
      sc.step('Tournez le bouton de droite (marche / volume) dans le sens horaire jusqu\'au déclic : écran d\'accueil, le voyant s\'allume.')
        .key('VOL', (x) => { x.off = false; }, 'tourner');
      sc.step('Continuez de tourner dans le sens horaire pour monter le volume (sens inverse pour baisser).').key('VOL', () => {}, 'tourner');
    }, () => ({ ...init(), off: true })),
  },
  {
    id: 'canal', groupe: 'Bases', titre: 'Changer de canal / groupe d\'appel',
    note: 'En DMR, chaque canal porte un groupe d\'appel (Group Call) : changer de canal = changer de groupe.',
    steps: () => build((sc) => {
      sc.step('Tournez le bouton de gauche (bouton canal, bague bleue) : canal suivant ou précédent de la zone.')
        .key('CHK', (x) => { x.a.ch = 2; x.a.name = 'PMR 2'; x.a.freq = '446.01875'; }, 'tourner');
    }, init),
  },
  {
    id: 'zone', groupe: 'Bases', titre: 'Changer de zone',
    note: 'Jusqu\'à 256 zones de 64 canaux.',
    params: [P.sel('zone', 'Zone', ['Zone1', 'Zone2', 'Zone3', 'Zone4', 'Zone5'], 'Zone2')],
    steps: (v) => build((sc, p) => {
      openTop(sc, 'Zone');
      const Z = ['Zone1', 'Zone2', 'Zone3', 'Zone4', 'Zone5'];
      sc.set((x) => { x.menu.items = Z; });
      const n = Z.indexOf(p.zone);
      sc.step(`${n ? `▼ jusqu'à « ${p.zone} »` : `« ${p.zone} » est surligné`}, puis MENU : retour à l'écran principal sur cette zone.`);
      if (n) sc.key('▼', (x) => { x.menu.i = n; }, 'court', n);
      sc.key('MENU', (x) => { x.menu = null; x.a.zone = p.zone; x.b.zone = p.zone; });
    }, init, withDefaults([P.sel('zone', '', [], 'Zone2')], v)),
  },
  {
    id: 'ab', groupe: 'Bases', titre: 'Bande A / B et double veille',
    steps: () => build((sc) => {
      sc.step('✱ SCAN (appui court) : passe de la bande A à la bande B (la bande active est encadrée).')
        .key('*', (x) => { x.main = 'b'; });
      sc.step('# LOCK (appui court) : coupe la double veille, une seule bande et l\'heure sont affichées. Nouvel appui : double veille.')
        .key('#', (x) => { x.dw = false; })
        .key('#', (x) => { x.dw = true; });
    }, init),
  },
  {
    id: 'dmrinfo', groupe: 'Bases', titre: '📘 Le numérique (DMR) : comment ça marche',
    note: 'Oui, la HD1 fait du numérique : DMR Tier II, en plus de l’analogique FM. Les deux modes coexistent canal par canal.',
    steps: () => build((sc) => {
      sc.step('La HD1 a deux modes : analogique FM (compatible avec tous les talkies : Baofeng, PMR446…) et numérique DMR '
        + '(voix codée, compatible avec les autres radios DMR : Motorola, Hytera, Retevis, Anytone…). L’écran indique « A » (analogique) ou « D » (numérique) en haut à gauche.');
      sc.step('Le DMR découpe une fréquence en 2 créneaux de temps (slot 1 et slot 2) : deux conversations à la fois sur la même fréquence. '
        + 'Tout le groupe doit être sur le même slot (Channel Setting → DMR Slot).');
      sc.step('Le code couleur (CC, de 0 à 15) joue le rôle d’une sous-tonalité numérique : il doit être identique sur toutes les radios '
        + 'du réseau (Channel Setting → Color Code).');
      sc.step('Chaque radio a un identifiant (Radio ID). On appelle un contact : un groupe (Group Call, tout le groupe entend) '
        + 'ou une radio (Private Call). Le contact du canal se choisit dans Channel Setting → Contacts.');
      sc.step('Pour s’entendre en DMR : même fréquence + même code couleur + même slot + même groupe d’appel. '
        + 'Les canaux numériques se préparent plutôt au logiciel (CPS). Sur la radio, en mode fréquence, appui long sur EXIT : passage en numérique.')
        .key('EXIT', (x) => { x.digital = true; }, 'long');
      sc.step('Avantages : son clair jusqu’en limite de portée (puis coupure nette), batterie plus économe, chiffrement possible (Encrypt). '
        + 'Limite : une radio analogique n’entend pas un canal DMR, et inversement. Appui long sur EXIT : retour en analogique.')
        .key('EXIT', (x) => { x.digital = false; }, 'long');
    }, vfoInit),
  },
  {
    id: 'groupe', groupe: 'Bases', titre: '★ Créer un groupe d’appel numérique (DMR)',
    note: 'Pour parler en DMR, toutes les radios du groupe doivent avoir : même fréquence + même code couleur + même slot + même n° de groupe (Group Call). '
      + 'Le n° de groupe se choisit librement entre vous (ex. 9 ou 1234). Compatible avec toutes les radios DMR (Baofeng DM-32, Motorola, Retevis…). '
      + 'Le manuel HD1 ne détaille pas l’édition des contacts sur la radio : étapes reprises de la HD2, à vérifier (sinon, par le logiciel CPS).',
    params: [
      { id: 'nom', type: 'text', label: 'Nom du groupe', default: 'ALPHA', max: 10 },
      { id: 'id', type: 'text', label: 'N° du groupe (ID DMR)', default: '9', max: 8 },
      P.sel('cc', 'Code couleur', Array.from({ length: 16 }, (_, i) => String(i)), '1'),
      P.sel('slot', 'Slot', ['Slot 1', 'Slot 2'], 'Slot 1'),
    ],
    steps: (v) => build((sc, p) => {
      const nom = String(p.nom || 'ALPHA').toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 10) || 'ALPHA';
      const num = String(p.id || '9').replace(/\D/g, '').slice(0, 8) || '9';
      // 1. Création du contact de groupe
      openTop(sc, 'Contacts');
      sc.set((x) => { x.menu.items = ['Contact 1', 'Contact 2', 'Contact 3']; x.menu.i = 0; });
      sc.step('1. Liste des contacts : ▼ jusqu’à un emplacement libre (ici « Contact 2 »), puis MENU pour l’éditer.')
        .key('▼', (x) => { x.menu.i = 1; })
        .key('MENU', (x) => { x.menu.title = 'Contact 2'; x.menu.item = 'ID'; x.menu.value = ''; });
      sc.step(`2. Tapez le n° du groupe : ${num.split('').join(' ')}, puis MENU.`);
      num.split('').forEach((c, i) => sc.key(c, (x) => { x.menu.value = num.slice(0, i + 1); }));
      sc.key('MENU', (x) => { x.menu.item = 'Type'; x.menu.value = 'Private'; });
      sc.step('3. Type de contact : ▼ jusqu’à « Group » (appel de groupe), puis MENU.')
        .key('▼', (x) => { x.menu.value = 'Group'; })
        .key('MENU', (x) => { x.menu.item = 'Name'; x.menu.value = ''; });
      sc.step('4. Nom du contact au clavier, lettres en multi-appui (2 = ABC, 3 = DEF…). Appui long sur ✱ SCAN : ABC / abc / 123.');
      let mode = 'ABC';
      let typed = '';
      for (const ch of nom) {
        const digit = /\d/.test(ch);
        if (digit !== (mode === '123')) {
          mode = digit ? '123' : 'ABC';
          sc.step(`Appui long sur ✱ SCAN jusqu’à « ${mode} ».`).key('*', () => {}, 'long');
        }
        typed += ch;
        const t = typed;
        if (digit) { sc.step(`Tapez ${ch}.`).key(ch, (x) => { x.menu.value = t; }); continue; }
        const kc = Object.entries(T9).find(([, l]) => l.includes(ch));
        if (!kc) continue;
        const n = kc[1].indexOf(ch) + 1;
        sc.step(ch === ' ' ? 'Touche 0 : espace.' : `« ${ch} » : touche ${kc[0]}${n > 1 ? `, ${n} fois` : ''}.`).key(kc[0], (x) => { x.menu.value = t; }, 'court', n);
      }
      sc.step('MENU : contact enregistré.').key('MENU', (x) => { x.menu.value = null; x.msg = `Contact ${nom} (${num})`; });
      exitMenu(sc);
      // 2. Réglage du canal numérique
      sc.step('5. Placez-vous sur le canal numérique à utiliser (bouton canal), puis réglez-le :');
      setting(sc, 'Channel Setting', CH_SET, 22, ['Contact 1', nom], 'Contact 1', nom, (x) => { x.msg = `TX : ${nom}`; }, 'Le PTT appellera ce groupe.');
      const CC = Array.from({ length: 16 }, (_, i) => String(i));
      setting(sc, 'Channel Setting', CH_SET, 15, CC, '1', p.cc, null, 'Même code couleur sur toutes les radios.');
      setting(sc, 'Channel Setting', CH_SET, 19, ['Slot 1', 'Slot 2'], 'Slot 1', p.slot, null, 'Même slot sur toutes les radios.');
      sc.step(`6. Maintenez le PTT et parlez : toutes les radios réglées sur le groupe ${num} (même fréquence, CC ${p.cc}, ${p.slot}) vous entendent.`)
        .key('PTT', (x) => { x.msg = `Group Call ${num}`; }, 'long');
    }, () => ({ ...init(), digital: true }), withDefaults([{ id: 'nom', default: 'ALPHA' }, { id: 'id', default: '9' }, { id: 'cc', default: '1' }, { id: 'slot', default: 'Slot 1' }], v)),
  },
  {
    id: 'mode', groupe: 'Bases', titre: 'Analogique ↔ numérique (DMR)',
    note: 'Manuel : uniquement en mode fréquence. En mode canal, le type est fixé par la programmation du canal.',
    steps: () => build((sc) => {
      sc.step('Appui long sur EXIT : passage en numérique (« D » en haut à gauche).').key('EXIT', (x) => { x.digital = true; }, 'long');
      sc.step('Nouvel appui long sur EXIT : retour en analogique (« A »).').key('EXIT', (x) => { x.digital = false; }, 'long');
    }, vfoInit),
  },
  {
    id: 'verrou', groupe: 'Bases', titre: 'Verrouiller / déverrouiller le clavier',
    note: 'Manuel : « # LOCK » pour verrouiller ou déverrouiller ; l\'appui court servant à la double veille, l\'appui long est supposé. Main Set → Key Lock : Manual ou Auto.',
    steps: () => build((sc) => {
      sc.step('Appui long sur # LOCK : clavier verrouillé (cadenas en haut).').key('#', (x) => { x.lock = true; }, 'long');
      sc.step('Nouvel appui long sur # LOCK : clavier déverrouillé.').key('#', (x) => { x.lock = false; }, 'long');
    }, init),
  },
  {
    id: 'scan', groupe: 'Bases', titre: 'Balayage (scan)',
    note: 'Mode de reprise : Main Set → Scan Mode (TO / CO / SE).',
    steps: () => build((sc) => {
      sc.step('Appui d\'environ 1 s sur ✱ SCAN : le balayage démarre.').key('*', (x) => { x.scan = true; }, 'long');
      sc.step('▲ : balayage vers le haut, ▼ : vers le bas. N\'importe quelle autre touche arrête le balayage.')
        .key('▲', () => {})
        .key('EXIT', (x) => { x.scan = false; });
    }, init),
  },

  // ---------------------------------------------------------------- Fréquences et canaux
  {
    id: 'frequence', groupe: 'Fréquences et canaux', titre: 'Saisir une fréquence (mode fréquence)',
    note: 'Le manuel ne détaille ni le passage en mode fréquence (VFO) ni le nombre de chiffres : 8 chiffres supposés, comme l\'affichage.',
    params: [P.freq('freq', 'Fréquence', '446.00625')],
    steps: (v) => build((sc, p) => { typeFreq(sc, analyse(p.freq), 'En mode fréquence (« VFO »), tapez la fréquence au clavier :'); },
      vfoInit, withDefaults([P.freq('freq', '', '446.00625')], v)),
  },
  {
    id: 'ctcss', groupe: 'Fréquences et canaux', titre: 'Sous-tonalité CTCSS / DCS',
    note: 'Analogique uniquement. C-CDC = émission et réception ; R-CDC = réception seule ; T-CDC = émission seule.',
    params: [P.tone('88.5')],
    steps: (v) => build((sc, p) => {
      openTop(sc, 'Channel Setting');
      goItem(sc, CH_SET, 8);
      sc.set((x) => { x.menu.value = 'OFF'; });
      sc.step('✱ SCAN : choix du type (CTCSS, DCS normal, DCS inversé, aucun) jusqu\'à « CTCSS ».').key('*', (x) => { x.menu.value = '67.0'; });
      const n = CTCSS.indexOf(p.tone);
      sc.step(`▼ jusqu'à « ${p.tone} », puis MENU.`);
      if (n > 0) sc.key('▼', (x) => { x.menu.value = p.tone; }, 'court', n);
      sc.key('MENU', (x) => { cur(x).tone = p.tone; });
      exitMenu(sc);
    }, init, withDefaults([P.tone('88.5')], v)),
  },
  {
    id: 'memoire', groupe: 'Fréquences et canaux', titre: '★ Enregistrer un canal',
    note: 'Main Set → Save Ch enregistre les réglages de la bande en cours (fréquence, sous-tonalité…) dans le canal choisi.',
    params: [P.freq('freq', 'Fréquence', '446.00625'), P.ch(10)],
    steps: (v) => build((sc, p) => {
      const n = Math.min(3000, Math.max(1, Number(p.ch) || 1));
      typeFreq(sc, analyse(p.freq), '1. En mode fréquence, tapez la fréquence :');
      sc.step('2. Réglez si besoin la sous-tonalité (Channel Setting → C-CDC), puis enregistrez.');
      openTop(sc, 'Main Set');
      goItem(sc, MAIN_SET, 13);
      const id = `CH-${String(n).padStart(4, '0')}`;
      sc.set((x) => { x.menu.value = 'CH-0001'; });
      sc.step(`Tapez le numéro ${String(n).split('').join(' ')} (ou ▲ / ▼) jusqu'à « ${id} », puis MENU. « CH » devant le numéro = canal déjà occupé.`);
      String(n).split('').forEach((c, i, a) => sc.key(c, (x) => { x.menu.value = `CH-${a.slice(0, i + 1).join('').padStart(4, '0')}`; }));
      sc.key('MENU', (x) => { x.menu = null; x.msg = `Enregistré : ${id}`; });
    }, vfoInit, withDefaults([P.freq('freq', '', '446.00625'), P.ch(10)], v)),
  },
  {
    id: 'relais', groupe: 'Fréquences et canaux', titre: 'Relais : décalage d\'émission',
    note: 'Manuel : Shift Up (sens) et Shift Freq (écart 0 à 99 MHz), en mode fréquence uniquement.',
    params: [P.freq('rx', 'Fréquence de RÉCEPTION', '438.75000'), P.freq('tx', 'Fréquence d\'ÉMISSION', '430.75000')],
    steps: (v) => build((sc, p) => {
      const o = offset(p.rx, p.tx);
      const dir = o.dir === '+' ? 'Plus' : o.dir === '-' ? 'Minus' : 'OFF';
      sc.step(`Réception ${o.rx.label} → émission ${o.tx.label} : décalage ${o.dir} ${o.display} MHz.`);
      typeFreq(sc, o.rx, 'En mode fréquence, tapez la fréquence de réception :');
      setting(sc, 'Channel Setting', CH_SET, 13, ['OFF', 'Plus', 'Minus'], 'OFF', dir, (x) => { cur(x).shift = o.dir; });
      openTop(sc, 'Channel Setting');
      goItem(sc, CH_SET, 14);
      sc.set((x) => { x.menu.value = '0.000'; });
      sc.step(`Réglez l'écart sur ${o.display} MHz (▲ / ▼), puis MENU.`).key('▲', (x) => { x.menu.value = o.display; }, 'long').key('MENU', () => {});
      exitMenu(sc);
    }, vfoInit, withDefaults([P.freq('rx', '', '438.75000'), P.freq('tx', '', '430.75000')], v)),
  },
  {
    id: 'puissance', groupe: 'Fréquences et canaux', titre: 'Puissance d\'émission',
    note: 'VHF 10 / 5 / 1 W, UHF 8 / 4 / 1 W.',
    params: [P.sel('power', 'Puissance', POWERS, 'Low')],
    steps: (v) => build((sc, p) => { setting(sc, 'Channel Setting', CH_SET, 3, POWERS, 'High', p.power, (x) => { x.power = p.power; }); },
      init, withDefaults([P.sel('power', '', POWERS, 'Low')], v)),
  },
  {
    id: 'bande', groupe: 'Fréquences et canaux', titre: 'Bande étroite / large (W/N)',
    note: 'Analogique uniquement. PMR446 et la plupart des réseaux airsoft : Narrow.',
    params: [P.sel('bw', 'Bande', ['Narrow', 'Wide'], 'Narrow')],
    steps: (v) => build((sc, p) => { setting(sc, 'Channel Setting', CH_SET, 6, ['Narrow', 'Wide'], 'Wide', p.bw); },
      init, withDefaults([P.sel('bw', '', ['Narrow', 'Wide'], 'Narrow')], v)),
  },
  {
    id: 'pas', groupe: 'Fréquences et canaux', titre: 'Pas de fréquence (Step)',
    params: [P.sel('step', 'Pas', STEPS, '6.25K')],
    steps: (v) => build((sc, p) => { setting(sc, 'Channel Setting', CH_SET, 2, STEPS, '12.5K', p.step); },
      init, withDefaults([P.sel('step', '', STEPS, '6.25K')], v)),
  },
  {
    id: 'dmr', groupe: 'Fréquences et canaux', titre: 'DMR : code couleur et slot',
    note: 'Numérique uniquement : toutes les radios d\'un même réseau doivent avoir le même code couleur et le même slot.',
    params: [P.sel('cc', 'Code couleur', Array.from({ length: 16 }, (_, i) => String(i)), '1'), P.sel('slot', 'Slot', ['Slot 1', 'Slot 2'], 'Slot 1')],
    steps: (v) => build((sc, p) => {
      const CC = Array.from({ length: 16 }, (_, i) => String(i));
      setting(sc, 'Channel Setting', CH_SET, 15, CC, '1', p.cc);
      setting(sc, 'Channel Setting', CH_SET, 19, ['Slot 1', 'Slot 2'], 'Slot 1', p.slot);
    }, () => ({ ...init(), digital: true }), withDefaults([P.sel('cc', '', [], '1'), P.sel('slot', '', [], 'Slot 1')], v)),
  },

  // ---------------------------------------------------------------- Réglages
  {
    id: 'sql', groupe: 'Réglages', titre: 'Squelch (silencieux)',
    note: 'Analogique uniquement. Plus le niveau est élevé, plus le silencieux est fort.',
    params: [P.sel('sql', 'Niveau', SQL, '3')],
    steps: (v) => build((sc, p) => { setting(sc, 'Main Set', MAIN_SET, 1, SQL, '1', p.sql); }, init, withDefaults([P.sel('sql', '', SQL, '3')], v)),
  },
  {
    id: 'discret', groupe: 'Réglages', titre: 'Mode discret : bips, voix et fin d\'émission',
    steps: () => build((sc) => {
      setting(sc, 'Main Set', MAIN_SET, 9, ['OFF', 'ON'], 'ON', 'OFF', null, 'Bips des touches coupés.');
      setting(sc, 'Main Set', MAIN_SET, 3, ['OFF', 'ON'], 'ON', 'OFF', null, 'Annonces vocales coupées.');
      setting(sc, 'Main Set', MAIN_SET, 15, ['OFF', 'ON'], 'ON', 'OFF', null, 'Plus de tonalité de fin d\'émission (Roger).');
    }, init),
  },
  {
    id: 'eclairage', groupe: 'Réglages', titre: 'Rétroéclairage',
    note: 'Cont = toujours allumé ; Auto ou 1S à 20S = s\'éteint après ce délai sans action.',
    params: [P.sel('bl', 'Éclairage', LIGHT, '5S')],
    steps: (v) => build((sc, p) => { setting(sc, 'Main Set', MAIN_SET, 8, LIGHT, 'Auto', p.bl); }, init, withDefaults([P.sel('bl', '', LIGHT, '5S')], v)),
  },
  {
    id: 'fm', groupe: 'Réglages', titre: 'Radio FM',
    steps: () => build((sc) => {
      openTop(sc, 'Radio');
      sc.set((x) => { x.menu.item = 'Radio'; x.menu.value = '98.5 MHz'; });
      sc.step('▲ / ▼ : station, ou tapez la fréquence au clavier. ✱ SCAN : recherche automatique.').key('*', (x) => { x.menu.value = '102.3 MHz'; });
      sc.step('MENU pour quitter la radio FM.').key('MENU', (x) => { x.menu = null; });
    }, init),
  },
  {
    id: 'reset', groupe: 'Réglages', titre: 'Retour aux réglages d\'usine (Initialization)',
    note: 'Impossible si un mot de passe a été défini par logiciel.',
    steps: () => build((sc) => {
      sc.set((x) => { x.off = true; });
      sc.step('Radio éteinte : maintenez MENU et EXIT en allumant la radio (bouton de volume).')
        .key('MENU', () => {}, 'long')
        .key('VOL', (x) => { x.off = false; x.menu = { title: 'Initialization', items: ['Init Radio', 'Cancel'], i: 0 }; }, 'tourner');
      sc.step('▲ / ▼ pour choisir l\'initialisation, puis MENU.').key('MENU', (x) => { x.menu = null; x.msg = 'Initialisé'; });
    }, init),
  },
];

export const HD1 = {
  id: 'hd1',
  marque: 'Ailunce',
  nom: 'HD1',
  description: 'Numérique DMR (Tier II) + analogique FM, bibande VHF / UHF, double veille, 3000 canaux, GPS, IP67.',
  keys: KEYS,
  actions: ACTIONS,
  figure,
  nested,
  ratio: '300 / 740',
  avertissement: 'D\'après le manuel Ailunce HD1 (anglais). Non précisés par le manuel, donc à vérifier sur votre radio : '
    + 'ordre des entrées du menu principal, passage en mode fréquence (VFO), nombre de chiffres d\'une fréquence, '
    + 'verrouillage par appui long sur #. La plupart des réglages se font aussi par le logiciel de programmation (CPS). '
    + 'Ce n\'est pas un talkie-walkie PMR446 en libre usage : renseignez-vous avant d\'émettre (ANFR).',
};
