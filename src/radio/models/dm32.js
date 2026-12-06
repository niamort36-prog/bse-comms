// Baofeng DM-32 (DM-32UV) : radio numérique DMR + analogique, écran couleur 2".
// Source : manuel utilisateur DM-32UV (Baofeng, 57 p.) — touches, menus, procédures.
// Dessin et écran d'accueil d'après une photo de face (DM-32UV) : touche ≡ OK à gauche,
// grande bascule (▲ ▼, P1 / P2), touche maison ↩ à droite ; clavier 3 × 4 (lettres en vert) ;
// PTT + SK1 + SK2 sur le côté ; dessus : antenne, sélecteur de canal, VOLUME/marche.
import { scenario } from '../builder.js';
import { tftSvg } from '../tft.js';
import { analyse, offset, CTCSS } from '../freq.js';

// ------------------------------------------------------------------ menus (ordre du manuel)
const MAIN_DIG = ['Talk Group', 'Scan', 'Zone', 'SMS', 'Call Log', 'Settings', 'Record'];
const MAIN_ANA = ['Scan', 'Zone', 'Settings'];
const MAIN_VFO = ['Scan', 'Settings'];
const SETTINGS = ['Radio Set', 'Channel Set', 'Device Info'];
const RADIO_SET = ['Voice Func', 'Key Func', 'Display Func', 'Other Func'];
const VOICE_FUNC = ['Radio Silent', 'Battery Low', 'Key Tone', 'SMS Prompt', 'Group Call', 'Private Call', 'Call End', 'Talk Permit', 'StartUp Sound', 'Voice Prompt', 'Analog Roger'];
const OTHER_FUNC = ['Auto Power off', 'TX Timer', 'TOT Predict', 'VOX', 'VOX Delay', 'Talk Around', 'Ana MIC Gain', 'Digi MIC Gain', 'Freq Step', 'Power Save', 'FM Radio', 'FM Radio Moni', 'Weather Alarm', 'TBST Sel', 'Tail', 'Ana SQL Level', 'SMS Format', 'PrivateCall Match', 'GroupCall Match'];
const CHSET_DIG = ['RX Frequency', 'TX Frequency', 'TX Power', 'TX Contact', 'Color Code', 'Time Slot', 'Radio ID', 'Channel Type', 'Double Slot', 'Channel Name', 'Rx Group List', 'New Channel', 'Digital Encryption'];
const CHSET_ANA = ['RX Frequency', 'CTCSS/DCS', 'TX Frequency', 'TX Power', 'Band Width', 'Optional Signal', 'PTT ID', 'RX Squelch Mode', 'SFT-D', 'Freq Offset', 'Channel Type', 'Channel Name', 'New Channel'];
const TALK_GROUP = ['Contact List', 'New Contact', 'Manual Dial', 'CSV Contacts', 'Talker Alias'];
const SMS = ['InBox', 'New Msg', 'OutBox', 'Quick Text', 'DraftBox'];
const ZONE_OPTS = ['Select', 'Channel List', 'Add Channel', 'Edit Name'];
const CH_TYPES = [['ANA', 'Analog'], ['DIG', 'Digital'], ['A+D', 'A+D TX A'], ['D+A', 'D+A TX D']];
const POWERS = [['H', 'High'], ['M', 'Middle'], ['L', 'Low']];
export const ZONES = ['AIRSOFT', 'PMR446', 'RELAIS'];
export const CONTACTS = ['GROUPE 1', 'ALPHA', 'BRAVO', 'ORGA'];

// ------------------------------------------------------------------ touches (dessin d'après photo, viewBox 0 0 300 830)
const KX = [60, 124, 188]; // colonnes du clavier
const KY = [518, 556, 594, 632]; // lignes du clavier
const kp = (id, label, sub, c, r) => ({ id, label, sub, x: KX[c], y: KY[r], w: 54, h: 30 });
const KEYS = [
  // Bloc de navigation : ≡ OK à gauche, bascule (▲ ▼ au centre, P1 / P2 sur les côtés), maison / retour à droite
  { id: 'MENU', label: '≡', sub: 'OK', x: 58, y: 423, w: 40, h: 78, color: 'nav' },
  { id: 'P1', label: 'P1', x: 106, y: 447, w: 28, h: 30, rocker: true },
  { id: '▲', label: '▲', x: 134, y: 423, w: 32, h: 26, rocker: true },
  { id: '▼', label: '▼', x: 134, y: 475, w: 32, h: 26, rocker: true },
  { id: 'P2', label: 'P2', x: 166, y: 447, w: 28, h: 30, rocker: true },
  { id: 'BACK', label: '⌂', sub: '↩', x: 202, y: 423, w: 40, h: 78, color: 'nav' },
  kp('1', '1', '!<', 0, 0), kp('2', '2', 'ABC', 1, 0), kp('3', '3', 'DEF', 2, 0),
  kp('4', '4', 'GHI', 0, 1), kp('5', '5', 'JKL', 1, 1), kp('6', '6', 'MNO', 2, 1),
  kp('7', '7', 'PQRS', 0, 2), kp('8', '8', 'TUV', 1, 2), kp('9', '9', 'WXYZ', 2, 2),
  kp('*', '✱', 'LOCK', 0, 3), kp('0', '0', '␣', 1, 3), kp('#', '#', '↑', 2, 3),
  { id: 'PTT', label: 'PTT', x: 4, y: 300, w: 14, h: 96, side: true },
  { id: 'SK1', label: 'SK1', x: 6, y: 432, w: 12, h: 32, side: true },
  { id: 'SK2', label: 'SK2', x: 6, y: 484, w: 12, h: 30, side: true },
  { id: 'CH', label: 'CH', x: 128, y: 14, w: 46, h: 122, knob: 'tall' },
  { id: 'VOL', label: 'VOL', x: 212, y: 66, w: 66, h: 70, knob: 'big' },
];
const LCD = { x: 80, y: 207, w: 141, h: 188 };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Petit cadenas vert (touche ✱). */
const lockIcon = (x, y) => `<g fill="#3fbf6a"><rect x="${x - 4}" y="${y - 1}" width="8" height="7" rx="1"/>
  <path d="M${x - 2.5} ${y - 1} v-2.5 a2.5 2.5 0 0 1 5 0 V${y - 1}" stroke="#3fbf6a" stroke-width="1.6" fill="none"/></g>`;

const DEFS = `<defs>
  <linearGradient id="dm-green" x1="0" x2="1"><stop offset="0" stop-color="#2c4430"/><stop offset=".25" stop-color="#4f7356"/><stop offset=".5" stop-color="#3d5c44"/>
    <stop offset=".75" stop-color="#4f7356"/><stop offset="1" stop-color="#2c4430"/></linearGradient>
  <linearGradient id="dm-body" x1="0" x2="1"><stop offset="0" stop-color="#070707"/><stop offset=".06" stop-color="#262626"/>
    <stop offset=".18" stop-color="#151515"/><stop offset=".82" stop-color="#151515"/><stop offset=".94" stop-color="#262626"/><stop offset="1" stop-color="#070707"/></linearGradient>
  <linearGradient id="dm-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4a4a"/><stop offset=".5" stop-color="#303030"/><stop offset="1" stop-color="#1c1c1c"/></linearGradient>
  <linearGradient id="dm-knob" x1="0" x2="1"><stop offset="0" stop-color="#050505"/><stop offset=".4" stop-color="#3a3a3a"/><stop offset="1" stop-color="#050505"/></linearGradient>
  <linearGradient id="dm-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0f0f0"/><stop offset=".5" stop-color="#9a9a9a"/><stop offset="1" stop-color="#dcdcdc"/></linearGradient>
  <linearGradient id="dm-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".4" stop-color="#fff" stop-opacity=".02"/><stop offset=".41" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="dm-copper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e7ad7c"/><stop offset="1" stop-color="#b9764a"/></linearGradient>
</defs>`;

function keySvg(k) {
  if (k.knob === 'tall') {
    // Sélecteur de canal : cylindre haut, cranté, plus fin vers le haut
    const ridges = Array.from({ length: 7 }, (_, i) =>
      `<rect x="${k.x + 10 + i * 4}" y="${k.y + 10}" width="2" height="${k.h - 52}" fill="#000" opacity=".8"/>`).join('');
    return `<g data-key="${esc(k.id)}">
      <path d="M${k.x + 12} ${k.y + 4} q${(k.w - 24) / 2} -6 ${k.w - 24} 0 l4 ${k.h - 52} h-${k.w - 16} z" fill="url(#dm-knob)" stroke="#000"/>${ridges}
      <rect x="${k.x + 4}" y="${k.y + k.h - 48}" width="${k.w - 8}" height="20" rx="3" fill="url(#dm-knob)" stroke="#000"/>
      ${Array.from({ length: 10 }, (_, i) => `<line x1="${k.x + 7 + i * 3.6}" y1="${k.y + k.h - 46}" x2="${k.x + 7 + i * 3.6}" y2="${k.y + k.h - 30}" stroke="#000"/>`).join('')}
      <rect x="${k.x}" y="${k.y + k.h - 28}" width="${k.w}" height="28" rx="4" fill="#0e0e0e" stroke="#2a2a2a"/>
      <text x="${k.x + k.w / 2}" y="${k.y - 2}" text-anchor="middle" class="rk-sub">CH</text></g>`;
  }
  if (k.knob === 'big') {
    // Bouton volume : gros cylindre moleté
    const ridges = Array.from({ length: 12 }, (_, i) =>
      `<rect x="${k.x + 4 + i * 5}" y="${k.y + 6}" width="2.4" height="${k.h - 30}" fill="#000" opacity=".75"/>`).join('');
    return `<g data-key="${esc(k.id)}">
      <rect x="${k.x + 6}" y="${k.y + k.h - 22}" width="${k.w - 12}" height="22" fill="#0e0e0e" stroke="#2a2a2a"/>
      <rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h - 20}" rx="10" fill="url(#dm-knob)" stroke="#000"/>${ridges}
      <ellipse cx="${k.x + k.w / 2}" cy="${k.y + 4}" rx="${k.w / 2 - 4}" ry="4" fill="#2c2c2c"/>
      <text x="${k.x + k.w / 2}" y="${k.y - 4}" text-anchor="middle" class="rk-sub">VOL</text></g>`;
  }
  if (k.side) {
    return `<g data-key="${esc(k.id)}"><rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="5" fill="url(#dm-knob)" stroke="#000"/>
      ${k.id === 'PTT' ? Array.from({ length: 8 }, (_, i) => `<line x1="${k.x + 2}" y1="${k.y + 12 + i * 10}" x2="${k.x + k.w - 2}" y2="${k.y + 12 + i * 10}" stroke="#000" stroke-width="1.4"/>`).join('') : ''}
      <text transform="translate(${k.x + k.w + 9} ${k.y + k.h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(k.label)}</text></g>`;
  }
  if (k.rocker) {
    // Zone de la grande bascule (dessinée une seule fois dans figure)
    const big = k.id === 'P1' || k.id === 'P2';
    if (big) {
      return `<g data-key="${esc(k.id)}"><rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" fill="transparent"/>
        <text x="${k.x + k.w / 2}" y="${k.y + k.h / 2 + 6}" text-anchor="middle" class="rk-p">${esc(k.label)}</text></g>`;
    }
    const cx = k.x + k.w / 2;
    const cy = k.y + k.h / 2;
    return `<g data-key="${esc(k.id)}"><rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" fill="transparent"/>
      <path d="${k.id === '▲' ? `M${cx - 8} ${cy + 4} L${cx} ${cy - 4} L${cx + 8} ${cy + 4} Z` : `M${cx - 8} ${cy - 4} L${cx} ${cy + 4} L${cx + 8} ${cy - 4} Z`}" fill="#f4f4f4"/></g>`;
  }
  if (k.color === 'nav') {
    const icon = k.id === 'MENU'
      ? `<g fill="#f2f2f2"><rect x="${k.x + 11}" y="${k.y + 24}" width="4" height="4" rx="1"/><rect x="${k.x + 17}" y="${k.y + 24}" width="13" height="4" rx="1"/>
         <rect x="${k.x + 11}" y="${k.y + 31}" width="4" height="4" rx="1"/><rect x="${k.x + 17}" y="${k.y + 31}" width="13" height="4" rx="1"/>
         <rect x="${k.x + 11}" y="${k.y + 38}" width="4" height="4" rx="1"/><rect x="${k.x + 17}" y="${k.y + 38}" width="13" height="4" rx="1"/></g>
         <text x="${k.x + k.w / 2}" y="${k.y + 60}" text-anchor="middle" class="rk-fn" style="fill:#ddd">OK</text>`
      : `<path d="M${k.x + 20} ${k.y + 20} l11 10 h-3.5 v10 h-15 v-10 h-3.5 z" fill="#3fbf6a"/>
         <text x="${k.x + k.w / 2}" y="${k.y + 62}" text-anchor="middle" class="rk-label" style="fill:#3fbf6a">↩</text>`;
    return `<g data-key="${esc(k.id)}"><rect x="${k.x - 1.5}" y="${k.y - 1}" width="${k.w + 3}" height="${k.h + 3}" rx="10" fill="#050505"/>
      <rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="9" fill="url(#dm-key)" stroke="#5a5a5a" stroke-width=".8"/>
      <rect x="${k.x + 4}" y="${k.y + 3}" width="${k.w - 8}" height="${k.h / 2 - 6}" rx="6" fill="#fff" opacity=".06"/>${icon}</g>`;
  }
  // Touche du clavier : galet gris, chiffre blanc, lettres / fonction en vert
  const sub = k.sub === 'LOCK' ? lockIcon(k.x + 38, k.y + 15)
    : `<text x="${k.x + 37}" y="${k.y + 20}" text-anchor="middle" class="rk-fn" style="fill:#3fbf6a">${esc(k.sub)}</text>`;
  return `<g data-key="${esc(k.id)}"><rect x="${k.x - 1.5}" y="${k.y - 1}" width="${k.w + 3}" height="${k.h + 3}" rx="15" fill="#050505"/>
    <rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="14" fill="url(#dm-key)" stroke="#5a5a5a" stroke-width=".8"/>
    <rect x="${k.x + 6}" y="${k.y + 2}" width="${k.w - 12}" height="${k.h / 2 - 3}" rx="7" fill="#fff" opacity=".06"/>
    <text x="${k.x + 16}" y="${k.y + 21}" text-anchor="middle" class="rk-digit">${esc(k.label)}</text>${sub}</g>`;
}

/** Écran inséré dans le dessin. */
function nested(screen) {
  return tftSvg(screen).replace('<svg ', `<svg x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" `);
}

/** Dessin complet de la DM-32 (d'après une photo de face). */
function figure(screen) {
  return `<svg viewBox="0 0 300 830" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="Baofeng DM-32">
    ${DEFS}
    <!-- Antenne (à gauche) -->
    <rect x="26" y="0" width="50" height="150" rx="8" fill="url(#dm-knob)"/>
    <!-- Flancs verts (caoutchouc) -->
    <path d="M24 150 h252 q16 0 16 22 v560 q0 22 -16 22 h-252 q-16 0 -16 -22 v-560 q0 -22 16 -22 z" fill="url(#dm-green)" stroke="#1f3224" stroke-width="2"/>
    <!-- Façade noire granitée, épaulement en haut -->
    <path d="M40 136 h220 q20 0 20 20 v596 q0 20 -20 20 h-220 q-20 0 -20 -20 v-596 q0 -20 20 -20 z" fill="url(#dm-body)" stroke="#000" stroke-width="2"/>
    <path d="M44 142 h212" stroke="#3a3a3a" stroke-width="1.4"/>
    <!-- Plaque BAOFENG chromée -->
    <rect x="80" y="150" width="142" height="26" rx="13" fill="#0a0a0a" stroke="#555"/>
    <rect x="84" y="153" width="134" height="20" rx="10" fill="url(#dm-plate)"/>
    <text x="151" y="168" text-anchor="middle" class="rk-brand" style="fill:#151515;font-style:italic">BAOFENG</text>
    <!-- Cadre de l'écran -->
    <rect x="${LCD.x - 12}" y="${LCD.y - 12}" width="${LCD.w + 24}" height="${LCD.h + 24}" rx="18" fill="#050505" stroke="#333" stroke-width="1.5"/>
    <g id="lcd-slot">${nested(screen)}</g>
    <rect x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" fill="url(#dm-glass)" pointer-events="none"/>
    <!-- Grande bascule P1 / ▲ ▼ / P2 : 4 facettes -->
    <rect x="104" y="421" width="92" height="82" rx="11" fill="#050505"/>
    <rect x="106" y="423" width="88" height="78" rx="10" fill="#2e2e2e" stroke="#5a5a5a" stroke-width=".8"/>
    <path d="M110 427 L150 455 L190 427 Z" fill="#454545"/><path d="M110 497 L150 469 L190 497 Z" fill="#232323"/>
    <path d="M110 427 L150 455 V469 L110 497 Z" fill="#383838"/><path d="M190 427 L150 455 V469 L190 497 Z" fill="#2a2a2a"/>
    <rect x="136" y="453" width="28" height="18" rx="3" fill="#333"/>
    ${KEYS.map(keySvg).join('')}
    <!-- Bas : jonction batterie et contacts de charge -->
    <rect x="22" y="700" width="256" height="6" fill="#050505"/>
    <path d="M30 744 h240" stroke="#2c2c2c" stroke-width="2"/>
    <rect x="22" y="752" width="256" height="70" rx="12" fill="url(#dm-body)" stroke="#000"/>
    ${[68, 104, 180, 214].map((x) => `<rect x="${x}" y="768" width="18" height="28" rx="2" fill="url(#dm-copper)" stroke="#8a5530" stroke-width=".6"/>`).join('')}
    <g id="rk-hl"></g>
  </svg>`;
}

// ------------------------------------------------------------------ état et écran
const init = () => ({
  view: 'home', mode: 'mr', main: 'a', dual: true, icons: ['DW'], bars: 4, time: '14:32',
  a: { zone: 'AIRSOFT', ch: 1, name: 'ALPHA', type: 'DIG', freq: '446.00625', cc: 1, ts: 1, contact: 'GROUPE 1', power: 'H', color: '#ffffff' },
  b: { zone: 'AIRSOFT', ch: 2, name: 'PMR 1', type: 'ANA', freq: '446.00625', tone: '', bw: 'N', power: 'L', color: '#ffffff' },
  menu: null, stack: [], edit: null, popup: null, channels: 2,
});
const anaInit = () => ({ ...init(), main: 'b' });
const model = { screen: (s) => JSON.parse(JSON.stringify(s)) };

const cur = (s) => s[s.main];
const mainList = (s) => (s.mode === 'vfo' ? MAIN_VFO : cur(s).type === 'ANA' || cur(s).type === 'A+D' ? MAIN_ANA : MAIN_DIG);
const chsetList = (s) => (cur(s).type === 'ANA' || cur(s).type === 'A+D' ? CHSET_ANA : CHSET_DIG);

// ------------------------------------------------------------------ assistants de navigation
/** Un « pilote » de menus au-dessus du scénario : MENU, ▼ × n, OK, RETOUR. */
function nav(sc) {
  const s = sc.state;
  const api = {
    open(text = 'Appuyez sur la touche ≡ OK (à gauche sous l\'écran) : le menu principal s\'affiche.') {
      sc.step(text).key('MENU', (x) => { x.view = 'menu'; x.stack = []; x.menu = { title: 'Menu', items: mainList(x), sel: 0 }; });
      return api;
    },
    /** Descend / monte jusqu'à l'élément `label`, puis OK pour y entrer (`next` = sous-menu ou action). */
    go(label, next, text) {
      const idx = s.menu.items.findIndex((it) => (typeof it === 'string' ? it : it.label) === label);
      const d = idx - s.menu.sel;
      const moves = d ? `appuyez ${Math.abs(d) > 1 ? `${Math.abs(d)} fois ` : ''}sur ${d > 0 ? '▼' : '▲'} jusqu'à « ${label} », puis ` : '';
      sc.step(text ?? `${moves ? moves[0].toUpperCase() + moves.slice(1) : ''}${moves ? 'touche ≡ OK.' : `« ${label} » est sélectionné : touche ≡ OK.`}`);
      if (d) sc.key(d > 0 ? '▼' : '▲', (x) => { x.menu.sel = idx; }, 'court', Math.abs(d));
      sc.key('MENU', (x) => { next?.(x); });
      return api;
    },
    /** Ouvre une liste de valeurs (sous-menu). */
    list(title, items, sel = 0) {
      return (x) => { x.stack.push(x.menu); x.menu = { title, items, sel }; };
    },
    /** Retour à l'écran d'accueil. */
    home(text = 'Appuyez sur la touche ↩ (maison, à droite sous l\'écran) jusqu\'à revenir à l\'écran d\'accueil.') {
      const depth = s.stack.length + 1;
      sc.step(text).key('BACK', (x) => { x.view = 'home'; x.menu = null; x.stack = []; x.edit = null; x.popup = null; }, 'court', depth);
      return api;
    },
    /** Message temporaire (« Add success »). */
    popup(msg) {
      sc.set((x) => { x.view = 'popup'; x.popup = msg; });
      return api;
    },
  };
  return api;
}

/** Touches et nombre d'appuis pour écrire un caractère (clavier multi-appui). */
const T9 = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ', 0: ' ' };
function charKey(ch) {
  for (const [k, letters] of Object.entries(T9)) {
    const i = letters.indexOf(ch);
    if (i >= 0) return [k, i + 1];
  }
  return null;
}

/** Saisie d'un texte (nom, SMS) : lettres en multi-appui, # pour passer en chiffres. */
function typeText(sc, text) {
  let ime = sc.state.edit.ime ?? 'ABC';
  let value = '';
  for (const ch of text.toUpperCase()) {
    const isDigit = /\d/.test(ch);
    if (isDigit !== (ime === '123')) {
      ime = isDigit ? '123' : 'ABC';
      const imeNow = ime;
      sc.step(`Appuyez sur # pour passer en saisie ${isDigit ? 'de chiffres (123)' : 'de lettres (ABC)'}.`)
        .key('#', (x) => { x.edit.ime = imeNow; });
    }
    value += ch;
    const v = value;
    if (isDigit) {
      sc.step(`Tapez ${ch}.`).key(ch, (x) => { x.edit.value = v; });
    } else {
      const kc = charKey(ch);
      if (!kc) continue;
      const [k, n] = kc;
      sc.step(ch === ' ' ? 'Touche 0 : espace.' : `« ${ch} » : touche ${k}${n > 1 ? `, ${n} fois de suite` : ''}. (Attendez une seconde avant une autre lettre sur la même touche.)`)
        .key(k, (x) => { x.edit.value = v; }, 'court', n);
    }
  }
}

/** Saisie d'une fréquence chiffre par chiffre (la radio place le point). */
function typeFreq(sc, f, title, label) {
  const digits = f.label.replace('.', '').replace(/0+$/, '').padEnd(4, '0').split('');
  sc.set((x) => { x.view = 'edit'; x.edit = { title, label, value: '', ime: '123' }; });
  let typed = '';
  sc.step(`Tapez ${digits.slice(0, 3).join(' ')} puis ${digits.slice(3).join(' ')} (${f.label} MHz).`);
  digits.forEach((d, i) => {
    typed += d;
    const shown = typed.length > 3 ? `${typed.slice(0, 3)}.${typed.slice(3)}` : typed;
    sc.key(d, (x) => { x.edit.value = i === digits.length - 1 ? f.label : shown; });
  });
}

function build(fn, initFn, p = {}) {
  const sc = scenario(model, initFn());
  fn(sc, nav(sc), p);
  return sc.build();
}
const withDefaults = (params, v = {}) => Object.fromEntries(params.map((x) => [x.id, v[x.id] ?? x.default]));
const P = {
  freq: (id, label, def) => ({ id, type: 'freq', label, default: def }),
  ch: (def = 3) => ({ id: 'ch', type: 'channel', label: 'Numéro de canal', default: def }),
  sel: (id, label, options, def) => ({ id, type: 'select', label, options, default: def }),
  text: (id, label, def, max = 10) => ({ id, type: 'text', label, default: def, max }),
  tone: (def = '88.5') => ({ id: 'tone', type: 'tone', label: 'CTCSS', default: def }),
};

/** Réglage « Channel Set » : MENU > Settings > Channel Set > item > valeur. */
function channelSet(sc, n, item, title, items, targetIdx, apply) {
  n.open();
  n.go('Settings', n.list('Settings', SETTINGS));
  n.go('Channel Set', n.list('Channel Set', chsetList(sc.state)));
  n.go(item, n.list(title, items, 0));
  const d = targetIdx;
  const label = typeof items[targetIdx] === 'string' ? items[targetIdx] : items[targetIdx].label;
  sc.step(`${d ? `Appuyez ${d > 1 ? `${d} fois ` : ''}sur ▼ jusqu'à « ${label} », puis` : `« ${label} » est sélectionné :`} touche ≡ OK pour enregistrer.`);
  if (d) sc.key('▼', (x) => { x.menu.sel = targetIdx; }, 'court', d);
  sc.key('MENU', (x) => { apply(x); x.menu = x.stack.pop(); });
  n.home();
}

// ------------------------------------------------------------------ procédures
export const ACTIONS = [
  // ---------------------------------------------------------------- Bases
  {
    id: 'allumer', groupe: 'Bases', titre: 'Allumer et régler le volume',
    steps: () => build((sc) => {
      sc.set((x) => { x.off = true; });
      sc.step('Tournez le bouton VOLUME (sur le dessus, à droite) dans le sens horaire jusqu\'au « clic » : message de démarrage puis bip.')
        .key('VOL', (x) => { x.off = false; }, 'tourner');
      sc.step('Continuez à tourner VOLUME pour régler le son (le niveau s\'affiche pendant le réglage). Pour éteindre : tournez à fond dans l\'autre sens (« Powering Down… »).');
    }, init),
  },
  {
    id: 'canal', groupe: 'Bases', titre: 'Changer de canal',
    note: 'En mode Canal. Un canal est soit analogique, soit numérique.',
    params: [P.ch(3), P.text('name', 'Nom du canal (affichage)', 'CHARLIE', 10)],
    steps: (v) => build((sc, n, p) => {
      sc.step('Méthode 1 : tournez le sélecteur de canal (sur le dessus, au centre).')
        .key('CH', (x) => { x.a.ch = 2; x.a.name = 'BRAVO'; }, 'tourner');
      const d = String(p.ch).padStart(3, '0').split('');
      sc.step(`Méthode 2 : tapez le numéro sur 3 chiffres : ${d.join(' ')}.`);
      d.forEach((c, i) => sc.key(c, (x) => { if (i === 2) { x.a.ch = Number(p.ch); x.a.name = p.name; } }));
      sc.step(`Canal ${Number(p.ch)} « ${p.name} » affiché.`);
    }, init, withDefaults([P.ch(3), P.text('name', '', 'CHARLIE')], v)),
  },
  {
    id: 'zone', groupe: 'Bases', titre: 'Changer de zone',
    note: 'Une zone = un groupe de 64 canaux max. (250 zones).',
    params: [P.sel('zone', 'Zone', ZONES, 'PMR446')],
    steps: (v) => build((sc, n, p) => {
      n.open();
      n.go('Zone', n.list('Zone', ['Zone List', 'Add Zone']));
      n.go('Zone List', n.list('Zone List', ZONES, ZONES.indexOf(sc.state.a.zone)));
      n.go(p.zone, n.list(p.zone, ZONE_OPTS));
      n.go('Select', (x) => { x.a.zone = p.zone; x.b.zone = p.zone; x.a.ch = 1; x.view = 'home'; x.menu = null; x.stack = []; },
        '« Select » : touche ≡ OK. La radio passe sur la zone choisie.');
    }, init, withDefaults([P.sel('zone', '', ZONES, 'PMR446')], v)),
  },
  {
    id: 'ab', groupe: 'Bases', titre: 'Bande principale A / B',
    note: 'Le triangle rouge ▶ indique la bande principale (celle où l\'on émet).',
    steps: () => build((sc) => {
      sc.step('Appui court sur la touche ↩ (maison) : la bande B devient principale.').key('BACK', (x) => { x.main = 'b'; });
      sc.step('Nouvel appui court : retour sur la bande A.').key('BACK', (x) => { x.main = 'a'; });
    }, init),
  },
  {
    id: 'vfomr', groupe: 'Bases', titre: 'Mode Fréquence (VFO) ↔ Canal',
    steps: () => build((sc) => {
      sc.step('Appui LONG sur la touche ↩ (maison) : mode Fréquence, « VFO » s\'affiche et la fréquence remplace le nom.')
        .key('BACK', (x) => { x.mode = 'vfo'; }, 'long');
      sc.step('Nouvel appui long : retour au mode Canal (« CH xx »).').key('BACK', (x) => { x.mode = 'mr'; }, 'long');
    }, init),
  },
  {
    id: 'verrou', groupe: 'Bases', titre: 'Verrouiller / déverrouiller le clavier',
    steps: () => build((sc) => {
      sc.step('Maintenez ✱ : le clavier se verrouille (icône cadenas).').key('*', (x) => { x.icons.push('LOCK'); }, 'long');
      sc.step('Pour déverrouiller : touche ≡ OK puis ✱.')
        .key('MENU', () => {}).key('*', (x) => { x.icons = x.icons.filter((i) => i !== 'LOCK'); });
    }, init),
  },
  {
    id: 'dw', groupe: 'Bases', titre: 'Double veille (A + B)',
    note: 'Réglage d\'usine de P2 (appui long). Double veille : icône DW, écoute des deux bandes.',
    steps: () => build((sc) => {
      sc.step('Appui long sur P2 (à droite de la bascule) : « Single Wait », les deux bandes restent affichées mais seule la principale reçoit (plus d\'icône DW).')
        .key('P2', (x) => { x.icons = x.icons.filter((i) => i !== 'DW'); }, 'long');
      sc.step('Nouvel appui long : « Single Mode », une seule bande à l\'écran.').key('P2', (x) => { x.dual = false; }, 'long');
      sc.step('Nouvel appui long : retour en double veille (« Double Wait », icône DW).')
        .key('P2', (x) => { x.dual = true; x.icons.unshift('DW'); }, 'long');
    }, init),
  },
  {
    id: 'touches', groupe: 'Bases', titre: 'Moniteur, radio FM, alarme',
    note: 'Fonctions d\'usine des touches latérales (modifiables : Settings > Radio Set > Key Func).',
    steps: () => build((sc) => {
      sc.step('SK2 (2e touche sous le PTT), appui court : moniteur, on entend le signal même faible ou non décodé. Nouvel appui : arrêt.').key('SK2', () => {});
      sc.step('SK1 (sous le PTT), appui court : radio FM. Nouvel appui : retour.').key('SK1', () => {});
      sc.step('⚠ SK1 appui LONG = alarme d\'urgence (si programmée). Appui court pour l\'arrêter.');
    }, init),
  },

  // ---------------------------------------------------------------- Analogique
  {
    id: 'vfo', groupe: 'Analogique', titre: 'Saisir une fréquence (VFO)',
    params: [P.freq('freq', 'Fréquence', '446.00625')],
    steps: (v) => build((sc, n, p) => {
      const f = analyse(p.freq);
      sc.step('Appui LONG sur la touche ↩ (maison) : mode Fréquence (VFO).').key('BACK', (x) => { x.mode = 'vfo'; x.a.type = 'ANA'; }, 'long');
      const digits = f.label.replace('.', '').replace(/0+$/, '').padEnd(4, '0').split('');
      let typed = '';
      sc.step(`Tapez la fréquence chiffre par chiffre : ${digits.join(' ')} (la radio place le point).`);
      digits.forEach((d, i) => {
        typed += d;
        const shown = typed.length > 3 ? `${typed.slice(0, 3)}.${typed.slice(3)}` : typed;
        sc.key(d, (x) => { x.a.freq = i === digits.length - 1 ? f.label : shown; });
      });
      sc.step(`Fréquence ${f.label} MHz active sur la bande principale. ▲ / ▼ ou le sélecteur : pas suivant / précédent.`);
    }, init, withDefaults([P.freq('freq', '', '446.00625')], v)),
  },
  {
    id: 'nouveau', groupe: 'Analogique', titre: '★ Créer un canal (analogique ou numérique)',
    note: 'Fréquences de réception et d\'émission différentes = canal relais : le décalage est déduit automatiquement.',
    params: [
      P.sel('type', 'Type de canal', CH_TYPES.map(([, l]) => l), 'Analog'),
      P.text('name', 'Nom du canal', 'PMR 1', 10),
      P.freq('rx', 'Fréquence de RÉCEPTION', '446.00625'),
      P.freq('tx', 'Fréquence d\'ÉMISSION', '446.00625'),
      P.sel('zone', 'Ajouter à la zone', ZONES, 'AIRSOFT'),
    ],
    steps: (v) => build((sc, n, p) => {
      const rx = analyse(p.rx);
      const tx = analyse(p.tx);
      const o = offset(p.rx, p.tx);
      const typeIdx = CH_TYPES.findIndex(([, l]) => l === p.type);
      n.open();
      n.go('Settings', n.list('Settings', SETTINGS));
      n.go('Channel Set', n.list('Channel Set', CHSET_DIG));
      n.go('New Channel', n.list('New Channel', CH_TYPES.map(([, l]) => l)));
      n.go(p.type, (x) => { x.view = 'edit'; x.edit = { title: 'New Channel', label: 'Channel Name', value: '', ime: 'ABC' }; },
        `${typeIdx ? `Appuyez ${typeIdx > 1 ? `${typeIdx} fois ` : ''}sur ▼ jusqu'à « ${p.type} », puis` : `« ${p.type} » :`} touche ≡ OK.`);
      typeText(sc, p.name);
      sc.step('Touche ≡ OK : nom validé, saisie de la fréquence de réception.')
        .key('MENU', (x) => { x.edit = { title: 'New Channel', label: 'RX Frequency', value: '', ime: '123' }; });
      typeFreq(sc, rx, 'New Channel', 'RX Frequency');
      sc.step('Touche ≡ OK, puis fréquence d\'émission.').key('MENU', (x) => { x.edit = { title: 'New Channel', label: 'TX Frequency', value: '', ime: '123' }; });
      typeFreq(sc, tx, 'New Channel', 'TX Frequency');
      const nb = sc.state.channels + 1;
      sc.step(`Touche ≡ OK : « Add success »${o.ok && o.dir !== 'OFF' ? ` — canal relais, décalage ${o.dir} ${o.display} MHz` : ''}.`)
        .key('MENU', (x) => { x.view = 'popup'; x.popup = 'Add success'; x.channels = nb; });
      // Ajout à une zone
      sc.set((x) => { x.view = 'home'; x.popup = null; x.menu = null; x.stack = []; });
      n.open(`Ajoutez maintenant le canal à une zone : touche ≡ OK.`);
      n.go('Zone', n.list('Zone', ['Zone List', 'Add Zone']));
      n.go('Zone List', n.list('Zone List', ZONES));
      n.go(p.zone, n.list(p.zone, ZONE_OPTS));
      n.go('Add Channel', n.list('Channels', [...Array(nb - 1)].map((_, i) => `CH ${i + 1}`).concat(p.name), 0));
      n.go(p.name, (x) => { x.view = 'popup'; x.popup = 'Add Success'; }, `Appuyez ${nb - 1 > 1 ? `${nb - 1} fois ` : ''}sur ▼ jusqu'à « ${p.name} » (le canal créé), puis touche ≡ OK : « Add Success ».`);
      sc.set((x) => {
        x.view = 'home'; x.popup = null; x.menu = null; x.stack = []; x.main = 'a';
        x.a = { ...x.a, zone: p.zone, ch: nb, name: p.name.toUpperCase(), type: CH_TYPES[typeIdx][0], freq: rx.label, tone: '', bw: 'N' };
      });
      sc.step(`Sélectionnez le canal ${nb} avec le sélecteur ou en tapant ${String(nb).padStart(3, '0').split('').join(' ')}. Réglez ensuite ses paramètres (CTCSS, Color Code, Time Slot…) dans Settings > Channel Set.`)
        .key('CH', () => {}, 'tourner');
    }, init, withDefaults([P.sel('type', '', [], 'Analog'), P.text('name', '', 'PMR 1'), P.freq('rx', '', '446.00625'), P.freq('tx', '', '446.00625'), P.sel('zone', '', ZONES, 'AIRSOFT')], v)),
  },
  {
    id: 'ctcss', groupe: 'Analogique', titre: 'Régler un CTCSS (canal analogique)',
    note: 'Sur le canal analogique courant. RxTx CTC/DCS = même tonalité à l\'émission et à la réception.',
    params: [P.tone('88.5')],
    steps: (v) => build((sc, n, p) => {
      sc.set((x) => { x.main = 'a'; x.a = { ...x.a, type: 'ANA', name: 'PMR 1', tone: '', bw: 'N' }; });
      n.open();
      n.go('Settings', n.list('Settings', SETTINGS));
      n.go('Channel Set', n.list('Channel Set', CHSET_ANA));
      n.go('CTCSS/DCS', n.list('CTCSS/DCS', ['Tx CTCSS/DCS', 'Rx CTCSS/DCS', 'RxTx CTC/DCS']));
      n.go('RxTx CTC/DCS', n.list('RxTx CTC/DCS', ['None', 'CTCSS', 'DCS_N', 'DCS_I']));
      n.go('CTCSS', n.list('CTCSS', CTCSS));
      const i = CTCSS.indexOf(p.tone);
      sc.step(`${i ? `Appuyez ${i} fois sur ▼ jusqu'à « ${p.tone} »,` : `« ${p.tone} » :`} puis touche ≡ OK.`);
      if (i) sc.key('▼', (x) => { x.menu.sel = i; }, 'court', i);
      sc.key('MENU', (x) => { x.a.tone = p.tone; x.icons.push('CT'); x.menu = x.stack.pop(); });
      n.home('Touche ↩ (maison) jusqu\'à l\'accueil : « CT » s\'affiche dans les infos du canal.');
    }, init, withDefaults([P.tone('88.5')], v)),
  },
  {
    id: 'bande', groupe: 'Analogique', titre: 'Bande étroite (PMR446) / large',
    steps: () => build((sc, n) => {
      sc.set((x) => { x.a = { ...x.a, type: 'ANA', name: 'PMR 1', bw: 'W' }; });
      channelSet(sc, n, 'Band Width', 'Band Width', ['Narrow', 'Wide'], 0, (x) => { x.a.bw = 'N'; });
    }, init),
  },
  {
    id: 'sql', groupe: 'Analogique', titre: 'Régler le squelch analogique',
    note: '0 = squelch ouvert (souffle), 9 = le plus fermé. Valeur d\'usine : 3.',
    params: [P.sel('level', 'Niveau', ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], '5')],
    steps: (v) => build((sc, n, p) => {
      n.open();
      n.go('Settings', n.list('Settings', SETTINGS));
      n.go('Radio Set', n.list('Radio Set', RADIO_SET));
      n.go('Other Func', n.list('Other Func', OTHER_FUNC));
      n.go('Ana SQL Level', n.list('Ana SQL Level', ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], 3));
      const t = Number(p.level);
      const d = t - 3;
      sc.step(`${d ? `Appuyez ${Math.abs(d)} fois sur ${d > 0 ? '▼' : '▲'} jusqu'à « ${t} »,` : '« 3 » est sélectionné,'} puis touche ≡ OK.`);
      if (d) sc.key(d > 0 ? '▼' : '▲', (x) => { x.menu.sel = t; }, 'court', Math.abs(d));
      sc.key('MENU', (x) => { x.menu = x.stack.pop(); });
      n.home();
    }, init, withDefaults([P.sel('level', '', [], '5')], v)),
  },

  // ---------------------------------------------------------------- Numérique (DMR)
  {
    id: 'groupe', groupe: 'Numérique (DMR)', titre: '★ Créer un groupe d’appel et l’utiliser sur un canal',
    note: 'Pour parler en DMR, toutes les radios du groupe doivent avoir : même fréquence + même Color Code + même Time Slot + même n° de groupe (Group Call). '
      + 'Le n° se choisit librement entre vous (ex. 9 ou 1234). Compatible avec toutes les radios DMR (Ailunce HD1 / HD2, Motorola, Retevis…). '
      + 'Champs de « New Contact » d’après le manuel, ordre à vérifier sur votre radio.',
    params: [P.text('nom', 'Nom du groupe', 'ALPHA', 10), P.text('id', 'N° du groupe (ID DMR)', '9', 8),
      P.sel('cc', 'Color Code', [...Array(16)].map((_, i) => String(i)), '1'), P.sel('ts', 'Time Slot', ['1', '2'], '1')],
    steps: (v) => build((sc, n, p) => {
      const nom = String(p.nom || 'ALPHA').toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 10) || 'ALPHA';
      const num = String(p.id || '9').replace(/\D/g, '').slice(0, 8) || '9';
      n.open('1. Touche ≡ OK : menu principal (sur un canal numérique).');
      n.go('Talk Group', n.list('Talk Group', TALK_GROUP));
      n.go('New Contact', (x) => { x.view = 'edit'; x.edit = { title: 'New Contact', label: 'Name', value: '', ime: 'ABC' }; });
      sc.step('2. Nom du groupe (lettres en multi-appui, # pour les chiffres) :');
      typeText(sc, nom);
      sc.step('Touche ≡ OK : passez au numéro (Call ID).').key('MENU', (x) => { x.edit = { title: 'New Contact', label: 'Call ID', value: '', ime: '123' }; });
      let t = '';
      sc.step(`3. Tapez le n° du groupe : ${num.split('').join(' ')}.`);
      for (const d of num) { t += d; const tt = t; sc.key(d, (x) => { x.edit.value = tt; }); }
      sc.step('Touche ≡ OK : type d’appel.').key('MENU', (x) => { x.view = 'menu'; x.menu = { title: 'Call Type', items: ['Group Call', 'Private Call', 'All Call'], sel: 0 }; });
      sc.step('4. « Group Call » est sélectionné : touche ≡ OK pour enregistrer le contact.').key('MENU', (x) => { x.view = 'popup'; x.popup = 'Add success'; });
      n.home();
      const items = ['None', ...CONTACTS, nom];
      sc.step('5. Réglez le canal numérique : contact d’émission, Color Code et Time Slot.');
      channelSet(sc, n, 'TX Contact', 'TX Contact', items, items.length - 1, (x) => { x.a.contact = nom; });
      channelSet(sc, n, 'Color Code', 'Color Code', [...Array(16)].map((_, i) => String(i)), Number(p.cc), (x) => { x.a.cc = Number(p.cc); });
      channelSet(sc, n, 'Time Slot', 'Time Slot', ['Slot 1', 'Slot 2'], Number(p.ts) - 1, (x) => { x.a.ts = Number(p.ts); });
      sc.step(`6. Maintenez le PTT et parlez : toutes les radios sur le groupe ${num} (même fréquence, CC ${p.cc}, slot ${p.ts}) vous entendent.`)
        .key('PTT', (x) => { x.view = 'popup'; x.popup = `Group Call ${num}`; }, 'long');
    }, init, withDefaults([P.text('nom', '', 'ALPHA'), P.text('id', '', '9'), P.sel('cc', '', [], '1'), P.sel('ts', '', [], '1')], v)),
  },
  {
    id: 'appel', groupe: 'Numérique (DMR)', titre: 'Appeler un groupe ou une personne (ID)',
    note: 'Appel de groupe : tous les membres du groupe. Appel privé : une seule radio (son ID DMR).',
    params: [P.sel('kind', 'Type d\'appel', ['Groupe', 'Privé'], 'Groupe'), P.text('id', 'Numéro (ID DMR)', '9', 8)],
    steps: (v) => build((sc, n, p) => {
      n.open();
      n.go('Talk Group', n.list('Talk Group', TALK_GROUP));
      n.go('Manual Dial', (x) => { x.view = 'edit'; x.edit = { title: 'Manual Dial', label: 'Private Call', value: '', ime: '123' }; });
      if (p.kind === 'Groupe') sc.step('Appuyez sur # pour passer en appel de groupe (« Group Call »).').key('#', (x) => { x.edit.label = 'Group Call'; });
      let typed = '';
      sc.step(`Tapez le numéro : ${String(p.id).split('').join(' ')}.`);
      for (const d of String(p.id)) { typed += d; const t = typed; sc.key(d, (x) => { x.edit.value = t; }); }
      sc.step('Maintenez le PTT et parlez (à 3-5 cm du micro). Relâchez pour écouter la réponse.')
        .key('PTT', (x) => { x.view = 'popup'; x.popup = `${p.kind === 'Groupe' ? 'Group' : 'Private'} Call ${p.id}`; }, 'long');
    }, init, withDefaults([P.sel('kind', '', [], 'Groupe'), P.text('id', '', '9')], v)),
  },
  {
    id: 'contact', groupe: 'Numérique (DMR)', titre: 'Contact d\'émission du canal (TX Contact)',
    note: 'Le PTT appelle ce contact sur le canal numérique courant.',
    params: [P.sel('contact', 'Contact', CONTACTS, 'BRAVO')],
    steps: (v) => build((sc, n, p) => {
      const items = ['None', ...CONTACTS];
      channelSet(sc, n, 'TX Contact', 'TX Contact', items, items.indexOf(p.contact), (x) => { x.a.contact = p.contact; });
    }, init, withDefaults([P.sel('contact', '', CONTACTS, 'BRAVO')], v)),
  },
  {
    id: 'cc', groupe: 'Numérique (DMR)', titre: 'Color Code (0-15)',
    note: 'Toutes les radios (et le relais) doivent avoir le même Color Code pour s\'entendre.',
    params: [P.sel('cc', 'Color Code', [...Array(16)].map((_, i) => String(i)), '1')],
    steps: (v) => build((sc, n, p) => {
      sc.set((x) => { x.a.cc = 0; });
      channelSet(sc, n, 'Color Code', 'Color Code', [...Array(16)].map((_, i) => String(i)), Number(p.cc), (x) => { x.a.cc = Number(p.cc); });
    }, init, withDefaults([P.sel('cc', '', [], '1')], v)),
  },
  {
    id: 'ts', groupe: 'Numérique (DMR)', titre: 'Time Slot (1 ou 2)',
    note: 'En DMR, une fréquence porte 2 conversations (slots). Même slot pour tout le groupe.',
    params: [P.sel('ts', 'Time Slot', ['1', '2'], '2')],
    steps: (v) => build((sc, n, p) => {
      channelSet(sc, n, 'Time Slot', 'Time Slot', ['Slot 1', 'Slot 2'], Number(p.ts) - 1, (x) => { x.a.ts = Number(p.ts); });
    }, init, withDefaults([P.sel('ts', '', [], '2')], v)),
  },
  {
    id: 'type', groupe: 'Numérique (DMR)', titre: 'Type du canal (analogique / numérique / mixte)',
    note: 'A+D : reçoit les deux, émet en analogique. D+A : reçoit les deux, émet en numérique.',
    params: [P.sel('type', 'Type', CH_TYPES.map(([, l]) => l), 'D+A TX D')],
    steps: (v) => build((sc, n, p) => {
      const i = CH_TYPES.findIndex(([, l]) => l === p.type);
      channelSet(sc, n, 'Channel Type', 'Channel Type', CH_TYPES.map(([, l]) => l), i, (x) => { x.a.type = CH_TYPES[i][0]; });
    }, init, withDefaults([P.sel('type', '', [], 'D+A TX D')], v)),
  },
  {
    id: 'puissance', groupe: 'Numérique (DMR)', titre: 'Puissance d\'émission du canal (H / M / L)',
    params: [P.sel('power', 'Puissance', POWERS.map(([, l]) => l), 'Low')],
    steps: (v) => build((sc, n, p) => {
      const i = POWERS.findIndex(([, l]) => l === p.power);
      channelSet(sc, n, 'TX Power', 'TX Power', POWERS.map(([, l]) => l), i, (x) => { x.a.power = POWERS[i][0]; });
    }, init, withDefaults([P.sel('power', '', [], 'Low')], v)),
  },
  {
    id: 'sms', groupe: 'Numérique (DMR)', titre: 'Envoyer un SMS',
    note: '128 caractères max. Les lettres se tapent en multi-appui (2 = ABC, 3 = DEF…).',
    params: [P.text('text', 'Message', 'RDV QG', 16), P.sel('to', 'Destinataire', CONTACTS, 'ALPHA')],
    steps: (v) => build((sc, n, p) => {
      n.open();
      n.go('SMS', n.list('SMS', SMS));
      n.go('New Msg', (x) => { x.view = 'edit'; x.edit = { title: 'New Msg', label: 'Message', value: '', ime: 'ABC' }; });
      typeText(sc, p.text);
      sc.step('Touche ≡ OK : choix du destinataire.').key('MENU', (x) => { x.view = 'menu'; x.stack = []; x.menu = { title: 'Contact List', items: CONTACTS, sel: 0 }; });
      const i = CONTACTS.indexOf(p.to);
      sc.step(`${i ? `Appuyez ${i} fois sur ▼ jusqu'à « ${p.to} », puis` : `« ${p.to} » :`} touche ≡ OK pour envoyer.`);
      if (i) sc.key('▼', (x) => { x.menu.sel = i; }, 'court', i);
      sc.key('MENU', (x) => { x.view = 'popup'; x.popup = 'Send success'; });
    }, init, withDefaults([P.text('text', '', 'RDV QG'), P.sel('to', '', CONTACTS, 'ALPHA')], v)),
  },

  // ---------------------------------------------------------------- Réglages
  {
    id: 'discret', groupe: 'Réglages', titre: 'Mode discret : couper le bip des touches',
    note: 'Radio Silent (même menu) coupe toutes les tonalités.',
    steps: () => build((sc, n) => {
      n.open();
      n.go('Settings', n.list('Settings', SETTINGS));
      n.go('Radio Set', n.list('Radio Set', RADIO_SET));
      n.go('Voice Func', n.list('Voice Func', VOICE_FUNC));
      n.go('Key Tone', n.list('Key Tone', ['On', 'Off']));
      n.go('Off', (x) => { x.menu = x.stack.pop(); });
      n.home();
    }, init),
  },
];

export const DM32 = {
  id: 'dm32',
  marque: 'Baofeng',
  nom: 'DM-32',
  description: 'DMR numérique + analogique, écran couleur, 4000 canaux en zones.',
  keys: KEYS,
  actions: ACTIONS,
  figure,
  nested,
  ratio: '300 / 830',
  avertissement: 'Disposition de l\'écran d\'accueil reconstituée d\'après les indicateurs du manuel (elle varie selon le firmware et les réglages d\'affichage). '
    + 'Émettre en PMR446 sans licence n\'est autorisé qu\'avec un poste PMR446 homologué (0,5 W, antenne fixe) ; les fréquences DMR / relais demandent en général une licence.',
};
