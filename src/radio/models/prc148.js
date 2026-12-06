// TCA PRC-148 (« TCA-148 ») : réplique AN/PRC-148 MBITR bibande analogique VHF / UHF.
// Source : « TCA-148 Simple Instruction » (notice TCA, 15 p.) : clavier 7 touches (§3), écran (§4),
// touches latérales A / B / PTT / MONI (§5), menu MODE → ▼ ▲ → ENT (§6-7), menu de la voie
// (ENT long : RX, TX, CTCSS, SQL, puissance 0,1 à 5 W, §8), mémoires G0X-00X (8 zones × 16), reset.
// ⚠ Pas de clavier numérique : la fréquence se règle avec ▲ ▼ (5 premiers chiffres, puis 3 derniers).
// Supposé et signalé à l'écran : ordre exact des champs du menu de voie, arrêt du scan, sens de ALT.
import { scenario } from '../builder.js';
import { analyse, offset } from '../freq.js';

// ------------------------------------------------------------------ menu principal (§7)
export const MENU = ['SCAN', 'VOX', 'VOT', 'VOL-MD', 'SQL', 'D.WAIT', 'LED', 'BEEP', 'CT/PT', 'COMP', 'WNBAND',
  'ROGER', 'AUTOLK', 'MIC MD', 'BCLO', 'STEP', 'PONMSG', 'MSG', 'SAVE', 'TOT', 'SCANMD', 'FMDWS', 'CHNAME', 'NAME',
  'RELAY', 'RPT-AL', 'RPT-SPK', 'RPT-PTT', 'RPT-MD', 'TXSEL', 'SPK', 'ZONE'];
const STEPS = ['100', '50.0', '25.0', '12.5', '10.0', '6.25', '5.00', '2.50'];
const SQL = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const VOX = ['OFF', '1', '2', '3', '4', '5'];
const ZONES = ['1', '2', '3', '4', '5', '6', '7', '8'];
export const POWERS = ['0.1W', '0.5W', '2W', '3W', '5W'];
// Champs du menu de la voie (§8), dans l'ordre de l'écran
const CHAMPS = ['RX', 'TX', 'R', 'T', 'SQL', 'POW'];

// ------------------------------------------------------------------ écran LCD 4 lignes rétroéclairé (240 × 100)
const W = 240;
const H = 100;
const INK = '#1b3768';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const MONO = "'Consolas', 'Courier New', monospace";
const T = (x, y, t, { size = 18, anchor = 'start', cls = '' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${MONO}" font-size="${size}" font-weight="700" fill="${INK}" text-anchor="${anchor}" ${cls ? `class="${cls}"` : ''}>${esc(t)}</text>`;

const pad3 = (n) => String(n).padStart(3, '0');
/** Voie : « G01-003 » en mode canal, sinon la fréquence. */
const voie = (s, b) => (s.mode === 'canal' ? `G0${s.zone}-${pad3(b.ch)}` : b.freq);

function fnScreen(s) {
  const f = s.fn;
  const blink = (c) => (f.sel === c ? (f.edit ? 'lcd-blink' : '') : '');
  const box = (c, x, y, w) => (f.sel === c && !f.edit ? `<rect x="${x}" y="${y}" width="${w}" height="21" fill="none" stroke="${INK}" stroke-width="1.5"/>` : '');
  return box('RX', 3, 4, 200) + T(6, 21, `RX-${f.rx}`, { size: 17, cls: blink('RX') })
    + box('TX', 3, 27, 200) + T(6, 44, `TX-${f.tx}`, { size: 17, cls: blink('TX') })
    + box('R', 3, 50, 100) + T(6, 67, `R:${f.r}`, { size: 16, cls: blink('R') })
    + box('SQL', 126, 50, 100) + T(130, 67, `SQL:${f.sql}`, { size: 16, cls: blink('SQL') })
    + box('T', 3, 73, 100) + T(6, 90, `T:${f.t}`, { size: 16, cls: blink('T') })
    + box('POW', 126, 73, 110) + T(130, 90, `POW:${f.pow.replace('W', '')}`, { size: 16, cls: blink('POW') });
}

export function screenSvg(s) {
  let body = '';
  if (!s.off && s.fn) body = fnScreen(s);
  else if (!s.off) {
    // Jauge de batterie à gauche
    body += `<rect x="5" y="9" width="17" height="44" rx="2" fill="none" stroke="${INK}" stroke-width="2"/><rect x="10" y="5" width="7" height="4" fill="${INK}"/>`;
    body += `<rect x="8" y="22" width="11" height="28" fill="${INK}" opacity=".85"/>`;
    // Voies A (haut) et B (bas) ; le repère ▶ indique la voie principale
    body += T(26, 23, `${s.main === 'A' ? '▶' : ' '}${s.l1 ?? voie(s, s.a)}`, { size: 17, cls: s.l1 ? 'lcd-blink' : '' });
    if (s.tx) body += `<rect x="222" y="10" width="13" height="13" fill="${INK}"/>`;
    else if (s.main === 'A') body += `<rect x="222" y="10" width="13" height="13" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
    body += T(26, 46, `${s.main === 'B' ? '▶' : ' '}${voie(s, s.b)}`, { size: 17 });
    // Ligne 3 : menu / réglage en cours, radio FM ou indicateurs
    if (s.l3) {
      body += T(30, 69, s.l3, { size: 15 });
      if (s.l3v != null) body += T(W - 6, 69, s.l3v, { size: 15, anchor: 'end', cls: s.edit ? 'lcd-blink' : '' });
    } else if (s.fm) body += T(130, 69, `${s.fm} MHz`, { size: 16, anchor: 'middle' });
    else body += T(30, 69, `${s.tone ? 'CTS' : '   '} ${s.ct ? 'CT' : '  '} ${s.scan ? 'SCAN' : ''}`, { size: 14 });
    // Ligne 4 : modulation, bande, puissance, verrouillage
    body += T(6, 93, `FM  ${s.bw}  ${s.power}`, { size: 16 });
    body += `<rect x="208" y="79" width="26" height="16" rx="2" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
    if (s.lock) body += `<path d="M211 82 l20 10 M231 82 l-20 10" stroke="${INK}" stroke-width="1.5"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="lcd148"><rect width="${W}" height="${H}" rx="3" fill="${s.off ? '#4b5654' : '#b9d6d0'}"/>${body}</svg>`;
}

// ------------------------------------------------------------------ dessin (d'après la photo de la radio, viewBox 0 0 300 700)
export const k = (id, label, x, y, top = '', bottom = '') => ({ id, label, top, bottom, x, y, w: 42, h: 25 });
export const KEYS = [
  k('MODE', 'MODE', 88, 331, 'MENU'), k('GR', 'GR', 134, 331, 'SCAN'), k('ESC', 'ESC', 180, 331, 'LOCK'),
  k('▼', '▼', 88, 358), k('▲', '▲', 134, 358), k('ENT', 'ENT', 180, 358, '', 'LAMP'),
  { id: 'ALT', label: 'ALT', x: 86, y: 386, w: 30, h: 30, round: true },
  // Touches latérales (côté gauche) : A, B, alternat, monitor
  { id: 'A', label: 'A', x: 46, y: 118, w: 12, h: 24, side: true },
  { id: 'B', label: 'B', x: 46, y: 146, w: 12, h: 24, side: true },
  { id: 'PTT', label: 'PTT', x: 44, y: 178, w: 14, h: 70, side: true },
  { id: 'MONI', label: 'MONI', x: 46, y: 256, w: 12, h: 26, side: true },
  // Dessus : bouton marche / volume et sélecteur rotatif de canaux
  { id: 'VOL', label: 'VOL', x: 78, y: 34, w: 24, h: 50, knob: 'vol' },
  { id: 'CANAL', label: 'CANAL', x: 134, y: 52, w: 46, h: 36, knob: 'canal' },
];
export const LCD = { x: 98, y: 257, w: 116, h: 52 };

function keySvg(key) {
  if (key.knob === 'vol') {
    return `<g data-key="VOL"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="9" fill="#1a1a1a" stroke="#000"/>
      <rect x="${key.x + 3}" y="${key.y + 4}" width="${key.w - 6}" height="6" rx="3" fill="#2c2c2c"/></g>`;
  }
  if (key.knob === 'canal') {
    const ridges = Array.from({ length: 7 }, (_, i) =>
      `<line x1="${key.x + 5 + i * 6}" y1="${key.y + 4}" x2="${key.x + 5 + i * 6}" y2="${key.y + key.h - 4}" stroke="#050505" stroke-width="2.4"/>`).join('');
    return `<g data-key="CANAL"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="14" fill="#232323" stroke="#000"/>${ridges}
      <text x="${key.x + key.w / 2}" y="${key.y - 4}" text-anchor="middle" class="rk-sub" style="fill:#aaa">CANAL</text></g>`;
  }
  if (key.side) {
    return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="4" fill="#1e1e1e" stroke="#000"/>
      <text transform="translate(${key.x - 7} ${key.y + key.h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(key.label)}</text></g>`;
  }
  if (key.round) {
    const cx = key.x + key.w / 2;
    const cy = key.y + key.h / 2;
    return `<g data-key="ALT"><circle cx="${cx}" cy="${cy}" r="${key.w / 2}" fill="#0d0d0d"/><circle cx="${cx}" cy="${cy}" r="${key.w / 2 - 3}" fill="#3a3a3a" stroke="#555"/>
      <text x="${cx}" y="${cy + 4}" text-anchor="middle" class="rk-blue">ALT</text></g>`;
  }
  const cx = key.x + key.w / 2;
  return `<g data-key="${esc(key.id)}">
    ${key.top ? `<text x="${cx}" y="${key.y - 3}" text-anchor="middle" class="rk-sub">${esc(key.top)}</text>` : ''}
    <rect x="${key.x - 2}" y="${key.y - 2}" width="${key.w + 4}" height="${key.h + 4}" rx="13" fill="#0d0d0d"/>
    <rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="11" fill="#3a3a3a" stroke="#555"/>
    <text x="${cx}" y="${key.y + 17}" text-anchor="middle" class="rk-blue">${esc(key.label)}</text>
    ${key.bottom ? `<text x="${cx}" y="${key.y + key.h + 11}" text-anchor="middle" class="rk-sub">${esc(key.bottom)}</text>` : ''}</g>`;
}

function nested(screen) {
  return screenSvg(screen).replace('<svg ', `<svg x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" `);
}

const vis = (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="#2a2a2a" stroke="#111"/><path d="M${x - 3} ${y} h6" stroke="#111" stroke-width="1.5"/>`;

/** Dessin commun aux PRC-148 TCA et TRI (radios quasi identiques). */
export function figureSvg(lcd, { brand = 'TCA', keys = KEYS } = {}) {
  const fentes = Array.from({ length: 13 }, (_, i) =>
    `<rect x="${i % 2 ? 74 : 70}" y="${118 + i * 8.2}" width="${i % 2 ? 166 : 174}" height="4" rx="2" fill="#151515"/>`).join('');
  return `<svg viewBox="0 0 300 700" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="${brand} PRC-148">
    <!-- Dessus : connecteur d'antenne TNC, prise audio à capuchon et cordon -->
    <rect x="98" y="88" width="134" height="16" rx="4" fill="#202020"/>
    <rect x="106" y="40" width="24" height="48" rx="3" fill="#b4b4ae" stroke="#555"/>
    ${[46, 54, 62, 70].map((y) => `<line x1="106" y1="${y}" x2="130" y2="${y}" stroke="#7a7a74"/>`).join('')}
    <rect x="182" y="40" width="44" height="50" rx="8" fill="#1c1c1c" stroke="#000"/>
    <path d="M190 40 q6 -26 22 -30 l10 6" fill="none" stroke="#1c1c1c" stroke-width="6"/>
    <path d="M226 52 q40 0 36 30 q-4 24 -26 14" fill="none" stroke="#1c1c1c" stroke-width="3"/>
    <!-- Corps -->
    <rect x="62" y="100" width="188" height="333" rx="4" fill="#2e2e2e" stroke="#151515" stroke-width="2"/>
    ${vis(72, 112)}${vis(240, 112)}${vis(72, 224)}${vis(240, 224)}
    ${fentes}
    <!-- Panneau clavier / écran -->
    <rect x="76" y="238" width="160" height="188" rx="16" fill="#262626" stroke="#161616" stroke-width="2"/>
    ${vis(72, 300)}${vis(240, 300)}${vis(72, 366)}${vis(240, 366)}${vis(72, 418)}${vis(240, 418)}
    <rect x="${LCD.x - 6}" y="${LCD.y - 6}" width="${LCD.w + 12}" height="${LCD.h + 12}" rx="6" fill="#151515"/>
    <g id="lcd-slot">${lcd}</g>
    ${keys.map(keySvg).join('')}
    <!-- Batterie (4 × 18650) -->
    <rect x="62" y="433" width="188" height="254" rx="4" fill="#2b2b2b" stroke="#151515" stroke-width="2"/>
    <rect x="62" y="433" width="188" height="44" fill="#262626"/><rect x="112" y="440" width="88" height="18" rx="3" fill="#333"/>
    <text x="156" y="560" text-anchor="middle" class="rk-brand">${brand}</text>
    <text x="156" y="578" text-anchor="middle" class="rk-model">PRC-148</text>
    <g id="rk-hl"></g>
  </svg>`;
}

const figure = (s) => figureSvg(nested(s));

// ------------------------------------------------------------------ état
export const init = () => ({
  off: false, mode: 'freq', main: 'A', zone: 1, power: '5W', bw: '16k', tone: '', ct: false, lock: false, scan: false,
  fm: null, tx: false,
  a: { freq: '145.55000', ch: 1 },
  b: { freq: '435.55000', ch: 1 },
  l1: null, l3: null, l3v: null, edit: false, fn: null,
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
const cur = (x) => (x.main === 'A' ? x.a : x.b);

/** MODE (menu) → ▼ jusqu'à l'option n → ENT (entrer dans l'option). */
function menuGo(sc, n) {
  sc.step(`Appuyez sur MODE pour ouvrir le menu, puis ${n > 1 ? `${n - 1} fois sur ▼ ` : ''}jusqu'à « ${MENU[n - 1]} », puis ENT pour entrer dans l'option.`)
    .key('MODE', (x) => { x.l3 = `${nn(1)} ${MENU[0]}`; x.l3v = null; x.edit = false; });
  if (n > 1) sc.key('▼', (x) => { x.l3 = `${nn(n)} ${MENU[n - 1]}`; }, 'court', n - 1);
  sc.key('ENT', (x) => { x.edit = true; });
}

/** Choix de la valeur avec ▼ / ▲, puis ENT pour enregistrer. */
function menuPick(sc, values, from, to, apply, after = 'ENT : enregistré.') {
  const d = values.indexOf(to) - values.indexOf(from);
  sc.set((x) => { x.l3v = from; });
  sc.step(`${d ? `Appuyez ${Math.abs(d) > 1 ? `${Math.abs(d)} fois ` : ''}sur ${d > 0 ? '▼' : '▲'} jusqu'à « ${to} »,` : `« ${to} » est affiché :`} puis ENT pour enregistrer. ${after}`);
  if (d) sc.key(d > 0 ? '▼' : '▲', (x) => { x.l3v = to; }, 'court', Math.abs(d));
  sc.key('ENT', (x) => { x.edit = false; apply?.(x); });
}

const exitMenu = (sc, text = 'Appuyez sur ESC pour quitter le menu.') =>
  sc.step(text).key('ESC', (x) => { x.l3 = null; x.l3v = null; x.edit = false; });

// ---------------------------------------------------------------- menu de la voie (ENT long, §8)
const openFn = (sc, text = 'Appui long (~2 s) sur ENT : le menu de la voie s\'affiche (RX, TX, CTCSS, squelch, puissance), « RX » est encadré.') =>
  sc.step(text).key('ENT', (x) => {
    const v = cur(x);
    x.fn = { sel: 'RX', edit: false, rx: v.freq, tx: v.freq, r: x.tone || 'OFF', t: x.tone || 'OFF', sql: '5', pow: x.power };
  }, 'long');

/** ▼ / ▲ jusqu'au champ voulu, puis ENT pour le modifier. */
function fnField(sc, from, to, prefix = '') {
  const d = CHAMPS.indexOf(to) - CHAMPS.indexOf(from);
  sc.step(`${prefix}${d ? `${Math.abs(d) > 1 ? `${Math.abs(d)} fois ` : ''}${d > 0 ? '▼' : '▲'} jusqu'au champ « ${to} », puis` : `Champ « ${to} » :`} ENT pour le modifier.`);
  if (d) sc.key(d > 0 ? '▼' : '▲', (x) => { x.fn.sel = to; }, 'court', Math.abs(d));
  sc.key('ENT', (x) => { x.fn.edit = true; });
}

/** Fréquence sans clavier : ALT → 5 premiers chiffres (▲ ▼), ALT → 3 derniers chiffres (▲ ▼), ENT. */
function fnFreq(sc, champ, depuis, f) {
  const key = champ === 'RX' ? 'rx' : 'tx';
  const gros = f.label.slice(0, 6); // 446.00
  const fin = f.label.slice(6); // 625
  const up = Number(f.label) >= Number(depuis);
  sc.step(`ALT : les 5 premiers chiffres clignotent. Maintenez ${up ? '▲' : '▼'} (défilement rapide) jusqu'à « ${gros} ».`)
    .key('ALT', () => {})
    .key(up ? '▲' : '▼', (x) => { x.fn[key] = `${gros}${depuis.slice(6)}`; }, 'long');
  sc.step(`ALT : les 3 derniers chiffres clignotent. ▲ / ▼ jusqu'à « ${fin} » (${f.label} MHz), puis ENT.`)
    .key('ALT', () => {})
    .key(up ? '▲' : '▼', (x) => { x.fn[key] = f.label; })
    .key('ENT', (x) => { x.fn.edit = false; });
}

/** Sous-tonalité : ALT choisit CTCSS ou DCS, ▲ ▼ le code, ENT. */
function fnTone(sc, champ, tone) {
  const key = champ === 'R' ? 'r' : 't';
  sc.step(`ALT : choix CTCSS (ou DCS). ${tone === 'OFF' ? '▼ jusqu\'à « OFF »' : `Maintenez ▲ jusqu'à « ${tone} »`}, puis ENT.`)
    .key('ALT', () => {})
    .key(tone === 'OFF' ? '▼' : '▲', (x) => { x.fn[key] = tone; }, 'long')
    .key('ENT', (x) => { x.fn.edit = false; });
}

const closeFn = (sc, apply, text = 'ENT puis ESC : enregistré, retour à l\'écran principal.') =>
  sc.step(text).key('ESC', (x) => {
    const v = cur(x);
    v.freq = x.fn.rx;
    x.tone = x.fn.r === 'OFF' && x.fn.t === 'OFF' ? '' : x.fn.t;
    x.power = x.fn.pow;
    apply?.(x);
    x.fn = null;
  });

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
    id: 'allumer', groupe: 'Bases', titre: 'Allumer et régler le volume',
    note: 'Alimentation : 4 accus 18650 à tête plate, en respectant + / − (une erreur peut griller la protection).',
    steps: () => build((sc) => {
      sc.set((x) => { x.off = true; });
      sc.step('Tournez le petit bouton du dessus (à gauche de l\'antenne) dans le sens horaire : la radio s\'allume. Continuez pour monter le volume.')
        .key('VOL', (x) => { x.off = false; }, 'tourner');
      sc.step('Écran : voie A en haut, voie B en bas (double réception), modulation, bande (16k = large) et puissance en bas.').set(() => {});
    }, init),
  },
  {
    id: 'freqcanal', groupe: 'Bases', titre: 'Mode fréquence ↔ mode canal',
    note: 'Mode canal affiché « G0X-00Y » : zone X, canal Y.',
    steps: () => build((sc) => {
      sc.step('Appui court sur GR : passage en mode canal (« G01-001 »).').key('GR', (x) => { x.mode = 'canal'; });
      sc.step('Nouvel appui sur GR : retour au mode fréquence.').key('GR', (x) => { x.mode = 'freq'; });
    }, init),
  },
  {
    id: 'voie', groupe: 'Bases', titre: 'Voie principale A (haut) / B (bas)',
    note: 'Les deux voies sont écoutées ; le repère ▶ indique celle qui émet et que l\'on règle.',
    steps: () => build((sc) => {
      sc.step('Touche latérale B (sous A) : la voie du bas devient principale.').key('B', (x) => { x.main = 'B'; });
      sc.step('Touche latérale A : retour sur la voie du haut.').key('A', (x) => { x.main = 'A'; });
    }, init),
  },
  {
    id: 'canal', groupe: 'Bases', titre: 'Changer de canal (bouton rotatif)',
    params: [P.ch(5)],
    steps: (v) => build((sc, p) => {
      const n = chOk(p.ch);
      sc.step(`En mode canal, tournez le sélecteur rotatif du dessus : ${n - 1 ? `${n - 1} cran(s) jusqu'à « G01-${pad3(n)} »` : '« G01-001 » est affiché'}.`);
      if (n > 1) sc.key('CANAL', (x) => { x.a.ch = n; }, 'tourner', n - 1);
    }, canalInit, withDefaults([P.ch(5)], v)),
  },
  {
    id: 'zone', groupe: 'Bases', titre: 'Changer de zone (1 à 8)',
    note: '8 zones de 16 canaux = 128 canaux. En sortie d\'usine, seule la zone 1 contient des canaux ; les autres affichent « EMPTY ».',
    params: [P.sel('zone', 'Zone', ZONES, '2')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 32);
      menuPick(sc, ZONES, '1', p.zone, (x) => { x.zone = Number(p.zone); });
      exitMenu(sc, `ESC : les canaux de la zone ${p.zone} s'affichent (« G0${p.zone}-… »).`);
    }, canalInit, withDefaults([P.sel('zone', '', ZONES, '2')], v)),
  },
  {
    id: 'verrou', groupe: 'Bases', titre: 'Verrouiller / déverrouiller le clavier',
    note: 'Menu AUTOLK = verrouillage automatique.',
    steps: () => build((sc) => {
      sc.step('Appui long sur ESC (LOCK) : le symbole ⌧ s\'affiche en bas à droite, clavier verrouillé.').key('ESC', (x) => { x.lock = true; }, 'long');
      sc.step('Nouvel appui long sur ESC : clavier déverrouillé.').key('ESC', (x) => { x.lock = false; }, 'long');
    }, init),
  },
  {
    id: 'scan', groupe: 'Bases', titre: 'Balayage (scan)',
    note: 'Menu SCANMD : TO (reprise après temps), CO (reprise à la fin du signal), SE (arrêt sur signal). Arrêt du scan par ESC supposé.',
    steps: () => build((sc) => {
      sc.step('Appui long sur GR (SCAN) : le balayage démarre.').key('GR', (x) => { x.scan = true; }, 'long');
      sc.step('ESC pour arrêter sur la fréquence affichée.').key('ESC', (x) => { x.scan = false; });
    }, init),
  },
  {
    id: 'fm', groupe: 'Bases', titre: 'Radio FM et éclairage',
    steps: () => build((sc) => {
      sc.step('Appui long sur ALT : radio FM (ex. « 88.0 MHz »). ▲ / ▼ pour changer de station.')
        .key('ALT', (x) => { x.fm = '88.0'; }, 'long');
      sc.step('Nouvel appui long sur ALT : retour au talkie.').key('ALT', (x) => { x.fm = null; }, 'long');
      sc.step('ENT (LAMP) : allume l\'éclairage de l\'écran et du clavier (réglage LED : AUTO / OFF / ON).').key('ENT', () => {});
    }, init),
  },
  {
    id: 'moni', groupe: 'Bases', titre: 'Écouter un signal faible (MONI)',
    steps: () => build((sc) => {
      sc.step('Maintenez la touche latérale MONI : le squelch s\'ouvre, on entend le souffle et les signaux trop faibles pour ouvrir seuls.')
        .key('MONI', () => {}, 'long');
    }, init),
  },

  // ---------------------------------------------------------------- Fréquences et canaux
  {
    id: 'frequence', groupe: 'Fréquences et canaux', titre: 'Régler une fréquence',
    note: 'Pas de clavier numérique : RX et TX se règlent dans le menu de la voie. Pour un canal simple (sans relais), mettez la même fréquence en RX et en TX.',
    params: [P.freq('freq', 'Fréquence', '446.00625')],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      openFn(sc, 'En mode fréquence (GR si besoin), appui long (~2 s) sur ENT : menu de la voie, « RX » est encadré.');
      fnField(sc, 'RX', 'RX', 'RX (réception). ');
      fnFreq(sc, 'RX', '145.55000', f);
      fnField(sc, 'RX', 'TX', 'TX (émission). ');
      fnFreq(sc, 'TX', '145.55000', f);
      closeFn(sc, null, `ESC : retour à l'écran principal, la voie affiche ${f.label}.`);
    }, init, withDefaults([P.freq('freq', '', '446.00625')], v)),
  },
  {
    id: 'ctcss', groupe: 'Fréquences et canaux', titre: 'Sous-tonalité CTCSS / DCS',
    note: 'R = sous-tonalité attendue en réception, T = envoyée à l\'émission. Mettez la même dans les deux, identique pour toute l\'équipe.',
    params: [P.tone('88.5')],
    steps: (v) => build((sc, p) => {
      openFn(sc);
      fnField(sc, 'RX', 'R', 'R (réception). ');
      fnTone(sc, 'R', p.tone);
      fnField(sc, 'R', 'T', 'T (émission). ');
      fnTone(sc, 'T', p.tone);
      closeFn(sc, null, `ESC : enregistré${p.tone !== 'OFF' ? ', « CTS » s\'affiche' : ''}.`);
    }, init, withDefaults([P.tone('88.5')], v)),
  },
  {
    id: 'memoire', groupe: 'Fréquences et canaux', titre: '★ Enregistrer un canal',
    note: 'Notice : en mode canal, ENT (long) sur une position (« EMPTY » si libre) ouvre son réglage ; le sélecteur rotatif passe à la position suivante.',
    params: [P.freq('freq', 'Fréquence', '446.00625'), P.ch(3)],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      const n = chOk(p.ch);
      sc.step(`1. GR : mode canal. ${n > 1 ? `Tournez le sélecteur rotatif de ${n - 1} cran(s) jusqu'à « G01-${pad3(n)} ».` : ''}`)
        .key('GR', (x) => { x.mode = 'canal'; });
      if (n > 1) sc.key('CANAL', (x) => { x.a.ch = n; }, 'tourner', n - 1);
      openFn(sc, '2. Appui long sur ENT : réglage de ce canal, « RX » est encadré.');
      fnField(sc, 'RX', 'RX', '3. RX. ');
      fnFreq(sc, 'RX', '145.55000', f);
      fnField(sc, 'RX', 'TX', '4. TX, même fréquence. ');
      fnFreq(sc, 'TX', '145.55000', f);
      closeFn(sc, null, `5. ESC : canal ${n} de la zone 1 enregistré (« G01-${pad3(n)} »).`);
    }, init, withDefaults([P.freq('freq', '', '446.00625'), P.ch(3)], v)),
  },
  {
    id: 'relais', groupe: 'Fréquences et canaux', titre: 'Relais : émission ≠ réception',
    note: 'Pas de réglage de décalage : on règle directement RX et TX dans le menu de la voie.',
    params: [P.freq('rx', 'Fréquence de RÉCEPTION', '438.75000'), P.freq('tx', 'Fréquence d\'ÉMISSION', '430.75000')],
    steps: (v) => build((sc, p) => {
      const o = offset(p.rx, p.tx);
      sc.step(`Réception ${o.rx.label} → émission ${o.tx.label} (décalage ${o.dir} ${o.display} MHz).`);
      openFn(sc);
      fnField(sc, 'RX', 'RX', 'RX. ');
      fnFreq(sc, 'RX', '145.55000', o.rx);
      fnField(sc, 'RX', 'TX', 'TX. ');
      fnFreq(sc, 'TX', '145.55000', o.tx);
      closeFn(sc, null, `ESC : à l'émission, la radio passe sur ${o.tx.label}.`);
    }, init, withDefaults([P.freq('rx', '', '438.75000'), P.freq('tx', '', '430.75000')], v)),
  },
  {
    id: 'pas', groupe: 'Fréquences et canaux', titre: 'Pas de fréquence (STEP)',
    note: 'Le pas fixe l\'incrément des 3 derniers chiffres avec ▲ ▼. 6.25 ou 12.5 kHz pour le PMR446.',
    params: [P.sel('step', 'Pas (kHz)', STEPS, '6.25')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 16);
      menuPick(sc, STEPS, '12.5', p.step);
      exitMenu(sc);
    }, init, withDefaults([P.sel('step', '', STEPS, '6.25')], v)),
  },

  // ---------------------------------------------------------------- Réglages
  {
    id: 'puissance', groupe: 'Réglages', titre: 'Puissance d\'émission (0,1 à 5 W)',
    note: '5 niveaux : 0,1 / 0,5 / 2 / 3 / 5 W. 0,5 W suffit souvent à courte distance et préserve les accus.',
    params: [P.sel('power', 'Puissance', POWERS, '2W')],
    steps: (v) => build((sc, p) => {
      openFn(sc);
      fnField(sc, 'RX', 'POW', 'Puissance. ');
      const d = POWERS.indexOf(p.power) - POWERS.indexOf('5W');
      sc.step(`${d ? `${Math.abs(d)} fois ▼ jusqu'à` : 'Déjà sur'} « ${p.power} », puis ENT.`);
      if (d) sc.key('▼', (x) => { x.fn.pow = p.power; }, 'court', Math.abs(d));
      sc.key('ENT', (x) => { x.fn.edit = false; });
      closeFn(sc, null, `ESC : « ${p.power} » en bas de l'écran.`);
    }, init, withDefaults([P.sel('power', '', POWERS, '2W')], v)),
  },
  {
    id: 'sql', groupe: 'Réglages', titre: 'Squelch (silencieux)',
    params: [P.sel('sql', 'Niveau', SQL, '3')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 5);
      menuPick(sc, SQL, '5', p.sql);
      exitMenu(sc);
    }, init, withDefaults([P.sel('sql', '', SQL, '3')], v)),
  },
  {
    id: 'bande', groupe: 'Réglages', titre: 'Bande étroite (N) / large (W)',
    note: 'PMR446 et la plupart des réseaux airsoft : N (étroite, « 11k » à l\'écran). W = « 16k ».',
    params: [P.sel('bw', 'Bande', ['W', 'N'], 'N')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 11);
      menuPick(sc, ['W', 'N'], 'W', p.bw, (x) => { x.bw = p.bw === 'N' ? '11k' : '16k'; });
      exitMenu(sc);
    }, init, withDefaults([P.sel('bw', '', ['W', 'N'], 'N')], v)),
  },
  {
    id: 'dw', groupe: 'Réglages', titre: 'Veille simple / double (D.WAIT)',
    steps: () => build((sc) => {
      menuGo(sc, 6);
      menuPick(sc, ['OFF', 'ON'], 'ON', 'OFF', null, 'Une seule voie est écoutée.');
      exitMenu(sc);
    }, init),
  },
  {
    id: 'vox', groupe: 'Réglages', titre: 'VOX (émission à la voix)',
    note: 'Pratique avec un casque, mais le moindre bruit (course, tir) déclenche l\'émission et bloque le canal : à éviter en partie.',
    params: [P.sel('vox', 'Sensibilité', VOX, 'OFF')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 2);
      menuPick(sc, VOX, 'OFF', p.vox);
      exitMenu(sc);
    }, init, withDefaults([P.sel('vox', '', VOX, 'OFF')], v)),
  },
  {
    id: 'discret', groupe: 'Réglages', titre: 'Mode discret : bips et fin d\'émission',
    steps: () => build((sc) => {
      menuGo(sc, 8);
      menuPick(sc, ['OFF', 'ON'], 'ON', 'OFF', null, 'Bip des touches coupé.');
      exitMenu(sc, 'ESC.');
      menuGo(sc, 12);
      menuPick(sc, ['OFF', 'ON'], 'ON', 'OFF', null, 'Plus de « roger beep » en fin d\'émission.');
      exitMenu(sc);
    }, init),
  },
  {
    id: 'cryptage', groupe: 'Réglages', titre: 'Brouillage vocal (CT/PT)',
    note: 'Brouillage simple (8 codes), compatible seulement avec des radios du même type réglées sur le même code. Pas un vrai chiffrement.',
    params: [P.sel('ct', 'Code', ['OFF', '1', '2', '3', '4', '5', '6', '7', '8'], '1')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 9);
      menuPick(sc, ['OFF', '1', '2', '3', '4', '5', '6', '7', '8'], 'OFF', p.ct, (x) => { x.ct = p.ct !== 'OFF'; });
      exitMenu(sc, `ESC${p.ct !== 'OFF' ? ' : « CT » s\'affiche' : ''}.`);
    }, init, withDefaults([P.sel('ct', '', ['OFF', '1'], '1')], v)),
  },
  {
    id: 'reset', groupe: 'Réglages', titre: 'Réinitialiser la radio',
    note: 'Notice : les fréquences mémorisées ne sont pas effacées par ce reset.',
    steps: () => build((sc) => {
      sc.step('1. Éteignez la radio (bouton volume à fond dans le sens antihoraire).').key('VOL', (x) => { x.off = true; }, 'tourner');
      sc.step('2. Maintenez MONI (latérale) et MODE enfoncés…').key('MONI', () => {}, 'long').key('MODE', () => {}, 'long');
      sc.step('3. …et rallumez la radio : réglages d\'usine restaurés.').key('VOL', (x) => { Object.assign(x, init()); }, 'tourner');
    }, init),
  },
];

export const PRC148 = {
  id: 'prc148',
  marque: 'TCA',
  nom: 'PRC-148 (MBITR)',
  description: 'Réplique AN/PRC-148 bibande VHF / UHF, 5 puissances (0,1 à 5 W), double réception, 128 canaux en 8 zones, sans clavier numérique.',
  keys: KEYS,
  actions: ACTIONS,
  figure,
  nested,
  ratio: '300 / 700',
  avertissement: 'D\'après la notice TCA-148 (Simple Instruction). Non précisés par la notice, donc à vérifier sur votre radio : '
    + 'ordre exact des champs du menu de voie, sens de ALT (5 premiers puis 3 derniers chiffres), arrêt du scan par ESC. '
    + 'Ce n\'est pas un talkie-walkie PMR446 en libre usage : renseignez-vous avant d\'émettre (ANFR).',
};
