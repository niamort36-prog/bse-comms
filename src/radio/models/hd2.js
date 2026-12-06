// Ailunce HD2 (version V3) : portatif DMR (Tier II) + analogique, bibande VHF / UHF, 5 W max, 3000 canaux,
// Bluetooth, GPS, bouton d'alerte sur le dessus, chargeur USB-C.
// Source : « Ailunce HD2 User's Manual » (Retevis) : vue de la radio (p. 4), icônes et touches (p. 5),
// tableau Main Set (p. 6-7), tableau Band A / Band B Set (p. 8), opérations détaillées (p. 9-17).
// Écran et dessin : d'après une photo de l'appareil.
// ⚠ Non précisé par le manuel : ordre exact des entrées du menu principal (il cite seulement « 7e menu : RX Group Lists »
// et « 10e menu : GPS »), valeurs exactes de certains réglages (rétroéclairage, luminosité).
import { scenario } from '../builder.js';
import { analyse, offset, CTCSS } from '../freq.js';

// ------------------------------------------------------------------ menus (p. 6-8)
export const MAIN_SET = ['Squelch', 'Power Save', 'Double PTT', 'Bluetooth', 'BTRebind', 'Voice', 'Zone Name', 'VOX Delay',
  'Mic Gain', 'Hang Up', 'Key Define', 'Backlight', 'Brightness', 'Key Beep', 'Key Lock', 'Lock Mode', 'CH-Mode', 'S/D Mode',
  'VFO Scan Mode', 'Save CH', 'Delete CH', 'Roger Beep', 'Time', 'Menu Exit time', 'Miss Call Set', 'CallInLight',
  'DMRTX Beep', 'FM TX Beep', 'Night Mode', 'Noise Tail'];
export const BAND_SET = ['Zone', 'GPS', 'RxGPSInfo', 'TxGPSInfo', 'Step', 'Power', 'VOX', 'Vox Level', 'W/N', 'TOT',
  'DTMF Signal', 'C-CDC', 'R-CDC', 'T-CDC', 'Ch.Name', 'TX Permission Set', 'Shift Up', 'Shift Freq', 'Color Code',
  'Encrypt Type', 'Encrypt NO.', 'DMR Mode', 'DMR Slot', 'Promiscuous', 'RxAll PC', 'RxAll CC', 'Radio ID', 'Contacts',
  'GPS contacts', 'Rx Groups'];
// Ordre supposé (7 = RX Group List et 10 = GPS d'après le manuel) ; « Band Set » = Band A Set ou Band B Set selon la bande active
const TOP = ['Contacts', 'Message', 'Call Log', 'Zone', 'Radio', 'Radio ID', 'RX Group List', 'Main Set', 'Band Set', 'GPS',
  'Signaling', 'Emergency Alarm', 'Version'];
const SQL = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const POWERS = ['Low', 'Middle', 'High'];
const STEPS = ['2.5K', '5K', '6.25K', '10K', '12.5K', '25K'];
const LIGHT = ['5S', '10S', '15S', '20S', '30S', '60S', '120S', 'Cont'];
const BRIGHT = Array.from({ length: 10 }, (_, i) => String(i + 1));
const ONOFF = ['OFF', 'ON'];

// ------------------------------------------------------------------ écran couleur 160 × 128 (d'après la photo)
const W = 160;
const H = 128;
const BLUE = '#1f63d6';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (x, y, t, { size = 11, fill = '#111', weight = 700, anchor = 'start', font = 'Arial, sans-serif' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(t)}</text>`;
const MONO = "'Consolas', 'Courier New', monospace";

function statusBar(s) {
  let b = `<rect width="${W}" height="12" fill="#f2f4f8"/>`;
  b += [0, 1, 2, 3].map((i) => `<rect x="${3 + i * 3}" y="${9 - i * 2}" width="2" height="${2 + i * 2}" fill="#2a6fe0"/>`).join('');
  if (s.lock) b += T(20, 9.5, '🔒', { size: 7 });
  if (s.bt) b += T(32, 9.5, 'ᛒ', { size: 9, fill: BLUE });
  if (s.gps) b += T(42, 9.5, 'GPS', { size: 7, fill: '#1a7a1a' });
  if (s.scan) b += T(62, 9.5, 'SCAN', { size: 8, fill: '#c22' });
  if (s.sos) b += T(88, 9.5, 'SOS', { size: 8, fill: '#c22' });
  b += T(W - 40, 9.5, s.power[0], { size: 8, fill: '#fff', weight: 900 }).replace('<text', `<rect x="${W - 42}" y="2" width="8" height="9" fill="${BLUE}"/><text`);
  b += `<rect x="${W - 28}" y="2.5" width="22" height="8" rx="1" fill="none" stroke="#333"/><rect x="${W - 6}" y="5" width="2" height="3" fill="#333"/>
    <rect x="${W - 26.5}" y="4" width="19" height="5" fill="#2a2"/>`;
  return b;
}

/** Une bande : bande active sur fond bleu (comme sur la photo), fréquence en grands caractères. */
function band(s, k, y, h, active) {
  const b = s[k];
  const ink = active ? '#fff' : '#111';
  const sub = active ? '#dfe8ff' : '#555';
  const big = s.typed && active ? s.typed : (s.vfo || s.chMode === 'freq' ? b.freq : b.name);
  let out = active ? `<rect x="0" y="${y}" width="${W}" height="${h}" fill="${BLUE}"/>` : '';
  out += T(4, y + 10, s.vfo ? `${k.toUpperCase()} VFO` : `${k.toUpperCase()} CH-${String(b.ch).padStart(3, '0')}`, { size: 8, fill: sub });
  out += T(W - 4, y + 10, `${b.tone !== 'OFF' ? 'CTS ' : ''}${b.shift ? `${b.shift} ` : ''}${s.digital ? 'DMR' : 'FM'}`, { size: 8, fill: active ? '#ffe36b' : '#c22', anchor: 'end' });
  out += T(4, y + h - 6, `${s.power[0]} ${b.bw ?? 'N'}`, { size: 7, fill: sub });
  out += T(W / 2 + 6, y + h - 6, big, { size: 17, fill: ink, anchor: 'middle', font: MONO });
  return out;
}

export function screenSvg(s) {
  let b = '';
  if (!s.off) {
    if (s.menu) {
      const m = s.menu;
      b += `<rect width="${W}" height="18" fill="${BLUE}"/>` + T(W / 2, 13.5, m.title, { size: 11, fill: '#fff', anchor: 'middle' });
      if (m.value != null) {
        b += T(W / 2, 46, m.item, { size: 12, fill: '#c22', anchor: 'middle' });
        b += `<rect x="18" y="56" width="${W - 36}" height="24" rx="3" fill="#dfe8fb" stroke="${BLUE}"/>`
          + T(W / 2, 73, m.value, { size: 14, anchor: 'middle' });
      } else {
        const start = Math.max(0, Math.min(m.i - 2, m.items.length - 5));
        m.items.slice(start, start + 5).forEach((it, k) => {
          const i = start + k;
          const y = 19 + k * 18;
          if (i === m.i) b += `<rect x="0" y="${y}" width="${W}" height="18" fill="#c9d8f7"/>`;
          b += T(5, y + 13, `${String(i + 1).padStart(2, '0')}  ${it}`, { size: 10.5, fill: i === m.i ? '#c22' : '#222' });
        });
      }
    } else {
      b += statusBar(s);
      if (s.dw) {
        b += band(s, 'a', 13, 46, s.main === 'a') + band(s, 'b', 60, 46, s.main === 'b');
      } else {
        b += band(s, s.main, 13, 60, true);
        b += T(W / 2, 94, s[s.main].name, { size: 11, fill: '#555', anchor: 'middle' });
      }
      if (s.msg) b += `<rect x="6" y="${s.dw ? 44 : 82}" width="${W - 12}" height="18" rx="3" fill="#fff6d6" stroke="#c22"/>`
        + T(W / 2, s.dw ? 57 : 95, s.msg, { size: 10, fill: '#c22', anchor: 'middle' });
    }
    b += `<rect y="${H - 16}" width="${W}" height="16" fill="${BLUE}"/>`
      + T(6, H - 4, s.menu ? 'Confirm' : 'Menu', { size: 10.5, fill: '#fff' }) + T(W - 6, H - 4, 'Back', { size: 10.5, fill: '#fff', anchor: 'end' });
  }
  const bg = s.off ? '#0b0d12' : s.night ? '#e6e9ef' : '#fbfcff';
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" fill="${bg}"/>${b}</svg>`;
}

// ------------------------------------------------------------------ dessin (viewBox 0 0 300 720, d'après la photo)
const KX = [55, 106, 157, 208];
const KY = [420, 456, 492, 528];
const kk = (id, label, sub, c, r) => ({ id, label, sub, x: KX[c], y: KY[r], w: 45, h: 28 });
export const KEYS = [
  kk('MENU', 'MENU', '', 0, 0), kk('▲', '▲', '', 1, 0), kk('▼', '▼', '', 2, 0), kk('EXIT', 'EXIT', '', 3, 0),
  kk('1', '1', '|<', 0, 1), kk('2', '2', 'ABC', 1, 1), kk('3', '3', 'DEF', 2, 1), kk('*', '✱', 'SCAN', 3, 1),
  kk('4', '4', 'GHI', 0, 2), kk('5', '5', 'JKL', 1, 2), kk('6', '6', 'MNO', 2, 2), kk('0', '0', '⏎', 3, 2),
  kk('7', '7', 'PQRS', 0, 3), kk('8', '8', 'TUV', 1, 3), kk('9', '9', 'WXYZ', 2, 3), kk('#', '#', 'LOCK', 3, 3),
  // Côté gauche : alternat et deux touches programmables
  { id: 'PTT', label: 'PTT', x: 20, y: 214, w: 14, h: 78, side: true },
  { id: 'SK1', label: 'SK1', x: 20, y: 302, w: 14, h: 28, side: true },
  { id: 'SK2', label: 'SK2', x: 20, y: 336, w: 14, h: 28, side: true },
  // Dessus : bouton canal (bague bleue), bouton marche / volume, bouton d'alerte orange
  { id: 'CHK', label: 'CH', x: 112, y: 30, w: 40, h: 62, knob: 'ch' },
  { id: 'VOL', label: 'VOL', x: 186, y: 50, w: 32, h: 42, knob: 'vol' },
  { id: 'SOS', label: 'SOS', x: 226, y: 74, w: 24, h: 16, sos: true },
];
const LCD = { x: 74, y: 266, w: 152, h: 122 };

const DEFS = `<defs>
  <linearGradient id="hd2-body" x1="0" x2="1"><stop offset="0" stop-color="#050505"/><stop offset=".05" stop-color="#2b2b2b"/>
    <stop offset=".12" stop-color="#1a1a1a"/><stop offset=".5" stop-color="#161616"/><stop offset=".88" stop-color="#1a1a1a"/>
    <stop offset=".95" stop-color="#2b2b2b"/><stop offset="1" stop-color="#050505"/></linearGradient>
  <linearGradient id="hd2-face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1d1d"/><stop offset="1" stop-color="#121212"/></linearGradient>
  <linearGradient id="hd2-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a3a"/><stop offset=".5" stop-color="#1e1e1e"/><stop offset="1" stop-color="#0c0c0c"/></linearGradient>
  <linearGradient id="hd2-knob" x1="0" x2="1"><stop offset="0" stop-color="#050505"/><stop offset=".35" stop-color="#3d3d3d"/><stop offset=".55" stop-color="#262626"/><stop offset="1" stop-color="#050505"/></linearGradient>
  <linearGradient id="hd2-ant" x1="0" x2="1"><stop offset="0" stop-color="#050505"/><stop offset=".4" stop-color="#303030"/><stop offset="1" stop-color="#050505"/></linearGradient>
  <linearGradient id="hd2-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".45" stop-color="#fff" stop-opacity=".02"/><stop offset=".46" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="hd2-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#262626"/><stop offset="1" stop-color="#080808"/></linearGradient>
</defs>`;

function keySvg(k) {
  if (k.knob) {
    const ch = k.knob === 'ch';
    const top = k.h - 20; // hauteur de la partie striée
    const n = ch ? 9 : 7;
    const ridges = Array.from({ length: n }, (_, i) =>
      `<rect x="${k.x + 2 + i * (k.w - 4) / n}" y="${k.y + 5}" width="${(k.w - 4) / n * 0.45}" height="${top - 8}" rx="1" fill="#000" opacity=".75"/>`).join('');
    return `<g data-key="${k.id}">
      <rect x="${k.x + 5}" y="${k.y + top}" width="${k.w - 10}" height="20" fill="#121212" stroke="#000"/>
      ${ch ? `<rect x="${k.x + 3}" y="${k.y + top + 2}" width="${k.w - 6}" height="5" rx="1" fill="#2d7df5"/><rect x="${k.x + 3}" y="${k.y + top + 2}" width="${k.w - 6}" height="1.5" fill="#8fc0ff"/>`
        : `<rect x="${k.x + 3}" y="${k.y + top + 2}" width="${k.w - 6}" height="5" rx="1" fill="#5a5a5a"/>`}
      <rect x="${k.x}" y="${k.y}" width="${k.w}" height="${top}" rx="5" fill="url(#hd2-knob)" stroke="#000"/>${ridges}
      <ellipse cx="${k.x + k.w / 2}" cy="${k.y + 3}" rx="${k.w / 2 - 2}" ry="3.5" fill="#333" stroke="#111"/>
      <ellipse cx="${k.x + k.w / 2 - 3}" cy="${k.y + 2.5}" rx="${k.w / 5}" ry="1.2" fill="#666"/></g>`;
  }
  if (k.sos) {
    return `<g data-key="SOS"><rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="4" fill="#f07a12" stroke="#8a3c00"/>
      <rect x="${k.x + 3}" y="${k.y + 2}" width="${k.w - 6}" height="4" rx="2" fill="#ffb066"/></g>`;
  }
  if (k.side) {
    return `<g data-key="${k.id}"><rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="5" fill="url(#hd2-knob)" stroke="#000"/>
      ${k.id === 'PTT' ? Array.from({ length: 7 }, (_, i) => `<line x1="${k.x + 3}" y1="${k.y + 10 + i * 9.5}" x2="${k.x + k.w - 2}" y2="${k.y + 10 + i * 9.5}" stroke="#000" stroke-width="1.6"/>`).join('') : `<rect x="${k.x + 4}" y="${k.y + 5}" width="3" height="${k.h - 10}" rx="1.5" fill="#444"/>`}
      <text transform="translate(${k.x - 5} ${k.y + k.h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(k.label)}</text></g>`;
  }
  const word = k.label.length > 1;
  const cy = k.y + k.h / 2;
  let txt;
  if (k.id === '▲' || k.id === '▼') {
    const cx = k.x + k.w / 2;
    txt = `<path d="${k.id === '▲' ? `M${cx - 7} ${cy + 4} L${cx} ${cy - 5} L${cx + 7} ${cy + 4} Z` : `M${cx - 7} ${cy - 4} L${cx} ${cy + 5} L${cx + 7} ${cy - 4} Z`}" fill="#f2f2f2"/>`;
  } else if (word) {
    txt = `<text x="${k.x + k.w / 2}" y="${cy + 4}" text-anchor="middle" style="font: 700 11px Arial; fill: ${k.id === 'EXIT' ? '#ff4b4b' : '#f2f2f2'}">${esc(k.label)}</text>`;
  } else {
    txt = `<text x="${k.x + 13}" y="${cy + 5.5}" text-anchor="middle" style="font: 700 15px Arial; fill: #f2f2f2">${esc(k.label)}</text>
      ${k.sub ? `<text x="${k.x + 32}" y="${cy + 3.5}" text-anchor="middle" style="font: 700 ${k.sub.length > 3 ? 7.5 : 8.5}px Arial; fill: #cfcfcf">${esc(k.sub)}</text>` : ''}`;
  }
  return `<g data-key="${esc(k.id)}"><rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="8" fill="#000"/>
    <rect x="${k.x + 1}" y="${k.y + 0.5}" width="${k.w - 2}" height="${k.h - 2}" rx="7.5" fill="url(#hd2-key)" stroke="#4a4a4a" stroke-width=".8"/>
    <rect x="${k.x + 5}" y="${k.y + 2}" width="${k.w - 10}" height="${k.h / 2 - 4}" rx="5" fill="#fff" opacity=".07"/>${txt}</g>`;
}

function nested(screen) {
  return screenSvg(screen).replace('<svg ', `<svg x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" `);
}

function figure(screen) {
  // Fente de haut-parleur aux extrémités biseautées, dans un cadre en relief
  const fente = (y) => `<path d="M76 ${y} h148 l8 10 l-8 10 h-148 l-8 -10 z" fill="#232323" stroke="#3a3a3a" stroke-width="1.2"/>
    <path d="M82 ${y + 4} h136 l5 6 l-5 6 h-136 l-5 -6 z" fill="#030303"/>
    ${Array.from({ length: 16 }, (_, i) => `<line x1="${86 + i * 8.4}" y1="${y + 6}" x2="${86 + i * 8.4}" y2="${y + 14}" stroke="#1a1a1a" stroke-width="2.4"/>`).join('')}`;
  const stries = (x, y0, y1) => Array.from({ length: Math.floor((y1 - y0) / 7) }, (_, i) =>
    `<line x1="${x}" y1="${y0 + i * 7}" x2="${x + 7}" y2="${y0 + i * 7}" stroke="#050505" stroke-width="2"/>`).join('');
  return `<svg viewBox="0 0 300 720" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="Ailunce HD2">
    ${DEFS}
    <!-- Antenne : fouet effilé, embase vissée -->
    <path d="M74 0 h11 q3 0 3 4 l6 84 h-28 l5 -84 q0 -4 3 -4 z" fill="url(#hd2-ant)"/>
    ${[18, 40, 62].map((y) => `<rect x="${70 + y / 40}" y="${y}" width="${17 - y / 25}" height="2" fill="#000" opacity=".7"/>`).join('')}
    <rect x="62" y="86" width="36" height="10" rx="2" fill="#1c1c1c" stroke="#000"/>
    <rect x="58" y="94" width="44" height="12" rx="3" fill="url(#hd2-knob)" stroke="#000"/>
    <!-- Embases des boutons du dessus -->
    <rect x="104" y="92" width="150" height="14" rx="4" fill="#111" stroke="#000"/>
    <!-- Corps -->
    <path d="M50 102 h200 q22 0 22 24 v248 q0 10 -6 16 v280 q0 28 -28 28 h-176 q-28 0 -28 -28 v-280 q-6 -6 -6 -16 v-248 q0 -24 22 -24 z"
      fill="url(#hd2-body)" stroke="#000" stroke-width="2"/>
    <!-- Flancs striés (prise en main) -->
    ${stries(32, 150, 380)}${stries(261, 150, 380)}
    <!-- Façade en creux -->
    <path d="M58 110 h184 q14 0 14 14 v246 q0 8 -2 14 v206 q0 14 -14 14 h-180 q-14 0 -14 -14 v-206 q-2 -6 -2 -14 v-246 q0 -14 14 -14 z"
      fill="url(#hd2-face)" stroke="#2c2c2c" stroke-width="1.2"/>
    <!-- Cache prise SP / MIC (côté droit) -->
    <rect x="268" y="196" width="12" height="160" rx="5" fill="url(#hd2-knob)" stroke="#000"/>
    <rect x="271" y="214" width="6" height="124" rx="3" fill="#0a0a0a"/>
    <!-- Plaque Ailunce -->
    <rect x="92" y="117" width="116" height="32" rx="7" fill="url(#hd2-plate)" stroke="#e6e6e6" stroke-width="1.8"/>
    <rect x="96" y="121" width="108" height="24" rx="5" fill="none" stroke="#3a3a3a"/>
    <text x="150" y="140" text-anchor="middle" style="font: 700 19px Arial, sans-serif; fill: #f6f6f6; letter-spacing: .4px">Ailunce</text>
    <!-- Haut-parleur -->
    <rect x="62" y="158" width="176" height="88" rx="12" fill="#101010" stroke="#262626"/>
    ${fente(170)}${fente(214)}
    <!-- Écran -->
    <rect x="${LCD.x - 12}" y="${LCD.y - 12}" width="${LCD.w + 24}" height="${LCD.h + 28}" rx="9" fill="#060606" stroke="#3a3a3a" stroke-width="1.2"/>
    <rect x="${LCD.x - 3}" y="${LCD.y - 3}" width="${LCD.w + 6}" height="${LCD.h + 6}" rx="2" fill="#1a1d24"/>
    <g id="lcd-slot">${nested(screen)}</g>
    <rect x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" fill="url(#hd2-glass)" pointer-events="none"/>
    <circle cx="${LCD.x + LCD.w + 4}" cy="${LCD.y + LCD.h + 9}" r="1.6" fill="#2a2a2a"/>
    <!-- Clavier -->
    <rect x="48" y="412" width="212" height="152" rx="12" fill="#090909" stroke="#2a2a2a"/>
    ${KEYS.map(keySvg).join('')}
    <!-- Batterie et verrou -->
    <path d="M40 596 h220" stroke="#000" stroke-width="2.5"/><path d="M40 598 h220" stroke="#2e2e2e" stroke-width="1"/>
    <rect x="118" y="606" width="64" height="8" rx="4" fill="#0a0a0a" stroke="#2c2c2c"/>
    <rect x="70" y="676" width="160" height="16" rx="8" fill="#0d0d0d" stroke="#262626"/>
    <g id="rk-hl"></g>
  </svg>`;
}

// ------------------------------------------------------------------ état et outils
const bandInit = (freq, ch, name) => ({ freq, ch, name, tone: 'OFF', shift: '', bw: 'N' });
export const init = () => ({
  off: false, digital: false, dw: true, main: 'b', lock: false, scan: false, vfo: false, chMode: 'freq', power: 'High',
  bt: false, gps: false, sos: false, night: false,
  a: bandInit('144.26250', 1, 'CH-001'), b: bandInit('145.32500', 2, 'CH-002'),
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

/** MENU, puis ▼ jusqu'à l'entrée du menu principal, MENU. Les touches 0-9 servent aussi de raccourci (p. 5). */
function openTop(sc, name) {
  const n = TOP.indexOf(name);
  const label = name === 'Band Set' ? 'Band A Set (ou Band B Set selon la bande active)' : name;
  sc.step(`MENU : menu principal. ▼ jusqu'à « ${label} », puis MENU.`)
    .key('MENU', (x) => { x.menu = { title: 'Menu', items: TOP.map((t) => (t === 'Band Set' ? `Band ${x.main.toUpperCase()} Set` : t)), i: 0 }; });
  if (n) sc.key('▼', (x) => { x.menu.i = n; }, 'court', n);
  sc.key('MENU', (x) => { x.menu = { title: name === 'Band Set' ? `Band ${x.main.toUpperCase()} Set` : name, items: [], i: 0 }; });
}

/** Sous-menu de liste connue : ▼ jusqu'au n° voulu, MENU. */
function goItem(sc, items, n) {
  sc.set((x) => { x.menu.items = items; x.menu.i = 0; });
  sc.step(`${n > 1 ? `▼ ${n - 1} fois jusqu'à « ${String(n).padStart(2, '0')} ${items[n - 1]} »` : `« 01 ${items[0]} » est surligné`}, puis MENU.`);
  if (n > 1) sc.key('▼', (x) => { x.menu.i = n - 1; }, 'court', n - 1);
  sc.key('MENU', (x) => { x.menu.item = items[n - 1]; });
}

/** Choix d'une valeur avec ▲ / ▼, MENU pour valider. */
function pickValue(sc, values, from, to, apply, after = '') {
  sc.set((x) => { x.menu.value = from; });
  const d = values.indexOf(to) - values.indexOf(from);
  sc.step(`${d ? `${d > 0 ? '▼' : '▲'} jusqu'à « ${to} »,` : `« ${to} » :`} puis MENU pour valider. ${after}`);
  if (d) sc.key(d > 0 ? '▼' : '▲', (x) => { x.menu.value = to; }, 'court', Math.abs(d));
  sc.key('MENU', (x) => { x.menu.value = null; apply?.(x); });
}

const exitMenu = (sc, text = 'EXIT (plusieurs fois) : retour à l\'écran principal.') =>
  sc.step(text).key('EXIT', (x) => { x.menu = null; });

/** Réglage complet : MENU → entrée → n° → valeur → MENU → EXIT. */
function setting(sc, top, items, n, values, from, to, apply, after) {
  openTop(sc, top);
  goItem(sc, items, n);
  pickValue(sc, values, from, to, apply, after);
  exitMenu(sc);
}

/** Saisie au clavier de la fréquence (8 chiffres, ex. 144.25000 → 1 4 4 2 5 0 0 0, p. 10). */
function typeFreq(sc, f, text) {
  const d = f.label.replace('.', '').padEnd(8, '0').slice(0, 8).split('');
  const lab = `${d.slice(0, 3).join('')}.${d.slice(3).join('')}`;
  sc.step(`${text} ${d.slice(0, 3).join(' ')} ${d.slice(3).join(' ')} (${lab} MHz).`);
  let typed = '';
  d.forEach((c, i) => {
    typed += c;
    const t = `${typed.slice(0, 3)}${typed.length > 3 ? `.${typed.slice(3)}` : ''}`.padEnd(9, '_');
    sc.key(c, (x) => {
      if (i === d.length - 1) { cur(x).freq = lab; x.typed = null; } else x.typed = t;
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
      sc.step('Tournez le bouton de droite (marche / volume) dans le sens horaire jusqu\'au déclic : message d\'accueil, le voyant s\'allume.')
        .key('VOL', (x) => { x.off = false; }, 'tourner');
      sc.step('Continuez dans le sens horaire pour monter le volume, sens inverse pour le baisser.').key('VOL', () => {}, 'tourner');
    }, () => ({ ...init(), off: true })),
  },
  {
    id: 'vfo', groupe: 'Bases', titre: 'Mode canal ↔ mode fréquence (VFO)',
    steps: () => build((sc) => {
      sc.step('EXIT (appui court) : passage en mode fréquence (« VFO »).').key('EXIT', (x) => { x.vfo = true; });
      sc.step('Nouvel appui court sur EXIT : retour en mode canal.').key('EXIT', (x) => { x.vfo = false; });
    }, init),
  },
  {
    id: 'canal', groupe: 'Bases', titre: 'Changer de canal / groupe d\'appel',
    note: 'En DMR, chaque canal porte un contact (groupe d\'appel) : changer de canal = changer de groupe.',
    steps: () => build((sc) => {
      sc.step('En mode canal, tournez le bouton de gauche (bague bleue) : canal suivant ou précédent de la zone.')
        .key('CHK', (x) => { cur(x).ch = 3; cur(x).name = 'CH-003'; cur(x).freq = '446.00625'; }, 'tourner');
    }, init),
  },
  {
    id: 'zone', groupe: 'Bases', titre: 'Changer de zone',
    params: [P.sel('zone', 'Zone', ['Zone1', 'Zone2', 'Zone3', 'Zone4', 'Zone5'], 'Zone2')],
    steps: (v) => build((sc, p) => {
      const Z = ['Zone1', 'Zone2', 'Zone3', 'Zone4', 'Zone5'];
      setting(sc, 'Band Set', BAND_SET, 1, Z, 'Zone1', p.zone, (x) => { x.msg = p.zone; });
    }, init, withDefaults([P.sel('zone', '', [], 'Zone2')], v)),
  },
  {
    id: 'ab', groupe: 'Bases', titre: 'Bande A / B et double veille',
    steps: () => build((sc) => {
      sc.step('✱ SCAN (appui court) : passe d\'une bande à l\'autre (la bande active est sur fond bleu).')
        .key('*', (x) => { x.main = x.main === 'a' ? 'b' : 'a'; });
      sc.step('# LOCK (appui court) : une seule bande affichée. Nouvel appui court : double veille.')
        .key('#', (x) => { x.dw = false; })
        .key('#', (x) => { x.dw = true; });
    }, init),
  },
  {
    id: 'dmrinfo', groupe: 'Bases', titre: '📘 Le numérique (DMR) : comment ça marche',
    note: 'Oui, la HD2 fait du numérique : DMR Tier II, en plus de l’analogique FM. Les deux modes coexistent canal par canal.',
    steps: () => build((sc) => {
      sc.step('La HD2 a deux modes : analogique FM (compatible avec tous les talkies : Baofeng, PMR446…) et numérique DMR '
        + '(voix codée, compatible avec les autres radios DMR : Motorola, Hytera, Retevis, Anytone…). L’écran indique « FM » (analogique) ou « DMR » (numérique) sur chaque bande.');
      sc.step('Le DMR découpe une fréquence en 2 créneaux de temps (slot 1 et slot 2) : deux conversations à la fois sur la même fréquence. '
        + 'Tout le groupe doit être sur le même slot (Band A / B Set → DMR Slot).');
      sc.step('Le code couleur (CC, de 0 à 15) joue le rôle d’une sous-tonalité numérique : il doit être identique sur toutes les radios '
        + 'du réseau (Band A / B Set → Color Code).');
      sc.step('Chaque radio a un identifiant (Radio ID). On appelle un contact : un groupe (Group Call, tout le groupe entend) '
        + 'ou une radio (Private Call). Le contact du canal se choisit dans Band A / B Set → Contacts. Option Promiscuous : recevoir tous les groupes et codes couleur.');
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
      + 'Manuel HD2 p. 9 : Contacts → ID, type (groupe / privé / tous), nom ; puis Band A / B Set → Contacts.',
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
      setting(sc, 'Band Set', BAND_SET, 28, ['Contact 1', nom], 'Contact 1', nom, (x) => { x.msg = `TX : ${nom}`; }, 'Le PTT appellera ce groupe.');
      const CC = Array.from({ length: 16 }, (_, i) => String(i));
      setting(sc, 'Band Set', BAND_SET, 19, CC, '1', p.cc, null, 'Même code couleur sur toutes les radios.');
      setting(sc, 'Band Set', BAND_SET, 23, ['Slot 1', 'Slot 2'], 'Slot 1', p.slot, null, 'Même slot sur toutes les radios.');
      sc.step(`6. Maintenez le PTT et parlez : toutes les radios réglées sur le groupe ${num} (même fréquence, CC ${p.cc}, ${p.slot}) vous entendent.`)
        .key('PTT', (x) => { x.msg = `Group Call ${num}`; }, 'long');
    }, () => ({ ...init(), digital: true }), withDefaults([{ id: 'nom', default: 'ALPHA' }, { id: 'id', default: '9' }, { id: 'cc', default: '1' }, { id: 'slot', default: 'Slot 1' }], v)),
  },
  {
    id: 'mode', groupe: 'Bases', titre: 'Analogique ↔ numérique (DMR)',
    note: 'En mode fréquence uniquement. En mode canal, le type est fixé par la programmation du canal.',
    steps: () => build((sc) => {
      sc.step('Appui long sur EXIT : passage en numérique (« DMR »).').key('EXIT', (x) => { x.digital = true; }, 'long');
      sc.step('Nouvel appui long sur EXIT : retour en analogique (« FM »).').key('EXIT', (x) => { x.digital = false; }, 'long');
    }, vfoInit),
  },
  {
    id: 'verrou', groupe: 'Bases', titre: 'Verrouiller / déverrouiller le clavier',
    note: 'Main Set → Key Lock (manuel ou auto) et Lock Mode (clavier, clavier + canal, clavier + canal + PTT).',
    steps: () => build((sc) => {
      sc.step('Appui long sur # LOCK : clavier verrouillé (cadenas en haut).').key('#', (x) => { x.lock = true; }, 'long');
      sc.step('Nouvel appui long sur # LOCK : clavier déverrouillé.').key('#', (x) => { x.lock = false; }, 'long');
    }, init),
  },
  {
    id: 'scan', groupe: 'Bases', titre: 'Balayage (scan)',
    note: 'Mode de reprise en VFO : Main Set → VFO Scan Mode (Time, Carrier, Search). Listes de balayage de canaux : par logiciel (CPS).',
    steps: () => build((sc) => {
      sc.step('Appui long sur ✱ SCAN : le balayage démarre.').key('*', (x) => { x.scan = true; }, 'long');
      sc.step('▲ / ▼ : change le sens du balayage. N\'importe quelle autre touche l\'arrête.')
        .key('▲', () => {})
        .key('EXIT', (x) => { x.scan = false; });
    }, init),
  },
  {
    id: 'alerte', groupe: 'Bases', titre: 'Alerte d\'urgence (bouton orange)',
    note: 'Type d\'alarme (sirène, normale, silencieuse…) : menu Emergency Alarm ; touche d\'alerte choisie dans le réglage du canal (par défaut le bouton du dessus).',
    steps: () => build((sc) => {
      sc.step('Appuyez sur le bouton orange du dessus : l\'alarme d\'urgence part selon le mode réglé.').key('SOS', (x) => { x.sos = true; x.msg = 'Emergency'; });
      sc.step('Pour arrêter : nouvel appui sur le bouton orange.').key('SOS', (x) => { x.sos = false; x.msg = null; });
    }, init),
  },

  // ---------------------------------------------------------------- Fréquences et canaux
  {
    id: 'frequence', groupe: 'Fréquences et canaux', titre: 'Saisir une fréquence (mode fréquence)',
    params: [P.freq('freq', 'Fréquence', '144.25000')],
    steps: (v) => build((sc, p) => { typeFreq(sc, analyse(p.freq), 'En mode fréquence (EXIT si besoin), tapez la fréquence au clavier :'); },
      vfoInit, withDefaults([P.freq('freq', '', '144.25000')], v)),
  },
  {
    id: 'ctcss', groupe: 'Fréquences et canaux', titre: 'Sous-tonalité CTCSS / DCS',
    note: 'Analogique uniquement. C-CDC = émission et réception ; R-CDC = réception seule ; T-CDC = émission seule.',
    params: [P.tone('88.5')],
    steps: (v) => build((sc, p) => {
      openTop(sc, 'Band Set');
      goItem(sc, BAND_SET, 12);
      sc.set((x) => { x.menu.value = 'OFF'; });
      sc.step('✱ SCAN : choix du type (CTCSS, DCS, DCS inversé) jusqu\'à « CTCSS ».').key('*', (x) => { x.menu.value = '67.0'; });
      const n = CTCSS.indexOf(p.tone);
      sc.step(`▼ jusqu'à « ${p.tone} », puis MENU.`);
      if (n > 0) sc.key('▼', (x) => { x.menu.value = p.tone; }, 'court', n);
      sc.key('MENU', (x) => { x.menu.value = null; cur(x).tone = p.tone; });
      exitMenu(sc);
    }, init, withDefaults([P.tone('88.5')], v)),
  },
  {
    id: 'memoire', groupe: 'Fréquences et canaux', titre: '★ Enregistrer un canal',
    note: 'Manuel p. 10 : « CH-2 » = canal déjà occupé, « 0006 » = canal libre.',
    params: [P.freq('freq', 'Fréquence', '144.25000'), P.ch(6)],
    steps: (v) => build((sc, p) => {
      const n = Math.min(3000, Math.max(1, Number(p.ch) || 1));
      typeFreq(sc, analyse(p.freq), '1. En mode fréquence, tapez la fréquence :');
      sc.step('2. Réglez si besoin la sous-tonalité (Band A / B Set → C-CDC), puis enregistrez.');
      openTop(sc, 'Main Set');
      goItem(sc, MAIN_SET, 20);
      const id = String(n).padStart(4, '0');
      sc.set((x) => { x.menu.value = '0001'; });
      sc.step(`Tapez ${String(n).split('').join(' ')} (ou ▲ / ▼) jusqu'à « ${id} », puis MENU.`);
      String(n).split('').forEach((c, i, a) => sc.key(c, (x) => { x.menu.value = a.slice(0, i + 1).join('').padStart(4, '0'); }));
      sc.key('MENU', (x) => { x.menu = null; x.msg = `Enregistré : CH-${n}`; });
    }, vfoInit, withDefaults([P.freq('freq', '', '144.25000'), P.ch(6)], v)),
  },
  {
    id: 'relais', groupe: 'Fréquences et canaux', titre: 'Relais : décalage d\'émission',
    note: 'Exemple du manuel : réception 439.2000, Shift Up « Minus », Shift Freq 08.0000 → émission 431.2000 MHz.',
    params: [P.freq('rx', 'Fréquence de RÉCEPTION', '439.20000'), P.freq('tx', 'Fréquence d\'ÉMISSION', '431.20000')],
    steps: (v) => build((sc, p) => {
      const o = offset(p.rx, p.tx);
      const dir = o.dir === '+' ? 'Plus' : o.dir === '-' ? 'Minus' : 'OFF';
      sc.step(`Réception ${o.rx.label} → émission ${o.tx.label} : décalage ${o.dir} ${o.display} MHz.`);
      typeFreq(sc, o.rx, 'En mode fréquence, tapez la fréquence de réception :');
      setting(sc, 'Band Set', BAND_SET, 17, ['OFF', 'Plus', 'Minus'], 'OFF', dir, (x) => { cur(x).shift = o.dir; });
      openTop(sc, 'Band Set');
      goItem(sc, BAND_SET, 18);
      sc.set((x) => { x.menu.value = '00.0000'; });
      sc.step(`Tapez l'écart ${o.display} MHz au clavier, puis MENU.`).key('0', (x) => { x.menu.value = o.display; }).key('MENU', (x) => { x.menu.value = null; });
      exitMenu(sc, 'EXIT : retour. L\'écran affiche la réception, l\'émission se fait sur la fréquence décalée.');
    }, vfoInit, withDefaults([P.freq('rx', '', '439.20000'), P.freq('tx', '', '431.20000')], v)),
  },
  {
    id: 'puissance', groupe: 'Fréquences et canaux', titre: 'Puissance d\'émission',
    note: '5 W maximum. Une touche latérale peut aussi être réglée sur « Power » ou « 0,5W Power » (Main Set → Key Define).',
    params: [P.sel('power', 'Puissance', POWERS, 'Low')],
    steps: (v) => build((sc, p) => { setting(sc, 'Band Set', BAND_SET, 6, POWERS, 'High', p.power, (x) => { x.power = p.power; }); },
      init, withDefaults([P.sel('power', '', POWERS, 'Low')], v)),
  },
  {
    id: 'bande', groupe: 'Fréquences et canaux', titre: 'Bande étroite / large (W/N)',
    note: 'Analogique uniquement. PMR446 et la plupart des réseaux airsoft : Narrow (12,5 kHz).',
    params: [P.sel('bw', 'Bande', ['Narrow', 'Wide'], 'Narrow')],
    steps: (v) => build((sc, p) => {
      setting(sc, 'Band Set', BAND_SET, 9, ['Narrow', 'Wide'], 'Wide', p.bw, (x) => { cur(x).bw = p.bw[0]; });
    }, init, withDefaults([P.sel('bw', '', ['Narrow', 'Wide'], 'Narrow')], v)),
  },
  {
    id: 'pas', groupe: 'Fréquences et canaux', titre: 'Pas de fréquence (Step)',
    params: [P.sel('step', 'Pas', STEPS, '6.25K')],
    steps: (v) => build((sc, p) => { setting(sc, 'Band Set', BAND_SET, 5, STEPS, '12.5K', p.step); },
      init, withDefaults([P.sel('step', '', STEPS, '6.25K')], v)),
  },
  {
    id: 'dmr', groupe: 'Fréquences et canaux', titre: 'DMR : code couleur et slot',
    note: 'Numérique uniquement : toutes les radios d\'un même réseau doivent avoir le même code couleur et le même slot.',
    params: [P.sel('cc', 'Code couleur', Array.from({ length: 16 }, (_, i) => String(i)), '1'), P.sel('slot', 'Slot', ['Slot 1', 'Slot 2'], 'Slot 1')],
    steps: (v) => build((sc, p) => {
      const CC = Array.from({ length: 16 }, (_, i) => String(i));
      setting(sc, 'Band Set', BAND_SET, 19, CC, '1', p.cc);
      setting(sc, 'Band Set', BAND_SET, 23, ['Slot 1', 'Slot 2'], 'Slot 1', p.slot);
    }, () => ({ ...init(), digital: true }), withDefaults([P.sel('cc', '', [], '1'), P.sel('slot', '', [], 'Slot 1')], v)),
  },
  {
    id: 'promiscuous', groupe: 'Fréquences et canaux', titre: 'DMR : tout écouter (Promiscuous)',
    note: 'Reçoit tous les groupes (24), tous les appels privés (25) et tous les codes couleur (26) sur le canal numérique.',
    steps: () => build((sc) => {
      setting(sc, 'Band Set', BAND_SET, 24, ONOFF, 'OFF', 'ON', null, 'Tous les groupes reçus.');
      setting(sc, 'Band Set', BAND_SET, 25, ONOFF, 'OFF', 'ON', null, 'Tous les appels privés reçus.');
      setting(sc, 'Band Set', BAND_SET, 26, ONOFF, 'OFF', 'ON', null, 'Tous les codes couleur reçus.');
    }, () => ({ ...init(), digital: true })),
  },

  // ---------------------------------------------------------------- Réglages
  {
    id: 'sql', groupe: 'Réglages', titre: 'Squelch (silencieux)',
    note: 'Niveaux 0 à 9. Plus le niveau est élevé, plus le souffle est coupé, mais seuls les signaux forts passent.',
    params: [P.sel('sql', 'Niveau', SQL, '3')],
    steps: (v) => build((sc, p) => { setting(sc, 'Main Set', MAIN_SET, 1, SQL, '1', p.sql); }, init, withDefaults([P.sel('sql', '', SQL, '3')], v)),
  },
  {
    id: 'bluetooth', groupe: 'Réglages', titre: 'Oreillette Bluetooth',
    note: 'Oreillette : maintenez son bouton marche 5 s pour la mettre en appairage. Ensuite, l\'appairage se refait seul à l\'allumage.',
    steps: () => build((sc) => {
      setting(sc, 'Main Set', MAIN_SET, 4, ONOFF, 'OFF', 'ON', (x) => { x.bt = true; }, 'Bluetooth activé.');
      openTop(sc, 'Main Set');
      goItem(sc, MAIN_SET, 5);
      sc.step('Oreillette en appairage : MENU pour confirmer « BTRebind ». L\'icône Bluetooth passe au rouge une fois connectée.')
        .key('MENU', (x) => { x.menu = null; x.msg = 'BT connecté'; });
    }, init),
  },
  {
    id: 'doubleptt', groupe: 'Réglages', titre: 'Double PTT (touche latérale = 2e alternat)',
    note: 'Quand Double PTT est actif, la fonction programmée de la touche latérale ne marche plus.',
    steps: () => build((sc) => { setting(sc, 'Main Set', MAIN_SET, 3, ONOFF, 'OFF', 'ON'); }, init),
  },
  {
    id: 'discret', groupe: 'Réglages', titre: 'Mode discret : bips, voix et fin d\'émission',
    steps: () => build((sc) => {
      setting(sc, 'Main Set', MAIN_SET, 14, ONOFF, 'ON', 'OFF', null, 'Bips des touches coupés.');
      setting(sc, 'Main Set', MAIN_SET, 6, ONOFF, 'ON', 'OFF', null, 'Annonces vocales coupées.');
      setting(sc, 'Main Set', MAIN_SET, 22, ONOFF, 'ON', 'OFF', null, 'Plus de tonalité de fin d\'émission (Roger Beep).');
    }, init),
  },
  {
    id: 'eclairage', groupe: 'Réglages', titre: 'Rétroéclairage et luminosité',
    note: 'Backlight : 1 à 120 s ou Cont (toujours allumé). Brightness : niveaux 1 à 10.',
    params: [P.sel('bl', 'Durée', LIGHT, '20S'), P.sel('br', 'Luminosité', BRIGHT, '5')],
    steps: (v) => build((sc, p) => {
      setting(sc, 'Main Set', MAIN_SET, 12, LIGHT, '10S', p.bl);
      setting(sc, 'Main Set', MAIN_SET, 13, BRIGHT, '10', p.br);
    }, init, withDefaults([P.sel('bl', '', LIGHT, '20S'), P.sel('br', '', BRIGHT, '5')], v)),
  },
  {
    id: 'nuit', groupe: 'Réglages', titre: 'Mode nuit',
    steps: () => build((sc) => { setting(sc, 'Main Set', MAIN_SET, 29, ONOFF, 'OFF', 'ON', (x) => { x.night = true; }, 'Écran assombri.'); }, init),
  },
  {
    id: 'gps', groupe: 'Réglages', titre: 'GPS (canal numérique)',
    note: 'Manuel p. 13-14 : GPS ON, puis RxGPSInfo et TxGPSInfo ON. Position des autres HD1 / HD2 reçue avec la voix.',
    steps: () => build((sc) => {
      setting(sc, 'Band Set', BAND_SET, 2, ONOFF, 'OFF', 'ON', (x) => { x.gps = true; });
      setting(sc, 'Band Set', BAND_SET, 3, ONOFF, 'OFF', 'ON');
      setting(sc, 'Band Set', BAND_SET, 4, ONOFF, 'OFF', 'ON', null, 'Sortez à découvert jusqu\'à l\'apparition de l\'icône GPS.');
    }, () => ({ ...init(), digital: true })),
  },
  {
    id: 'fm', groupe: 'Réglages', titre: 'Radio FM',
    steps: () => build((sc) => {
      openTop(sc, 'Radio');
      sc.set((x) => { x.menu.item = 'FM Radio'; x.menu.value = '98.5 MHz'; });
      sc.step('MENU : allume ou coupe la radio FM. Appui long sur ✱ SCAN : recherche des stations.')
        .key('MENU', () => {})
        .key('*', (x) => { x.menu.value = '102.3 MHz'; }, 'long');
      sc.step('EXIT pour quitter.').key('EXIT', (x) => { x.menu = null; });
    }, init),
  },
];

export const HD2 = {
  id: 'hd2',
  marque: 'Ailunce',
  nom: 'HD2',
  description: 'Numérique DMR (Tier II) + analogique FM, bibande VHF / UHF, 5 W, double veille, 3000 canaux, Bluetooth, GPS, bouton d\'alerte.',
  keys: KEYS,
  actions: ACTIONS,
  figure,
  nested,
  ratio: '300 / 720',
  avertissement: 'D\'après le manuel Ailunce HD2 V3 (anglais). Non précisés par le manuel, donc à vérifier sur votre radio : '
    + 'ordre exact des entrées du menu principal, valeurs exactes du rétroéclairage. Le manuel indique « Band A Set » ou '
    + '« Band B Set » selon la bande réglée. La plupart des réglages se font aussi par le logiciel (CPS). '
    + 'Ce n\'est pas un talkie-walkie PMR446 en libre usage : renseignez-vous avant d\'émettre (ANFR).',
};
