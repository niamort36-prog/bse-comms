// TCA AN/PRC-152A (UV), modèle 2023 : réplique bibande analogique VHF / UHF.
// Source : « Guide de référence rapide AN/PRC-152A (UV) », TCA, mai 2023, rév. D (version française) :
// clavier (p. 13), raccourcis par appui long ~2 s (p. 14-15), mémorisation (p. 17),
// menu ENT → PRE + / − → ENT → PRE + / − → ENT (p. 18-19), écran LCD 4 lignes (p. 12).
// ⚠ Non précisé par le manuel, donc supposé et signalé à l'écran : nombre de chiffres d'une
// fréquence (8 : MHz + 5 décimales, comme l'affichage), saisie de la valeur du décalage,
// verrouillage du clavier (appui long sur CLR), présentation exacte des menus.
import { scenario } from '../builder.js';
import { analyse, offset } from '../freq.js';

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
const INK = '#1c2416';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const MONO = "'Consolas', 'Courier New', monospace";
const T = (x, y, t, { size = 18, anchor = 'start', weight = 700, cls = '' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${MONO}" font-size="${size}" font-weight="${weight}" fill="${INK}" text-anchor="${anchor}" ${cls ? `class="${cls}"` : ''}>${esc(t)}</text>`;

/** Ligne d'une voie : « 400.05000-UHF » (mode fréquence) ou « 400.05000-B/12 » (mode canal). */
const voie = (s, b) => `${b.freq}-${s.mode === 'canal' ? `${s.zone}/${b.ch}` : b.band}`;

function screenSvg(s) {
  let body = '';
  if (!s.off) {
    // Ligne d'état
    body += T(4, 13, `${s.gps ? 'G' : 'R'} BAT`, { size: 9 });
    body += `<rect x="36" y="5" width="22" height="8" fill="none" stroke="${INK}"/><rect x="38" y="7" width="15" height="4" fill="${INK}"/>`;
    body += T(64, 13, `MOI ${s.tone ? 'TON' : '   '} -+----- ${s.scr}`, { size: 9 });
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
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="lcd152"><rect width="${W}" height="${H}" rx="3" fill="${s.off ? '#7d846f' : '#b7c2a2'}"/>${body}</svg>`;
}

// ------------------------------------------------------------------ dessin (d'après la vue de face du manuel, viewBox 0 0 300 780)
const KX = [56, 108, 160, 212];
const KY = [404, 450, 496, 542];
const k = (id, label, letters, fn, c, r) => ({ id, label, letters, fn, x: KX[c], y: KY[r], w: 46, h: 38 });
export const KEYS = [
  k('1', '1', 'ABC', 'CALL', 0, 0), k('2', '2', 'DEF', 'LT', 1, 0), k('3', '3', 'CHI', 'MODE', 2, 0), k('CLR', 'CLR', '', '', 3, 0),
  k('4', '4', 'JKL', '', 0, 1), k('5', '5', 'MNO', 'ZERO', 1, 1), k('6', '6', 'PQR', '▲', 2, 1), k('ENT', 'ENT', '', '', 3, 1),
  k('7', '7', 'STU', 'OPT', 0, 2), k('8', '8', 'VWX', 'PGM', 1, 2), k('9', '9', 'YZ?', '▼', 2, 2),
  { id: 'PRE+', label: '+', x: 212, y: 496, w: 46, h: 42, pre: 'top' },
  { id: 'PRE-', label: '−', x: 212, y: 538, w: 46, h: 42, pre: 'bot' },
  k('0', '0', '', '⟲', 0, 3), { id: '◄', label: '◄', x: KX[1], y: KY[3], w: 46, h: 38 }, { id: '►', label: '►', x: KX[2], y: KY[3], w: 46, h: 38 },
  { id: 'PTT', label: 'PTT', x: 12, y: 170, w: 16, h: 110, side: true },
  { id: 'A▲', label: '▲', x: 14, y: 296, w: 14, h: 34, side: true },
  { id: 'B▼', label: '▼', x: 14, y: 338, w: 14, h: 34, side: true },
  { id: 'VOL', label: 'VOL', x: 110, y: 8, w: 52, h: 56, knob: true },
  { id: 'SEL', label: 'PT LD CT', x: 176, y: 26, w: 30, h: 36, sel: true },
];
const LCD = { x: 62, y: 282, w: 176, h: 73 };

function keySvg(key) {
  if (key.knob) {
    const ridges = Array.from({ length: 7 }, (_, i) =>
      `<line x1="${key.x + 5 + i * 7}" y1="${key.y + 4}" x2="${key.x + 5 + i * 7}" y2="${key.y + 42}" stroke="#0d0d0d" stroke-width="2.4"/>`).join('');
    return `<g data-key="VOL"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h - 10}" rx="8" fill="#2c2c2c" stroke="#111"/>${ridges}
      <rect x="${key.x + 8}" y="${key.y + key.h - 12}" width="${key.w - 16}" height="14" fill="#222"/></g>`;
  }
  if (key.sel) {
    return `<g data-key="SEL"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="6" fill="#262626" stroke="#111"/>
      <rect x="${key.x + 12}" y="${key.y + 4}" width="6" height="18" rx="2" fill="#555"/>
      <text x="${key.x + key.w / 2}" y="${key.y - 4}" text-anchor="middle" class="rk-sub">PT·LD·CT</text></g>`;
  }
  if (key.side) {
    return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="4" fill="#1d1d1d" stroke="#000"/>
      <text transform="translate(${key.x + key.w + 9} ${key.y + key.h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(key.label)}</text></g>`;
  }
  if (key.pre) {
    const top = key.pre === 'top';
    return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="${top ? 10 : 10}" fill="#161616" stroke="#bdbdbd" stroke-width="1.6"/>
      <text x="${key.x + key.w / 2}" y="${key.y + (top ? 18 : 30)}" text-anchor="middle" class="rk-p">${esc(key.label)}</text>
      ${top ? `<text x="${key.x + key.w / 2}" y="${key.y + 38}" text-anchor="middle" class="rk-blue">PRE</text>` : ''}</g>`;
  }
  const word = key.label.length > 1;
  return `<g data-key="${esc(key.id)}"><rect x="${key.x}" y="${key.y}" width="${key.w}" height="${key.h}" rx="12" fill="#161616" stroke="#bdbdbd" stroke-width="1.6"/>
    <text x="${word ? key.x + key.w / 2 : key.x + 13}" y="${key.y + (word ? 24 : 22)}" text-anchor="middle" class="${word ? 'rk-blue' : 'rk-digit'}">${esc(key.label)}</text>
    ${key.letters ? `<text x="${key.x + 33}" y="${key.y + 14}" text-anchor="middle" class="rk-fn" style="fill:#e6e6e6">${esc(key.letters)}</text>` : ''}
    ${key.fn ? `<text x="${key.x + 33}" y="${key.y + 31}" text-anchor="middle" class="rk-fn" style="fill:#f2c14e">${esc(key.fn)}</text>` : ''}</g>`;
}

function nested(screen) {
  return screenSvg(screen).replace('<svg ', `<svg x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" `);
}

function figure(screen) {
  // Grille du haut-parleur : pavés arrondis (vue de face du manuel)
  let grille = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
    grille += `<rect x="${72 + c * 32}" y="${100 + r * 34}" width="26" height="26" rx="5" fill="#232323" stroke="#121212"/>`;
  }
  return `<svg viewBox="0 0 300 780" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="TCA AN/PRC-152A">
    <!-- Dessus : connecteur audio, volume, sélecteur, antenne -->
    <rect x="58" y="22" width="40" height="46" rx="6" fill="#2a2a2a" stroke="#111"/><circle cx="78" cy="30" r="13" fill="#1a1a1a" stroke="#444"/>
    <rect x="216" y="0" width="32" height="70" rx="6" fill="#1a1a1a"/>
    ${[6, 16, 26, 36, 46, 56].map((y) => `<rect x="214" y="${y}" width="36" height="4" fill="#2e2e2e"/>`).join('')}
    <!-- Corps -->
    <rect x="34" y="64" width="232" height="600" rx="26" fill="#2f312d" stroke="#1b1c1a" stroke-width="2"/>
    <rect x="40" y="652" width="220" height="120" rx="18" fill="#2b2d29" stroke="#1b1c1a" stroke-width="2"/>
    <rect x="32" y="380" width="236" height="10" fill="#262824"/>
    ${grille}
    <text x="150" y="262" text-anchor="middle" class="rk-model" style="fill:#b5b5b0">AN/PRC-152A</text>
    <!-- Écran -->
    <rect x="${LCD.x - 8}" y="${LCD.y - 8}" width="${LCD.w + 16}" height="${LCD.h + 16}" rx="6" fill="#0e0e0e" stroke="#444" stroke-width="2"/>
    <g id="lcd-slot">${nested(screen)}</g>
    <!-- Clavier -->
    <rect x="46" y="394" width="220" height="196" rx="16" fill="#1e1f1c"/>
    ${KEYS.map(keySvg).join('')}
    <text x="150" y="720" text-anchor="middle" class="rk-brand">TCA</text>
    <g id="rk-hl"></g>
  </svg>`;
}

// ------------------------------------------------------------------ état
const init = () => ({
  off: false, mode: 'freq', main: 'top', zone: 'A', scr: 'PT', power: 'HIGH', key: 'USE', tone: '', gps: false, dw: true,
  top: { freq: '139.05000', band: 'VHF', ch: 1 },
  bot: { freq: '400.05000', band: 'UHF', ch: 12 },
  l2: null, l3: null, l3v: null, edit: false, opt: null, optSel: 0, dir: '', offset: '', tx: false,
});
const canalInit = () => ({ ...init(), mode: 'canal' });
const model = { screen: (s) => JSON.parse(JSON.stringify(s)) };

function build(fn, initFn, p = {}) {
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
];

export const PRC152 = {
  id: 'prc152',
  marque: 'TCA',
  nom: 'PRC-152A (2023)',
  description: 'Réplique AN/PRC-152A bibande VHF / UHF, double réception, 128 canaux en 8 zones.',
  keys: KEYS,
  actions: ACTIONS,
  figure,
  nested,
  ratio: '300 / 780',
  avertissement: 'D\'après le guide TCA de mai 2023. Non précisés par le manuel, donc à vérifier sur votre radio : nombre de chiffres '
    + 'd\'une fréquence (8 supposés), saisie de la valeur du décalage, verrouillage par CLR (appui long), affichage exact des menus. '
    + 'Ce n\'est pas un talkie-walkie PMR446 en libre usage : renseignez-vous avant d\'émettre (ANFR).',
};
