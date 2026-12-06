// Baofeng UV-5R : disposition des touches, menus et procédures pas à pas.
// Sources : documentation communautaire « The (Chinese) Radio Documentation
// Project » (L. Lidberg) et la liste des menus UV-5R (miklor.com).
// Points vérifiés : menus 0-40, raccourci MENU + numéro, saisie de fréquence à
// 6 chiffres arrondie au pas inférieur, réglages tonalité / mémoire uniquement
// en mode Fréquence (VFO) sur la ligne A, # court = puissance (mode canal),
// # long = verrou, * long = scan, * court = inversion, CALL = radio FM, MONI = lampe / monitor.
import { scenario } from '../builder.js';
import { analyse, offset, entryDisplay } from '../freq.js';
import { radioSvg, lcdNested } from '../radio-svg.js';

// ------------------------------------------------------------------ menus
export const MENUS = {
  0: { name: 'SQL', values: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] },
  1: { name: 'STEP', values: ['2.50K', '5.00K', '6.25K', '10.00K', '12.50K', '25.00K'] },
  2: { name: 'TXP', values: ['HIGH', 'LOW'] },
  3: { name: 'SAVE', values: ['OFF', '1', '2', '3', '4'] },
  4: { name: 'VOX', values: ['OFF', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] },
  5: { name: 'WN', values: ['WIDE', 'NARR'] },
  6: { name: 'ABR', values: ['OFF', '1', '2', '3', '4', '5'] },
  7: { name: 'TDR', values: ['OFF', 'ON'] },
  8: { name: 'BEEP', values: ['OFF', 'ON'] },
  9: { name: 'TOT', values: ['15', '30', '45', '60'] },
  10: { name: 'R-DCS', values: ['OFF'] },
  11: { name: 'R-CTCS', values: ['OFF'] },
  12: { name: 'T-DCS', values: ['OFF'] },
  13: { name: 'T-CTCS', values: ['OFF'] },
  14: { name: 'VOICE', values: ['OFF', 'ENG', 'CHI'] },
  21: { name: 'MDF-A', values: ['FREQ', 'CHAN', 'NAME'] },
  23: { name: 'BCL', values: ['OFF', 'ON'] },
  24: { name: 'AUTOLK', values: ['OFF', 'ON'] },
  25: { name: 'SFT-D', values: ['OFF', '+', '-'] },
  26: { name: 'OFFSET', values: [] },
  27: { name: 'MEM-CH', values: [] },
  28: { name: 'DEL-CH', values: [] },
  39: { name: 'ROGER', values: ['OFF', 'ON'] },
  40: { name: 'RESET', values: ['VFO', 'ALL'] },
  // UV-82 (même firmware, menus décalés en fin de liste)
  33: { name: 'BAND', values: ['VHF', 'UHF'] },
  34: { name: 'TX-AB', values: ['OFF', 'A', 'B'] },
  41: { name: 'RESET', values: ['VFO', 'ALL'] },
};

/** Fréquences PMR446 (8 canaux analogiques historiques) : affichage « 446.006 » + petits chiffres « 25 ». */
export const PMR446 = [
  ['446.006', '25'], ['446.018', '75'], ['446.031', '25'], ['446.043', '75'],
  ['446.056', '25'], ['446.068', '75'], ['446.081', '25'], ['446.093', '75'],
];

// ------------------------------------------------------------------ écran
export function screen(st) {
  const base = { icons: [...st.icons], bars: st.bars ?? 0, battery: 3, light: st.light ?? 'orange' };
  if (st.mode === 'menu' && st.menu) {
    const m = MENUS[st.menu.num] ?? { name: '', values: [''] };
    const value = st.settings[st.menu.num] ?? m.values[0] ?? '';
    return {
      ...base,
      lines: [
        { text: m.name, ch: String(st.menu.num), arrow: !st.menu.edit },
        { text: value, arrow: st.menu.edit, blink: false },
      ],
    };
  }
  const line = (id) => {
    const v = st[id];
    const typing = st.entry != null && st.active === id;
    return {
      text: typing ? st.entry : (st.mode === 'mr' && st.mdfA === 'NAME' && v.name ? v.name : v.f),
      small: typing || (st.mode === 'mr' && st.mdfA === 'NAME' && v.name) ? '' : v.m,
      ch: st.mode === 'mr' ? String(v.ch ?? '') : '',
      arrow: st.active === id,
    };
  };
  return { ...base, lines: [line('a'), line('b')] };
}

// ------------------------------------------------------------------ touches (schéma)
// Coordonnées dans le dessin SVG (viewBox 0 0 300 523), relevées sur une photo de face.
const COLS = [64, 110, 156, 201];
const ROWS = [390, 419, 448];
const grid = (id, label, sub, col, row) => ({ id, label, sub, x: COLS[col], y: ROWS[row], w: col === 0 ? 36 : 35, h: 21 });
const KEYS = [
  { id: 'VFO/MR', label: 'VFO/MR', x: 57, y: 212, w: 44, h: 26, color: 'orange' },
  { id: 'A/B', label: 'A/B', x: 66, y: 316, w: 36, h: 21, color: 'bleu' },
  { id: 'BAND', label: 'BAND', x: 213, y: 318, w: 32, h: 20 },
  { id: 'MENU', label: 'MENU', x: 64, y: 360, w: 36, h: 20 },
  { id: '▲', label: '▲', x: 110, y: 360, w: 35, h: 20 },
  { id: '▼', label: '▼', x: 156, y: 360, w: 35, h: 20 },
  { id: 'EXIT', label: 'EXIT', x: 201, y: 360, w: 35, h: 20 },
  grid('1', '1', 'STEP', 0, 0), grid('2', '2', 'TXP', 1, 0), grid('3', '3', 'SAVE', 2, 0), grid('*', '✱', 'SCAN', 3, 0),
  grid('4', '4', 'VOX', 0, 1), grid('5', '5', 'WN', 1, 1), grid('6', '6', 'ABR', 2, 1), grid('0', '0', 'SQL', 3, 1),
  grid('7', '7', 'TDR', 0, 2), grid('8', '8', 'BEEP', 1, 2), grid('9', '9', 'TOT', 2, 2), grid('#', '#', 'KEY', 3, 2),
  // Touches latérales (côté gauche) et bouton du dessus
  { id: 'CALL', label: 'CALL', x: 26, y: 150, w: 10, h: 24, side: true, color: 'orange' },
  { id: 'PTT', label: 'PTT', x: 24, y: 188, w: 12, h: 72, side: true },
  { id: 'MONI', label: 'MONI', x: 26, y: 282, w: 10, h: 36, side: true },
  { id: 'VOL', label: 'VOL', x: 186, y: 28, w: 64, h: 48, knob: true },
];

// ------------------------------------------------------------------ procédures
export const vfoInit = () => ({
  mode: 'vfo', prevMode: 'vfo', active: 'a', entry: null, bars: 0,
  a: { f: '446.006', m: '25', ch: '' }, b: { f: '446.018', m: '75', ch: '' },
  icons: [], settings: { 0: '5', 1: '6.25K', 2: 'HIGH', 5: 'WIDE', 7: 'OFF', 8: 'ON', 11: 'OFF', 13: 'OFF', 14: 'ENG' },
});
export const mrInit = () => ({
  ...vfoInit(), mode: 'mr', prevMode: 'mr',
  a: { f: '446.006', m: '25', ch: '1' }, b: { f: '446.018', m: '75', ch: '2' },
});
const model = { screen };
const S = (init) => scenario(model, init);

/** Réglage d'un menu à liste : MENU, numéro, MENU, ▲ jusqu'à la valeur, MENU, EXIT. */
export function menuSetting(sc, num, target, { from, intro, after, effect, confirmText } = {}) {
  const m = MENUS[num];
  const start = from ?? sc.state.settings[num] ?? m.values[0];
  sc.set((s) => { s.settings[num] = start; });
  sc.step(intro ?? `Appuyez sur MENU puis tapez ${String(num).split('').join(' puis ')} : l'écran affiche « ${m.name} » (menu n° ${num}) et sa valeur actuelle en dessous.`)
    .menuOpen(num);
  sc.step('Appuyez sur MENU pour modifier : la flèche ▶ passe sur la ligne du bas (la valeur).').menuEnter();
  const i0 = m.values.indexOf(start);
  const i1 = m.values.indexOf(target);
  const n = Math.abs(i1 - i0);
  const key = i1 > i0 ? '▲' : '▼';
  if (n) {
    // Valeur affichée après chaque appui sur ▲ / ▼
    const seq = Array.from({ length: n }, (_, k) => m.values[i0 + (i1 > i0 ? k + 1 : -(k + 1))]);
    sc.step(`Appuyez ${n > 1 ? `${n} fois ` : ''}sur ${key} jusqu'à « ${target} ».`).menuValue(Array(n).fill(key), seq);
  }
  sc.step(confirmText ?? 'Appuyez sur MENU pour confirmer (la radio annonce « Confirm » si la voix est activée).').menuConfirm(effect);
  sc.step(after ?? 'Appuyez sur EXIT pour quitter le menu.').exit();
  return sc;
}

/** Saisie d'une tonalité CTCSS au clavier, menu déjà sélectionné (ex. 88.5 Hz → 8 8 5). */
export function typeTone(sc, num, tone) {
  const digits = tone.replace('.', '').split('');
  sc.step('Appuyez sur MENU pour modifier la valeur (flèche sur la ligne du bas).').menuEnter();
  let typed = '';
  sc.step(`Tapez ${digits.join(' ')} (${tone} Hz, sans la virgule). Avec ▲/▼ on peut aussi faire défiler les tonalités.`);
  digits.forEach((d, i) => {
    typed += d;
    const shown = i === digits.length - 1 ? tone : typed;
    sc.key(d, (s) => { s.settings[num] = shown; });
  });
  sc.step('Appuyez sur MENU pour confirmer.').menuConfirm();
}

/** MENU + numéro du menu de tonalité, puis saisie de la tonalité. */
export function ctcss(sc, num, tone) {
  sc.set((s) => { s.prevMode = 'vfo'; });
  sc.step(`Appuyez sur MENU puis tapez ${String(num).split('').join(' ')} : « ${MENUS[num].name} » s'affiche.`).menuOpen(num);
  typeTone(sc, num, tone);
  return sc;
}

/** Fusionne les valeurs saisies par le joueur avec les valeurs par défaut des paramètres. */
export function withDefaults(params = [], values = {}) {
  return Object.fromEntries(params.map((p) => [p.id, values[p.id] ?? p.default]));
}

export function build(fn, init, p = {}) {
  const sc = S(init());
  fn(sc, p);
  return sc.build();
}

/** Bande (VHF / UHF) affichée sur une ligne. */
const bandOf = (line) => analyse(`${line.f}${line.m ?? ''}`).band ?? null;

/** Règle le pas si la fréquence l'exige (ex. 6.25K pour le PMR446). */
export function ensureStep(sc, f) {
  if (sc.state.settings[1] === f.step) return;
  menuSetting(sc, 1, f.step, {
    intro: `Cette fréquence demande un pas de ${f.step.replace('K', ' kHz')} : MENU puis 1, « STEP » s'affiche.`,
    after: `Appuyez sur EXIT. Pas réglé sur ${f.step}.`,
  });
}

/** Saisie d'une fréquence sur la ligne A en mode Fréquence (BAND si besoin, puis 6 chiffres). */
export function typeFreq(sc, f, prefix = '', { bandKey = true } = {}) {
  if (bandKey && bandOf(sc.state.a) !== f.band) {
    sc.step(`${prefix}Appuyez sur BAND pour passer en ${f.band} (${f.band === 'UHF' ? '400-520' : '136-174'} MHz).`)
      .key('BAND', (s) => { s.a = { f: f.band === 'UHF' ? '400.025' : '136.025', m: '', ch: '' }; });
  }
  const typed = f.typed;
  const exact = f.small ? ` La radio n'accepte que 3 décimales et arrondit au pas inférieur : ${typed.slice(0, 3).join('')}.${typed.slice(3).join('')} → ${f.label} (affiché « ${f.main} » + « ${f.small} »).` : '';
  sc.step(`${prefix}Tapez ${typed.slice(0, 3).join(' ')} puis ${typed.slice(3).join(' ')}.${exact}`);
  typed.forEach((d, i) => {
    const last = i === typed.length - 1;
    sc.key(d, (s) => {
      if (last) { s.entry = null; s.a = { f: f.main, m: f.small, ch: '' }; } else s.entry = entryDisplay(typed.slice(0, i + 1));
    });
  });
}

/** Enregistre la ligne A dans un canal (MEM-CH, menu 27). */
export function memStore(sc, ch, { intro, confirm } = {}) {
  const n = String(ch).padStart(3, '0');
  sc.set((s) => { s.settings[27] = 'CH-000'; });
  sc.step(intro ?? 'Appuyez sur MENU puis tapez 2 7 : « MEM-CH » (menu 27).').menuOpen(27);
  sc.step(`Appuyez sur MENU, puis tapez ${n.split('').join(' ')} (canal ${Number(ch)}).`).menuEnter();
  n.split('').forEach((d, i) => sc.key(d, (s) => { s.settings[27] = `CH-${n.slice(0, i + 1).padStart(3, '0')}`; }));
  sc.step(confirm ?? 'Appuyez sur MENU pour enregistrer (annonce vocale de confirmation).').menuConfirm();
  sc.step('Appuyez sur EXIT pour quitter le menu.').exit();
}

/** Nom du canal : non programmable au clavier sur l'UV-5R. */
function nameSteps(sc, name, ch) {
  const nm = String(name).toUpperCase().slice(0, 6);
  sc.step(`Nom « ${nm} » : sur l'UV-5R, le nom d'un canal (6 caractères max.) ne se saisit PAS au clavier. Il se programme par ordinateur (logiciel gratuit CHIRP + câble USB). Une fois programmé, voici comment l'afficher :`);
  sc.set((s) => { s.mode = 'mr'; s.a.ch = String(Number(ch)); s.settings[21] = 'FREQ'; });
  menuSetting(sc, 21, 'NAME', {
    from: 'FREQ', intro: 'En mode Canal : MENU puis 2 1, « MDF-A » (affichage de la ligne A).',
    effect: (s) => { s.a.name = nm; s.mdfA = 'NAME'; }, after: `Appuyez sur EXIT : la ligne A affiche le nom « ${nm} » au lieu de la fréquence.`,
  });
}

/** Paramètres réutilisables. */
export const P = {
  freq: (def = '446.00625') => ({ id: 'freq', type: 'freq', label: 'Fréquence', default: def }),
  ch: (def = 1, label = 'Numéro de canal (0-127)') => ({ id: 'ch', type: 'channel', label, default: def }),
  tone: (def = 'OFF', label = 'CTCSS') => ({ id: 'tone', type: 'tone', label, default: def }),
  name: () => ({ id: 'name', type: 'text', label: 'Nom du canal (facultatif, 6 car.)', default: '', max: 6 }),
};

export const ACTIONS = [
  // ---------------------------------------------------------------- Bases
  {
    id: 'allumer', groupe: 'Bases', titre: 'Allumer et régler le volume',
    steps: () => build((sc) => {
      sc.set((s) => { s.light = 'eteint'; s.a.f = ''; s.a.m = ''; s.b.f = ''; s.b.m = ''; s.active = null; });
      sc.step('Tournez le bouton VOLUME dans le sens horaire jusqu\'au « clic » : double bip, l\'écran et le rétroéclairage s\'allument.')
        .key('VOL', (s) => Object.assign(s, vfoInit()), 'tourner');
      sc.step('Maintenez MONI (touche latérale sous le PTT) : le squelch s\'ouvre et vous entendez le souffle. Réglez le volume pendant ce temps.')
        .key('MONI', (s) => { s.bars = 0; }, 'long');
      sc.step('Relâchez MONI. Pour éteindre : tournez VOLUME à fond dans le sens inverse jusqu\'au « clic ».');
    }, vfoInit),
  },
  {
    id: 'vfomr', groupe: 'Bases', titre: 'Passer en mode Fréquence ↔ Canal',
    note: 'Le mode Canal (MR) n\'est utile que si des canaux sont enregistrés.',
    steps: () => build((sc) => {
      sc.step('Mode Fréquence (VFO) : la fréquence s\'affiche, sans petit numéro de canal à droite.');
      sc.step('Appuyez sur VFO/MR (touche orange) : mode Canal (MR). Le numéro du canal apparaît en petit à droite.')
        .key('VFO/MR', (s) => { s.mode = 'mr'; s.a.ch = '1'; s.b.ch = '2'; });
      sc.step('Appuyez de nouveau sur VFO/MR pour revenir en mode Fréquence.')
        .key('VFO/MR', (s) => { s.mode = 'vfo'; });
    }, vfoInit),
  },
  {
    id: 'ab', groupe: 'Bases', titre: 'Choisir la ligne A ou B',
    note: 'La ligne marquée ▲ est celle sur laquelle vous écoutez et émettez.',
    steps: () => build((sc) => {
      sc.step('Le petit triangle ▲ à gauche indique la ligne active (A en haut).');
      sc.step('Appuyez sur A/B (touche bleue) : le triangle passe sur la ligne B (en bas).').key('A/B', (s) => { s.active = 'b'; });
      sc.step('Appuyez de nouveau sur A/B pour revenir sur la ligne A.').key('A/B', (s) => { s.active = 'a'; });
    }, vfoInit),
  },
  {
    id: 'canal', groupe: 'Bases', titre: 'Aller à un canal enregistré',
    note: 'En mode Canal (MR). Indiquez la fréquence enregistrée sur ce canal pour un affichage fidèle.',
    params: [P.ch(3, 'Canal à afficher (0-127)'), P.freq('446.03125')],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      const n = String(p.ch).padStart(3, '0');
      sc.step('En mode Canal, le numéro du canal est affiché en petit à droite. ▲ / ▼ = canal suivant / précédent.');
      sc.step(`Accès direct : tapez le numéro sur 3 chiffres : ${n.split('').join(' ')}.`);
      n.split('').forEach((d, i) => sc.key(d, (s) => {
        if (i === 2) s.a = { f: f.main, m: f.small, ch: String(Number(p.ch)) };
      }));
      sc.step(`Canal ${Number(p.ch)} affiché : ${f.label} MHz.`);
    }, mrInit, withDefaults([P.ch(3), P.freq('446.03125')], v)),
  },
  {
    id: 'verrou', groupe: 'Bases', titre: 'Verrouiller / déverrouiller le clavier',
    note: 'Le verrou bloque tout le clavier sauf les touches latérales (PTT, CALL, MONI).',
    steps: () => build((sc) => {
      sc.step('Maintenez # pendant environ 2 secondes : l\'icône de verrou apparaît en haut de l\'écran.')
        .key('#', (s) => { s.icons.push('LOCK'); }, 'long');
      sc.step('Pour déverrouiller : maintenez de nouveau # pendant 2 secondes.')
        .key('#', (s) => { s.icons = s.icons.filter((i) => i !== 'LOCK'); }, 'long');
    }, mrInit),
  },
  {
    id: 'puissance', groupe: 'Bases', titre: 'Puissance rapide Haute / Basse (mode Canal)',
    note: 'Temporaire : revient au réglage du canal si vous changez de canal ou de mode.',
    steps: () => build((sc) => {
      sc.step('En mode Canal, appuyez brièvement sur # : passage en puissance basse, l\'icône « L » s\'allume.')
        .key('#', (s) => { s.icons.push('L'); });
      sc.step('Appuyez de nouveau brièvement sur # pour repasser en puissance haute.')
        .key('#', (s) => { s.icons = s.icons.filter((i) => i !== 'L'); });
    }, mrInit),
  },
  {
    id: 'scan', groupe: 'Bases', titre: 'Lancer / arrêter le scan',
    note: 'En mode Fréquence la radio balaye au pas réglé ; en mode Canal elle balaye les canaux enregistrés.',
    steps: () => build((sc) => {
      sc.step('Maintenez ✱ SCAN pendant environ 2 secondes : le scan démarre, les canaux défilent.')
        .key('*', (s) => { s.a = { f: PMR446[1][0], m: PMR446[1][1], ch: '2' }; }, 'long');
      sc.step('Le scan s\'arrête sur un canal actif (puis reprend selon le menu 18 SC-REV).')
        .set((s) => { s.a = { f: PMR446[3][0], m: PMR446[3][1], ch: '4' }; s.bars = 4; });
      sc.step('Appuyez sur n\'importe quelle touche (ex. EXIT) pour arrêter le scan.')
        .key('EXIT', (s) => { s.bars = 0; });
    }, mrInit),
  },
  {
    id: 'torche', groupe: 'Bases', titre: 'Lampe torche et radio FM',
    steps: () => build((sc) => {
      sc.step('Appui bref sur MONI : la lampe (sur le dessus) s\'allume. Nouvel appui bref : elle s\'éteint.').key('MONI', () => {});
      sc.step('Appui bref sur CALL (petite touche orange en haut du côté) : radio FM (65-108 MHz). Nouvel appui bref : retour à la radio.')
        .key('CALL', () => {});
      sc.step('⚠ Appui LONG sur CALL = alarme (sirène). Appuyez de nouveau sur CALL pour l\'arrêter.');
    }, mrInit),
  },

  // ---------------------------------------------------------------- Fréquences et canaux
  {
    id: 'frequence', groupe: 'Fréquences et canaux', titre: 'Saisir une fréquence',
    note: 'En mode Fréquence (VFO), ligne A. Le pas est réglé automatiquement si nécessaire.',
    params: [P.freq()],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      sc.set((s) => { s.a = { f: '136.025', m: '', ch: '' }; });
      sc.step('Vérifiez le mode Fréquence (pas de petit numéro de canal) et la ligne A (▲ en haut). Sinon : VFO/MR et A/B.');
      ensureStep(sc, f);
      typeFreq(sc, f);
    }, vfoInit, withDefaults([P.freq()], v)),
  },
  {
    id: 'pas', groupe: 'Fréquences et canaux', titre: 'Régler le pas de fréquence (STEP)',
    note: '6.25K pour le PMR446 (446.00625, 446.01875…).',
    params: [{ id: 'step', type: 'select', label: 'Pas', default: '6.25K', options: MENUS[1].values }],
    steps: (v) => build((sc, p) => menuSetting(sc, 1, p.step, { from: p.step === '2.50K' ? '6.25K' : '2.50K' }),
      vfoInit, withDefaults([{ id: 'step', default: '6.25K' }], v)),
  },
  {
    id: 'ctcss', groupe: 'Fréquences et canaux', titre: 'Régler un CTCSS (réception et émission)',
    note: 'À faire en mode Fréquence (VFO) : en mode Canal, les menus de tonalité sont sans effet. Enregistrez ensuite le canal (MEM-CH).',
    params: [P.tone('88.5', 'CTCSS réception (R-CTCS)'), { ...P.tone('88.5', 'CTCSS émission (T-CTCS)'), id: 'toneTx' }],
    steps: (v) => build((sc, p) => {
      if (p.tone !== 'OFF') ctcss(sc, 11, p.tone);
      if (p.toneTx !== 'OFF') {
        if (p.tone !== 'OFF') {
          sc.step('Sans quitter le menu, tapez 1 puis 3 pour le menu 13 T-CTCS (émission).')
            .key('1', (s) => { s.menu = { num: 1, edit: false }; })
            .key('3', (s) => { s.menu = { num: 13, edit: false }; });
          typeTone(sc, 13, p.toneTx);
        } else ctcss(sc, 13, p.toneTx);
      }
      if (p.tone === 'OFF' && p.toneTx === 'OFF') { sc.step('Aucune tonalité choisie : rien à régler (valeur OFF par défaut).'); return; }
      sc.set((s) => { s.icons.push('CT'); });
      sc.step('Appuyez sur EXIT : l\'icône « CT » s\'allume en haut de l\'écran.').exit();
    }, vfoInit, withDefaults([P.tone('88.5'), { id: 'toneTx', default: '88.5' }], v)),
  },
  {
    id: 'memch', groupe: 'Fréquences et canaux', titre: 'Enregistrer un canal (fréquence, CTCSS, nom)',
    note: 'En mode Fréquence, ligne A. Un canal déjà occupé doit d\'abord être supprimé (DEL-CH).',
    params: [P.freq(), P.ch(1), P.tone('OFF'), P.name()],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      sc.set((s) => { s.a = { f: '136.025', m: '', ch: '' }; });
      sc.step('Mode Fréquence (VFO), ligne A (▲ en haut). Sinon : VFO/MR puis A/B.');
      ensureStep(sc, f);
      typeFreq(sc, f);
      if (p.tone !== 'OFF') {
        ctcss(sc, 11, p.tone);
        sc.step('Tapez 1 3 pour le menu T-CTCS (émission).')
          .key('1', (s) => { s.menu = { num: 1, edit: false }; })
          .key('3', (s) => { s.menu = { num: 13, edit: false }; });
        typeTone(sc, 13, p.tone);
        sc.set((s) => { s.icons.push('CT'); });
        sc.step('Appuyez sur EXIT : l\'icône « CT » s\'allume.').exit();
      }
      memStore(sc, p.ch);
      sc.step(`Appuyez sur VFO/MR pour vérifier : le canal ${Number(p.ch)} s'affiche en mode Canal.`)
        .key('VFO/MR', (s) => { s.mode = 'mr'; s.a.ch = String(Number(p.ch)); s.b.ch = ''; });
      if (p.name) nameSteps(sc, p.name, p.ch);
    }, vfoInit, withDefaults([P.freq(), P.ch(1), P.tone('OFF'), P.name()], v)),
  },
  {
    id: 'relais', groupe: 'Fréquences et canaux', titre: 'Canal relais : émission ≠ réception (offset)',
    note: 'Indiquez la fréquence de réception et celle d\'émission : le décalage (sens + / - et valeur) est calculé automatiquement.',
    params: [
      { id: 'rx', type: 'freq', label: 'Fréquence de RÉCEPTION', default: '145.600' },
      { id: 'tx', type: 'freq', label: 'Fréquence d\'ÉMISSION', default: '145.000' },
      P.ch(10), P.tone('OFF', 'CTCSS d\'émission (accès relais)'),
    ],
    steps: (v) => build((sc, p) => {
      const o = offset(p.rx, p.tx);
      const rx = o.rx;
      sc.set((s) => { s.a = { f: '136.025', m: '', ch: '' }; });
      sc.step(`Réception ${rx.label} → émission ${o.tx.label} : décalage ${o.dir === 'OFF' ? 'nul (simplex)' : `${o.dir} ${o.display} MHz`}. Placez-vous en mode Fréquence, ligne A.`);
      ensureStep(sc, rx);
      typeFreq(sc, rx, 'Fréquence de réception : ');
      if (o.dir !== 'OFF' && o.method === 'offset') {
        menuSetting(sc, 25, o.dir, {
          from: 'OFF', intro: `Sens du décalage : MENU puis 2 5, « SFT-D ». Émission ${o.dir === '+' ? 'au-dessus' : 'en dessous'} de la réception → « ${o.dir} ».`,
          effect: (s) => { s.icons.push(o.dir); }, after: `Appuyez sur EXIT : l'icône « ${o.dir} » s'allume.`,
        });
        sc.set((s) => { s.settings[26] = '00.000'; });
        sc.step('Valeur du décalage : MENU puis 2 6, « OFFSET ».').menuOpen(26);
        sc.step(`Appuyez sur MENU, puis tapez ${o.typed.join(' ')} (= ${o.display} MHz).`).menuEnter();
        let typed = '';
        o.typed.forEach((d) => {
          typed += d;
          const shown = typed.length <= 2 ? typed : `${typed.slice(0, 2)}.${typed.slice(2)}`;
          sc.key(d, (s) => { s.settings[26] = shown; });
        });
        sc.step('Appuyez sur MENU pour confirmer, puis EXIT.').menuConfirm().exit();
      }
      if (p.tone !== 'OFF') {
        ctcss(sc, 13, p.tone);
        sc.set((s) => { s.icons.push('CT'); });
        sc.step('Appuyez sur EXIT : l\'icône « CT » s\'allume.').exit();
      }
      memStore(sc, p.ch, o.method === 'split' && o.dir !== 'OFF' ? {
        intro: `Décalage de ${(o.offsetHz / 1000).toLocaleString('fr-FR')} kHz : impossible par le menu OFFSET (pas de 10 kHz). Méthode « split » : enregistrez d'abord la RÉCEPTION. MENU puis 2 7.`,
        confirm: 'Appuyez sur MENU : la réception est enregistrée.',
      } : {});
      if (o.method === 'split' && o.dir !== 'OFF') {
        typeFreq(sc, o.tx, 'Fréquence d\'émission : ');
        memStore(sc, p.ch, {
          intro: 'Enregistrez l\'ÉMISSION dans le MÊME canal : MENU puis 2 7.',
          confirm: 'Appuyez sur MENU : la radio enregistre cette fréquence comme émission du canal (annonce « Transmit memory »).',
        });
      }
      sc.step(`Appuyez sur VFO/MR : le canal ${Number(p.ch)} affiche la réception ; en appuyant sur PTT la radio émet sur ${o.tx.label}.`)
        .key('VFO/MR', (s) => { s.mode = 'mr'; s.a = { f: rx.main, m: rx.small, ch: String(Number(p.ch)) }; s.b.ch = ''; });
    }, vfoInit, withDefaults([{ id: 'rx', default: '145.600' }, { id: 'tx', default: '145.000' }, P.ch(10), P.tone('OFF')], v)),
  },
  {
    id: 'delch', groupe: 'Fréquences et canaux', titre: 'Supprimer un canal (DEL-CH)',
    note: 'Un canal enregistré ne se modifie pas : on le supprime puis on le réenregistre.',
    params: [P.ch(3, 'Canal à supprimer (0-127)')],
    steps: (v) => build((sc, p) => {
      const n = String(p.ch).padStart(3, '0');
      sc.set((s) => { s.settings[28] = 'CH-000'; });
      sc.step('Appuyez sur MENU puis tapez 2 8 : « DEL-CH » (menu 28).').menuOpen(28);
      sc.step(`Appuyez sur MENU, puis tapez ${n.split('').join(' ')}.`).menuEnter();
      n.split('').forEach((d, i) => sc.key(d, (s) => { s.settings[28] = `CH-${n.slice(0, i + 1).padStart(3, '0')}`; }));
      sc.step('Appuyez sur MENU pour supprimer, puis EXIT.').menuConfirm().exit();
    }, vfoInit, withDefaults([P.ch(3)], v)),
  },
  {
    id: 'pmr446', groupe: 'Fréquences et canaux', titre: '★ Programmer un canal PMR446 complet',
    note: 'Enchaîne : pas 6.25K, bande étroite, puissance basse, fréquence, CTCSS, enregistrement. Vérifiez la réglementation (voir ci-dessous).',
    params: [
      { id: 'pmr', type: 'select', label: 'Canal PMR446', default: '1', options: PMR446.map((_, i) => String(i + 1)) },
      P.ch(1, 'Enregistrer dans le canal mémoire'), P.tone('OFF'), P.name(),
    ],
    steps: (v) => build((sc, p) => {
      const [main, small] = PMR446[Number(p.pmr) - 1];
      const f = analyse(`${main}${small}`);
      sc.set((s) => { s.a = { f: '136.025', m: '', ch: '' }; s.settings[1] = '2.50K'; });
      sc.step('1/5 — Placez-vous en mode Fréquence (VFO), ligne A (▲ en haut).');
      ensureStep(sc, f);
      menuSetting(sc, 5, 'NARR', {
        from: 'WIDE', intro: '2/5 — Bande étroite (PMR446 = 12,5 kHz) : MENU puis 5, « WN » s\'affiche.',
        effect: (s) => { s.icons.push('N'); }, after: 'Appuyez sur EXIT : l\'icône « N » s\'allume.',
      });
      menuSetting(sc, 2, 'LOW', {
        from: 'HIGH', intro: '3/5 — Puissance basse : MENU puis 2, « TXP » s\'affiche.',
        effect: (s) => { s.icons.push('L'); }, after: 'Appuyez sur EXIT : l\'icône « L » s\'allume.',
      });
      typeFreq(sc, f, `4/5 — PMR ${p.pmr} (${f.label}) : `);
      if (p.tone !== 'OFF') {
        ctcss(sc, 11, p.tone);
        sc.step('Tapez 1 3 pour le menu T-CTCS (émission).')
          .key('1', (s) => { s.menu = { num: 1, edit: false }; })
          .key('3', (s) => { s.menu = { num: 13, edit: false }; });
        typeTone(sc, 13, p.tone);
        sc.set((s) => { s.icons.push('CT'); });
        sc.step('Appuyez sur EXIT : l\'icône « CT » s\'allume.').exit();
      }
      memStore(sc, p.ch, { intro: '5/5 — Enregistrer : MENU puis 2 7 (« MEM-CH »).' });
      sc.step(`Appuyez sur VFO/MR : votre canal ${Number(p.ch)} est prêt en mode Canal.`)
        .key('VFO/MR', (s) => { s.mode = 'mr'; s.a.ch = String(Number(p.ch)); s.b.ch = ''; });
      if (p.name) nameSteps(sc, p.name, p.ch);
    }, vfoInit, withDefaults([{ id: 'pmr', default: '1' }, P.ch(1), P.tone('OFF'), P.name()], v)),
  },

  // ---------------------------------------------------------------- Réglages utiles
  {
    id: 'sql', groupe: 'Réglages', titre: 'Régler le squelch (SQL)',
    note: '0 = squelch ouvert (souffle permanent), 9 = le plus fermé. 5 est un bon compromis.',
    params: [{ id: 'level', type: 'select', label: 'Niveau', default: '5', options: MENUS[0].values }],
    steps: (v) => build((sc, p) => menuSetting(sc, 0, p.level, { from: p.level === '3' ? '5' : '3' }),
      vfoInit, withDefaults([{ id: 'level', default: '5' }], v)),
  },
  {
    id: 'txp', groupe: 'Réglages', titre: 'Puissance d\'émission (TXP)',
    note: 'En mode Fréquence (le réglage est ensuite enregistré avec le canal).',
    steps: () => build((sc) => menuSetting(sc, 2, 'LOW', {
      from: 'HIGH', effect: (s) => { s.icons.push('L'); }, after: 'Appuyez sur EXIT : l\'icône « L » (puissance basse) s\'allume.',
    }), vfoInit),
  },
  {
    id: 'wn', groupe: 'Réglages', titre: 'Bande étroite / large (WN)',
    note: 'PMR446 = bande étroite (NARR). En mode Fréquence.',
    steps: () => build((sc) => menuSetting(sc, 5, 'NARR', {
      from: 'WIDE', effect: (s) => { s.icons.push('N'); }, after: 'Appuyez sur EXIT : l\'icône « N » s\'allume.',
    }), vfoInit),
  },
  {
    id: 'tdr', groupe: 'Réglages', titre: 'Double veille A + B (TDR)',
    note: 'La radio écoute les deux lignes ; elle reste sur celle qui reçoit un signal.',
    steps: () => build((sc) => menuSetting(sc, 7, 'ON', {
      from: 'OFF', effect: (s) => { s.icons.push('S'); }, after: 'Appuyez sur EXIT : l\'icône « S » s\'allume.',
    }), mrInit),
  },
  {
    id: 'discret', groupe: 'Réglages', titre: 'Mode discret : couper les bips et la voix',
    note: 'BEEP (menu 8) = bip des touches ; VOICE (menu 14) = annonces vocales.',
    steps: () => build((sc) => {
      menuSetting(sc, 8, 'OFF', { from: 'ON', after: 'Appuyez sur EXIT. Les touches ne bipent plus.' });
      menuSetting(sc, 14, 'OFF', { from: 'ENG', after: 'Appuyez sur EXIT. Les annonces vocales sont coupées.' });
    }, mrInit),
  },
];

export const UV5R = {
  id: 'uv5r',
  marque: 'Baofeng',
  nom: 'UV-5R',
  description: 'Bibande VHF/UHF, la radio la plus répandue en airsoft.',
  keys: KEYS,
  menus: MENUS,
  figure: (screen) => radioSvg(UV5R, screen),
  nested: (screen) => lcdNested(screen),
  ratio: '300 / 523',
  actions: ACTIONS,
  avertissement: "En Europe, émettre sur les fréquences PMR446 sans licence n'est autorisé qu'avec un poste PMR446 homologué "
    + '(0,5 W, antenne fixe). L\'UV-5R n\'est pas homologué PMR446 : renseignez-vous sur la réglementation avant d\'émettre.',
};
