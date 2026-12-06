// TRI (Triumph Instrument) PRC-148 UV : réplique AN/PRC-148 bibande analogique VHF / UHF (+ réception AM aviation).
// Source : notice TRI PRC-148 (9 p.) : bouton marche / volume à verrou, bouton rotatif « band knob » (fréquence
// ou canal), clavier 7 touches et combinaisons ALT + touche (p. 3), touches latérales VOL+ / VOL- / PTT / MONI
// (p. 4), écran (p. 5), menu de 33 réglages (p. 6-7), CTCSS / DCS (p. 8), 10 / 5 / 1 W (p. 9).
// Le dessin reprend celui de la TCA (radios quasi identiques).
// ⚠ Non précisé par la notice, donc supposé et signalé à l'écran : ENT pour entrer dans un réglage du menu et
// valider, valeur changée au bouton rotatif, position de départ du curseur de fréquence (1er chiffre).
import { scenario } from '../builder.js';
import { analyse, offset } from '../freq.js';
import { KEYS as KEYS_TCA, LCD, figureSvg } from './prc148.js';

// ------------------------------------------------------------------ menu (p. 6-7)
export const MENU = ['R-CTC', 'R-DCSN', 'R-DCSI', 'R-MOD', 'T-CTC', 'T-DCSN', 'T-DCSI', 'T-DTM1', 'T-DTM2', 'POWER',
  'W/NA', 'COMP', 'SRMR', 'SFT', 'OFFSET', 'STEP', 'CH-MEM', 'CH-DEL', 'LED-SW', 'BEEP', 'RING', 'BCL', 'TOT', 'TONE',
  'DTM-TM', 'SQL', 'RPT', 'DTMF', 'ANI_ID', 'RESET', 'VOL-SW', 'SPEAKER', 'MIC_TYPE'];
const STEPS = ['2.50K', '5.00K', '6.25K', '10.00K', '12.50K', '25K', '50.00K'];
const SQL = ['SQL 0', 'SQL 1', 'SQL 2', 'SQL 3', 'SQL 4', 'SQL 5', 'SQL 6', 'SQL 7', 'SQL 8', 'SQL 9'];
export const POWERS = ['HIGH', 'MIDDLE', 'LOW'];
const CTCSS = ['OFF', '67.0', '69.3', '71.9', '74.4', '77.0', '79.7', '82.5', '85.4', '88.5', '91.5', '94.8', '97.4', '100.0',
  '103.5', '107.2', '110.9', '114.8', '118.8', '123.0', '127.3', '131.8', '136.5', '141.3', '146.2', '151.4', '156.7',
  '159.8', '162.2', '165.5', '167.9', '171.3', '173.8', '177.3', '179.9', '183.5', '186.2', '189.9', '192.8', '196.6',
  '199.5', '203.5', '206.5', '210.7', '218.1', '225.7', '229.1', '233.6', '241.8', '250.3', '254.1'];

// ------------------------------------------------------------------ écran : LCD graphique jaune (240 × 100)
const W = 240;
const H = 100;
const INK = '#2a2410';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const MONO = "'Consolas', 'Courier New', monospace";
const T = (x, y, t, { size = 18, anchor = 'start', cls = '' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${MONO}" font-size="${size}" font-weight="700" fill="${INK}" text-anchor="${anchor}" ${cls ? `class="${cls}"` : ''}>${esc(t)}</text>`;
const pad3 = (n) => String(n).padStart(3, '0');
const LETTRE = { HIGH: 'H', MIDDLE: 'M', LOW: 'L' };

/** Ligne d'une voie : fréquence (ou « CH-005 ») + n° de canal en petit + ◄ si voie principale. */
function ligne(s, b, y, principale) {
  const texte = s.mode === 'canal' ? `CH-${pad3(b.ch)}` : b.freq;
  let out = T(28, y, texte, { size: 20 });
  if (principale && s.cur != null && s.mode !== 'canal') {
    // Curseur de saisie sous le chiffre en cours (police mono : ~0,6 em par caractère)
    out += `<rect x="${28 + s.cur * 11}" y="${y + 2}" width="10" height="3" fill="${INK}" class="lcd-blink"/>`;
  }
  out += T(196, y - 1, pad3(b.ch), { size: 10 });
  if (principale) out += T(236, y, '◄', { size: 14, anchor: 'end' });
  return out;
}

const barres = (x, n) => Array.from({ length: 10 }, (_, i) =>
  `<rect x="${x + 3 + i * 9}" y="${70 - (i < n ? 4 + i * 0.6 : 2)}" width="6" height="${i < n ? 4 + i * 0.6 : 2}" fill="${INK}"/>`).join('');

export function screenSvg(s) {
  let body = '';
  if (!s.off) {
    body += `<rect x="4" y="8" width="18" height="38" rx="2" fill="${INK}"/><rect x="9" y="4" width="8" height="4" fill="${INK}"/>`;
    if (s.l1) {
      // Menu : numéro + nom en haut, valeur en dessous
      body += T(28, 24, s.l1, { size: 18 });
      body += T(28, 48, s.l2 ?? '', { size: 18, cls: s.edit ? 'lcd-blink' : '' });
    } else if (s.fm) {
      body += T(130, 36, `FM ${s.fm}`, { size: 20, anchor: 'middle' });
    } else {
      body += ligne(s, s.a, 24, s.main === 'A');
      body += ligne(s, s.b, 48, s.main === 'B');
    }
    // Barres de signal / puissance des voies A et B
    body += `<rect x="4" y="56" width="110" height="16" fill="none" stroke="${INK}" stroke-width="1.5"/>${barres(4, s.tx && s.main === 'A' ? 10 : 2)}`;
    body += `<rect x="122" y="56" width="114" height="16" fill="none" stroke="${INK}" stroke-width="1.5"/>${barres(124, s.tx && s.main === 'B' ? 10 : 2)}`;
    // Ligne d'état : puissance, bande, décalage, brouillage, transpondeur, PT/CT, FM, verrou
    const etat = `${LETTRE[s.power]}${s.bw}${s.dir || ' '} ${s.scr ? '⇕' : ' '}${s.rpt ? '⇔' : ' '} ${s.tone ? 'CT' : 'PT'} FM ${s.lock ? '⊸o' : ''}${s.rev ? ' R' : ''}${s.scan ? ' SCAN' : ''}`;
    body += T(5, 93, etat, { size: 15 });
  }
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="lcd148tri"><rect width="${W}" height="${H}" rx="3" fill="${s.off ? '#55513a' : '#e3d36a'}"/>${body}</svg>`;
}

// ------------------------------------------------------------------ dessin : celui de la TCA, touches latérales VOL+ / VOL-
export const KEYS = KEYS_TCA.map((key) => (key.id === 'A' ? { ...key, id: 'VOL+', label: 'VOL+' }
  : key.id === 'B' ? { ...key, id: 'VOL-', label: 'VOL-' }
    : key.id === 'CANAL' ? { ...key, id: 'BOUTON', label: 'BOUTON' } : key));

function nested(screen) {
  return screenSvg(screen).replace('<svg ', `<svg x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" `);
}
const figure = (s) => figureSvg(nested(s), { brand: 'TRI', keys: KEYS });

// ------------------------------------------------------------------ état
export const init = () => ({
  off: false, mode: 'freq', main: 'A', power: 'MIDDLE', bw: 'W', tone: '', dir: '', offset: '', scr: false, rpt: false,
  lock: false, rev: false, scan: false, fm: null, tx: false, cur: null,
  a: { freq: '145.25000', ch: 1 },
  b: { freq: '433.00000', ch: 1 },
  l1: null, l2: null, edit: false,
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

/** ALT maintenu + MODE (menu) → ▼ jusqu'au réglage n → ENT. */
function menuGo(sc, n) {
  sc.step(`Maintenez ALT et appuyez sur MODE : le menu s'ouvre sur « 01 ${MENU[0]} ». ${n > 1 ? `${n - 1} fois ▼ jusqu'à « ${nn(n)} ${MENU[n - 1]} », puis ` : ''}ENT pour modifier.`)
    .key('ALT', () => {}, 'long')
    .key('MODE', (x) => { x.l1 = `01 ${MENU[0]}`; x.l2 = null; x.edit = false; });
  if (n > 1) sc.key('▼', (x) => { x.l1 = `${nn(n)} ${MENU[n - 1]}`; }, 'court', n - 1);
  sc.key('ENT', (x) => { x.edit = true; });
}

/** Valeur au bouton rotatif, puis ENT pour valider. */
function menuPick(sc, values, from, to, apply, after = 'ENT : validé.') {
  const d = values.indexOf(to) - values.indexOf(from);
  sc.set((x) => { x.l2 = from; });
  sc.step(`${d ? `Tournez le bouton rotatif de ${Math.abs(d)} cran(s) ${d > 0 ? 'dans le sens horaire' : 'dans le sens antihoraire'} jusqu'à « ${to} »,` : `« ${to} » est affiché :`} puis ENT. ${after}`);
  if (d) sc.key('BOUTON', (x) => { x.l2 = to; }, 'tourner', Math.abs(d));
  sc.key('ENT', (x) => { x.edit = false; apply?.(x); });
}

const exitMenu = (sc, text = 'ESC pour quitter le menu.') =>
  sc.step(text).key('ESC', (x) => { x.l1 = null; x.l2 = null; x.edit = false; });

/** Fréquence : ▼ / ▲ déplacent le curseur (droite / gauche), le bouton rotatif change le chiffre. */
function enterFreq(sc, f, depuis = '145.25000', prefix = '') {
  const from = depuis.split('');
  const to = f.label.split('');
  sc.step(`${prefix}En mode fréquence, le curseur clignote sous le 1er chiffre. ▼ le déplace vers la droite, ▲ vers la gauche ; le bouton rotatif change le chiffre souligné.`)
    .set((x) => { x.cur = 0; });
  let pos = 0;
  let courant = [...from];
  to.forEach((c, i) => {
    if (c === '.' || c === from[i]) return;
    const d = Number(c) - Number(from[i]);
    const saut = i - pos - (from.slice(pos, i).includes('.') ? 1 : 0);
    const nom = i < 3 ? `${i + 1}${i ? 'e' : 'er'} chiffre` : `${i - 3}${i > 4 ? 'e' : 're'} décimale`;
    sc.step(`${saut ? `${saut} fois ▼ jusqu'au ${nom}, puis t` : `${nom[0].toUpperCase()}${nom.slice(1)} : t`}ournez le bouton de ${Math.abs(d)} cran(s) ${d > 0 ? 'horaire' : 'antihoraire'} : ${from[i]} → ${c}.`);
    if (saut) sc.key('▼', (x) => { x.cur = i; }, 'court', saut);
    courant[i] = c;
    const val = courant.join('');
    sc.key('BOUTON', (x) => { cur(x).freq = val; x.cur = i; }, 'tourner', Math.abs(d));
    pos = i;
  });
  sc.step(`ENT : ${f.label} MHz validé.`).key('ENT', (x) => { cur(x).freq = f.label; x.cur = null; });
}

const P = {
  freq: (id, label, def) => ({ id, type: 'freq', label, default: def }),
  ch: (def = 1) => ({ id: 'ch', type: 'channel', label: 'Numéro de canal (1-128)', default: def }),
  tone: (def = '88.5') => ({ id: 'tone', type: 'tone', label: 'CTCSS', default: def }),
  sel: (id, label, options, def) => ({ id, type: 'select', label, options, default: def }),
};
const chOk = (n) => Math.min(128, Math.max(1, Number(n) || 1));

// ------------------------------------------------------------------ procédures
export const ACTIONS = [
  {
    id: 'allumer', groupe: 'Bases', titre: 'Allumer et régler le volume',
    note: 'Bouton à verrou militaire : il faut tirer dessus avant de pouvoir le tourner.',
    steps: () => build((sc) => {
      sc.set((x) => { x.off = true; });
      sc.step('Tirez le bouton marche / volume vers le haut (déverrouillage), puis tournez-le : la radio s\'allume ; continuez pour régler le volume.')
        .key('VOL', (x) => { x.off = false; }, 'tourner');
      sc.step('Si le menu 31 VOL-SW est sur « Electron », le volume se règle avec les touches latérales VOL+ / VOL-.')
        .key('VOL+', () => {});
    }, init),
  },
  {
    id: 'voie', groupe: 'Bases', titre: 'Voie A (haut) / B (bas)',
    note: 'Le repère ◄ indique la voie principale (émission et réglages).',
    steps: () => build((sc) => {
      sc.step('MODE : la voie B (bas) devient principale.').key('MODE', (x) => { x.main = 'B'; });
      sc.step('MODE à nouveau : retour sur la voie A.').key('MODE', (x) => { x.main = 'A'; });
    }, init),
  },
  {
    id: 'affichage', groupe: 'Bases', titre: 'Mode fréquence ↔ canal ↔ nom',
    steps: () => build((sc) => {
      sc.step('Maintenez ALT et appuyez sur VOL+ (latérale) : affichage des canaux (« CH-001 »).')
        .key('ALT', () => {}, 'long').key('VOL+', (x) => { x.mode = 'canal'; });
      sc.step('ALT + VOL+ encore : nom du canal, puis retour aux fréquences.')
        .key('ALT', () => {}, 'long').key('VOL+', () => {})
        .key('ALT', () => {}, 'long').key('VOL+', (x) => { x.mode = 'freq'; });
    }, init),
  },
  {
    id: 'canal', groupe: 'Bases', titre: 'Changer de canal (bouton rotatif)',
    params: [P.ch(5)],
    steps: (v) => build((sc, p) => {
      const n = chOk(p.ch);
      sc.step(`En mode canal, tournez le bouton rotatif : ${n - 1 ? `${n - 1} cran(s) jusqu'à « CH-${pad3(n)} »` : '« CH-001 » est affiché'}.`);
      if (n > 1) sc.key('BOUTON', (x) => { x.a.ch = n; }, 'tourner', n - 1);
    }, canalInit, withDefaults([P.ch(5)], v)),
  },
  {
    id: 'raccourcis', groupe: 'Bases', titre: 'Raccourcis ALT + touche',
    note: 'Toujours : maintenir ALT, puis appuyer sur l\'autre touche.',
    steps: () => build((sc) => {
      sc.step('ALT + ESC : verrouiller le clavier (symbole ⊸o) ; recommencer pour déverrouiller.')
        .key('ALT', () => {}, 'long').key('ESC', (x) => { x.lock = true; })
        .key('ALT', () => {}, 'long').key('ESC', (x) => { x.lock = false; });
      sc.step('ALT + GR : balayage (scan) des fréquences ou des canaux. ESC pour l\'arrêter.')
        .key('ALT', () => {}, 'long').key('GR', (x) => { x.scan = true; })
        .key('ESC', (x) => { x.scan = false; });
      sc.step('ALT + ENT : rétroéclairage allumé / éteint.').key('ALT', () => {}, 'long').key('ENT', () => {});
      sc.step('ALT + ▼ : fréquence inversée (écoute la fréquence d\'entrée d\'un relais) ; recommencer pour annuler.')
        .key('ALT', () => {}, 'long').key('▼', (x) => { x.rev = true; })
        .key('ALT', () => {}, 'long').key('▼', (x) => { x.rev = false; });
    }, init),
  },
  {
    id: 'fm', groupe: 'Bases', titre: 'Radio FM',
    steps: () => build((sc) => {
      sc.step('GR : radio FM. Le bouton rotatif change de station.').key('GR', (x) => { x.fm = '88.0'; });
      sc.step('GR (ou ESC) : retour au talkie.').key('GR', (x) => { x.fm = null; });
    }, init),
  },
  {
    id: 'moni', groupe: 'Bases', titre: 'Écouter un signal faible (MONI)',
    steps: () => build((sc) => {
      sc.step('Maintenez MONI (latérale, sous le PTT) : le squelch s\'ouvre, on entend les signaux trop faibles.').key('MONI', () => {}, 'long');
    }, init),
  },

  // ---------------------------------------------------------------- Fréquences et canaux
  {
    id: 'frequence', groupe: 'Fréquences et canaux', titre: 'Régler une fréquence',
    note: 'Pas de clavier numérique : chiffre par chiffre, curseur avec ▼ / ▲ et valeur au bouton rotatif. Curseur supposé sur le 1er chiffre au départ.',
    params: [P.freq('freq', 'Fréquence', '446.00625')],
    steps: (v) => build((sc, p) => {
      enterFreq(sc, analyse(p.freq));
    }, init, withDefaults([P.freq('freq', '', '446.00625')], v)),
  },
  {
    id: 'ctcss', groupe: 'Fréquences et canaux', titre: 'Sous-tonalité CTCSS',
    note: '01 R-CTC = réception, 05 T-CTC = émission : mettez la même valeur, identique pour toute l\'équipe. DCS : réglages 02-03 et 06-07.',
    params: [P.tone('88.5')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 1);
      menuPick(sc, CTCSS, 'OFF', p.tone, null, 'Réception réglée.');
      sc.step('ESC, puis 4 fois ▼ jusqu\'à « 05 T-CTC », ENT.').key('ESC', (x) => { x.edit = false; })
        .key('▼', (x) => { x.l1 = '05 T-CTC'; }, 'court', 4).key('ENT', (x) => { x.edit = true; });
      menuPick(sc, CTCSS, 'OFF', p.tone, (x) => { x.tone = p.tone === 'OFF' ? '' : p.tone; }, `Émission réglée${p.tone !== 'OFF' ? ' : « CT » remplace « PT »' : ''}.`);
      exitMenu(sc);
    }, init, withDefaults([P.tone('88.5')], v)),
  },
  {
    id: 'memoire', groupe: 'Fréquences et canaux', titre: '★ Enregistrer un canal',
    note: '128 canaux pour la voie A et 128 pour la voie B (réglage 17 CH-MEM). Effacer : 18 CH-DEL.',
    params: [P.freq('freq', 'Fréquence', '446.00625'), P.ch(3)],
    steps: (v) => build((sc, p) => {
      const n = chOk(p.ch);
      enterFreq(sc, analyse(p.freq), '145.25000', '1. ');
      menuGo(sc, 17);
      menuPick(sc, Array.from({ length: 128 }, (_, i) => `CH-${pad3(i + 1)}`), 'CH-001', `CH-${pad3(n)}`,
        (x) => { x.a.ch = n; }, `Canal ${n} enregistré.`);
      exitMenu(sc, 'ESC. ALT + VOL+ pour passer en affichage canal et le retrouver.');
    }, init, withDefaults([P.freq('freq', '', '446.00625'), P.ch(3)], v)),
  },
  {
    id: 'relais', groupe: 'Fréquences et canaux', titre: 'Relais : décalage (SFT / OFFSET)',
    params: [P.freq('rx', 'Fréquence de RÉCEPTION', '438.75000'), P.freq('tx', 'Fréquence d\'ÉMISSION', '430.75000')],
    steps: (v) => build((sc, p) => {
      const o = offset(p.rx, p.tx);
      sc.step(`Réception ${o.rx.label} → émission ${o.tx.label} : décalage ${o.dir} ${o.display} MHz.`);
      enterFreq(sc, o.rx, '145.25000', 'Fréquence de réception. ');
      menuGo(sc, 14);
      menuPick(sc, ['OFF', '+', '-'], 'OFF', o.dir === 'OFF' ? 'OFF' : o.dir, (x) => { x.dir = o.dir === 'OFF' ? '' : o.dir; });
      sc.step('ESC, ▼ jusqu\'à « 15 OFFSET », ENT.').key('ESC', (x) => { x.edit = false; })
        .key('▼', (x) => { x.l1 = '15 OFFSET'; }).key('ENT', (x) => { x.edit = true; x.l2 = '00.0000'; });
      sc.step(`Réglez « ${o.display} » MHz (curseur ▼ / ▲, chiffre au bouton rotatif), puis ENT.`)
        .key('BOUTON', (x) => { x.l2 = o.display; }, 'tourner')
        .key('ENT', (x) => { x.edit = false; x.offset = o.display; });
      exitMenu(sc, `ESC : « ${o.dir} » s'affiche ; à l'émission, la radio passe sur ${o.tx.label}.`);
    }, init, withDefaults([P.freq('rx', '', '438.75000'), P.freq('tx', '', '430.75000')], v)),
  },
  {
    id: 'pas', groupe: 'Fréquences et canaux', titre: 'Pas de fréquence (STEP)',
    params: [P.sel('step', 'Pas', STEPS, '6.25K')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 16);
      menuPick(sc, STEPS, '5.00K', p.step);
      exitMenu(sc);
    }, init, withDefaults([P.sel('step', '', STEPS, '6.25K')], v)),
  },

  // ---------------------------------------------------------------- Réglages
  {
    id: 'puissance', groupe: 'Réglages', titre: 'Puissance (HIGH 10 W / MIDDLE 5 W / LOW 1 W)',
    note: 'Raccourci ALT + ▲ (cycle HIGH → MIDDLE → LOW), ou réglage 10 POWER. Préréglé sur MIDDLE.',
    params: [P.sel('power', 'Puissance', POWERS, 'LOW')],
    steps: (v) => build((sc, p) => {
      const n = (POWERS.indexOf(p.power) - POWERS.indexOf('MIDDLE') + 3) % 3;
      sc.step(n ? `Maintenez ALT et appuyez ${n} fois sur ▲ jusqu'à « ${LETTRE[p.power]} » en bas à gauche (${p.power}).` : `Déjà sur ${p.power}.`);
      for (let i = 1; i <= n; i++) {
        const lvl = POWERS[(POWERS.indexOf('MIDDLE') + i) % 3];
        sc.key('ALT', () => {}, 'long').key('▲', (x) => { x.power = lvl; });
      }
    }, init, withDefaults([P.sel('power', '', POWERS, 'LOW')], v)),
  },
  {
    id: 'sql', groupe: 'Réglages', titre: 'Squelch (silencieux)',
    params: [P.sel('sql', 'Niveau', SQL, 'SQL 3')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 26);
      menuPick(sc, SQL, 'SQL 4', p.sql);
      exitMenu(sc);
    }, init, withDefaults([P.sel('sql', '', SQL, 'SQL 3')], v)),
  },
  {
    id: 'bande', groupe: 'Réglages', titre: 'Bande large / étroite (W/NA)',
    note: 'Préréglé sur WIDE. PMR446 et la plupart des réseaux airsoft : NARR.',
    params: [P.sel('bw', 'Bande', ['WIDE', 'NARR'], 'NARR')],
    steps: (v) => build((sc, p) => {
      menuGo(sc, 11);
      menuPick(sc, ['WIDE', 'NARR'], 'WIDE', p.bw, (x) => { x.bw = p.bw === 'NARR' ? 'N' : 'W'; });
      exitMenu(sc);
    }, init, withDefaults([P.sel('bw', '', ['WIDE', 'NARR'], 'NARR')], v)),
  },
  {
    id: 'discret', groupe: 'Réglages', titre: 'Mode discret : bips des touches',
    steps: () => build((sc) => {
      menuGo(sc, 20);
      menuPick(sc, ['OFF', 'ON'], 'ON', 'OFF', null, 'Bip des touches coupé.');
      exitMenu(sc);
    }, init),
  },
  {
    id: 'brouillage', groupe: 'Réglages', titre: 'Brouillage vocal (SRMR)',
    note: 'Option, compatible seulement avec des radios du même type. Pas un vrai chiffrement.',
    steps: () => build((sc) => {
      menuGo(sc, 13);
      menuPick(sc, ['OFF', 'ON'], 'OFF', 'ON', (x) => { x.scr = true; }, 'Symbole ⇕ affiché.');
      exitMenu(sc);
    }, init),
  },
  {
    id: 'transpondeur', groupe: 'Réglages', titre: 'Transpondeur bibande (RPT)',
    note: 'Retransmet la voie A sur la voie B et inversement (relais de fortune sur un point haut). Symbole ⇔.',
    steps: () => build((sc) => {
      menuGo(sc, 27);
      menuPick(sc, ['OFF', 'ON'], 'OFF', 'ON', (x) => { x.rpt = true; });
      exitMenu(sc);
    }, init),
  },
  {
    id: 'reset', groupe: 'Réglages', titre: 'Retour aux réglages d\'usine',
    steps: () => build((sc) => {
      menuGo(sc, 30);
      menuPick(sc, ['RST-NO', 'RST-YES'], 'RST-NO', 'RST-YES', (x) => { Object.assign(x, init()); x.l1 = '30 RESET'; }, 'La radio est réinitialisée.');
      exitMenu(sc);
    }, init),
  },
];

export const PRC148TRI = {
  id: 'prc148tri',
  marque: 'TRI',
  nom: 'PRC-148 UV (MBITR)',
  description: 'Réplique AN/PRC-148 bibande VHF / UHF + réception AM aviation, 10 / 5 / 1 W, bouton rotatif de fréquence, 128 canaux par voie.',
  keys: KEYS,
  actions: ACTIONS,
  figure,
  nested,
  ratio: '300 / 700',
  avertissement: 'D\'après la notice TRI PRC-148. Non précisés par la notice, donc à vérifier sur votre radio : ENT pour entrer dans un '
    + 'réglage et valider, valeur changée au bouton rotatif, curseur de fréquence au départ sur le 1er chiffre. '
    + 'Ce n\'est pas un talkie-walkie PMR446 en libre usage : renseignez-vous avant d\'émettre (ANFR).',
};
