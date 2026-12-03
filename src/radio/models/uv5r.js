// Baofeng UV-5R : disposition des touches, menus et procédures pas à pas.
// Sources : documentation communautaire « The (Chinese) Radio Documentation
// Project » (L. Lidberg) et la liste des menus UV-5R (miklor.com).
// Points vérifiés : menus 0-40, raccourci MENU + numéro, saisie de fréquence à
// 6 chiffres arrondie au pas inférieur, réglages tonalité / mémoire uniquement
// en mode Fréquence (VFO) sur la ligne A, # court = puissance (mode canal),
// # long = verrou, * long = scan, * court = inversion, CALL = radio FM, MONI = lampe / monitor.
import { scenario } from '../builder.js';

// ------------------------------------------------------------------ menus
const MENUS = {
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
  27: { name: 'MEM-CH', values: [] },
  28: { name: 'DEL-CH', values: [] },
  39: { name: 'ROGER', values: ['OFF', 'ON'] },
  40: { name: 'RESET', values: ['VFO', 'ALL'] },
};

/** Fréquences PMR446 (8 canaux analogiques historiques) : affichage « 446.006 » + petits chiffres « 25 ». */
export const PMR446 = [
  ['446.006', '25'], ['446.018', '75'], ['446.031', '25'], ['446.043', '75'],
  ['446.056', '25'], ['446.068', '75'], ['446.081', '25'], ['446.093', '75'],
];

// ------------------------------------------------------------------ écran
function screen(st) {
  const base = { icons: [...st.icons], bars: st.bars ?? 0, battery: 3, light: st.light ?? 'bleu' };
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
      text: typing ? st.entry : v.f,
      small: typing ? '' : v.m,
      ch: st.mode === 'mr' ? String(v.ch ?? '') : '',
      arrow: st.active === id,
    };
  };
  return { ...base, lines: [line('a'), line('b')] };
}

// ------------------------------------------------------------------ touches (schéma)
// Coordonnées dans le dessin SVG (viewBox 0 0 260 640).
const KEYS = [
  { id: 'VFO/MR', label: 'VFO/MR', x: 36, y: 346, w: 58, h: 22, color: 'orange' },
  { id: 'A/B', label: 'A/B', x: 101, y: 346, w: 58, h: 22, color: 'orange' },
  { id: 'BAND', label: 'BAND', x: 166, y: 346, w: 58, h: 22, color: 'orange' },
  { id: 'MENU', label: 'MENU', x: 30, y: 380, w: 46, h: 36 },
  { id: '▲', label: '▲', x: 30, y: 424, w: 46, h: 36 },
  { id: '▼', label: '▼', x: 30, y: 468, w: 46, h: 36 },
  { id: 'EXIT', label: 'EXIT', x: 30, y: 512, w: 46, h: 36 },
  { id: '1', label: '1', sub: 'STEP', x: 84, y: 380, w: 46, h: 36 },
  { id: '2', label: '2', sub: 'TXP', x: 137, y: 380, w: 46, h: 36 },
  { id: '3', label: '3', sub: 'SAVE', x: 190, y: 380, w: 46, h: 36 },
  { id: '4', label: '4', sub: 'VOX', x: 84, y: 424, w: 46, h: 36 },
  { id: '5', label: '5', sub: 'WN', x: 137, y: 424, w: 46, h: 36 },
  { id: '6', label: '6', sub: 'ABR', x: 190, y: 424, w: 46, h: 36 },
  { id: '7', label: '7', sub: 'TDR', x: 84, y: 468, w: 46, h: 36 },
  { id: '8', label: '8', sub: 'BEEP', x: 137, y: 468, w: 46, h: 36 },
  { id: '9', label: '9', sub: 'TOT', x: 190, y: 468, w: 46, h: 36 },
  { id: '*', label: '✱', sub: 'SCAN', x: 84, y: 512, w: 46, h: 36 },
  { id: '0', label: '0', sub: 'SQL', x: 137, y: 512, w: 46, h: 36 },
  { id: '#', label: '#', sub: '🔒', x: 190, y: 512, w: 46, h: 36 },
  // Touches latérales (côté gauche) et dessus
  { id: 'CALL', label: 'CALL', x: 4, y: 214, w: 14, h: 30, side: true },
  { id: 'PTT', label: 'PTT', x: 2, y: 252, w: 16, h: 84, side: true },
  { id: 'MONI', label: 'MONI', x: 4, y: 344, w: 14, h: 30, side: true },
  { id: 'VOL', label: 'VOL', x: 178, y: 40, w: 44, h: 72, knob: true },
];

// ------------------------------------------------------------------ procédures
const vfoInit = () => ({
  mode: 'vfo', prevMode: 'vfo', active: 'a', entry: null, bars: 0,
  a: { f: '446.006', m: '25', ch: '' }, b: { f: '446.018', m: '75', ch: '' },
  icons: [], settings: { 0: '5', 1: '6.25K', 2: 'HIGH', 5: 'WIDE', 7: 'OFF', 8: 'ON', 11: 'OFF', 13: 'OFF', 14: 'ENG' },
});
const mrInit = () => ({
  ...vfoInit(), mode: 'mr', prevMode: 'mr',
  a: { f: '446.006', m: '25', ch: '1' }, b: { f: '446.018', m: '75', ch: '2' },
});
const model = { screen };
const S = (init) => scenario(model, init);

/** Réglage d'un menu à liste : MENU, numéro, MENU, ▲ jusqu'à la valeur, MENU, EXIT. */
function menuSetting(sc, num, target, { from, intro, after, effect, confirmText } = {}) {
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

/** Saisie d'une tonalité CTCSS au clavier (ex. 88.5 Hz → 8 8 5). */
function ctcss(sc, num, tone) {
  const m = MENUS[num];
  const digits = tone.replace('.', '').split('');
  sc.set((s) => { s.prevMode = 'vfo'; });
  sc.step(`Appuyez sur MENU puis tapez ${String(num).split('').join(' ')} : « ${m.name} » s'affiche.`).menuOpen(num);
  sc.step('Appuyez sur MENU pour modifier la valeur (flèche sur la ligne du bas).').menuEnter();
  let typed = '';
  sc.step(`Tapez ${digits.join(' ')} (${tone} Hz, sans la virgule). Avec ▲/▼ on peut aussi faire défiler les tonalités.`);
  digits.forEach((d, i) => {
    typed += d;
    const shown = i === digits.length - 1 ? tone : typed;
    sc.key(d, (s) => { s.settings[num] = shown; });
  });
  sc.step('Appuyez sur MENU pour confirmer.').menuConfirm();
  return sc;
}

function build(fn, init) {
  const sc = S(init());
  fn(sc);
  return sc.build();
}

export const ACTIONS = [
  // ---------------------------------------------------------------- Bases
  {
    id: 'allumer', groupe: 'Bases', titre: 'Allumer et régler le volume',
    steps: () => build((sc) => {
      sc.set((s) => { s.light = 'eteint'; s.a.f = ''; s.a.m = ''; s.b.f = ''; s.b.m = ''; s.active = null; });
      sc.step('Tournez le bouton VOLUME dans le sens horaire jusqu\'au « clic » : double bip, l\'écran et le rétroéclairage s\'allument.')
        .key('VOL', (s) => Object.assign(s, vfoInit()), 'tourner');
      sc.step('Maintenez MONI (petite touche sous le PTT) : le squelch s\'ouvre et vous entendez le souffle. Réglez le volume pendant ce temps.')
        .key('MONI', (s) => { s.bars = 0; s.light = 'orange'; }, 'long');
      sc.step('Relâchez MONI. Pour éteindre : tournez VOLUME à fond dans le sens inverse jusqu\'au « clic ».')
        .set((s) => { s.light = 'bleu'; });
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
    note: 'La ligne marquée ▶ est celle sur laquelle vous écoutez et émettez.',
    steps: () => build((sc) => {
      sc.step('La flèche ▶ indique la ligne active (A en haut).');
      sc.step('Appuyez sur A/B : la flèche passe sur la ligne B (en bas).').key('A/B', (s) => { s.active = 'b'; });
      sc.step('Appuyez de nouveau sur A/B pour revenir sur la ligne A.').key('A/B', (s) => { s.active = 'a'; });
    }, vfoInit),
  },
  {
    id: 'canal', groupe: 'Bases', titre: 'Changer de canal',
    note: 'En mode Canal (MR), avec des canaux enregistrés.',
    steps: () => build((sc) => {
      sc.step('En mode Canal, le numéro du canal est affiché en petit à droite.');
      sc.step('Appuyez sur ▲ : canal suivant.').key('▲', (s) => { s.a = { f: PMR446[1][0], m: PMR446[1][1], ch: '2' }; });
      sc.step('Appuyez sur ▼ : canal précédent.').key('▼', (s) => { s.a = { f: PMR446[0][0], m: PMR446[0][1], ch: '1' }; });
      sc.step('Accès direct : tapez le numéro du canal sur 3 chiffres, ex. 0 0 3 pour le canal 3.')
        .key('0', () => {}).key('0', () => {})
        .key('3', (s) => { s.a = { f: PMR446[2][0], m: PMR446[2][1], ch: '3' }; });
    }, mrInit),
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
      sc.step('Appui bref sur MONI : la lampe (sur le dessus) s\'allume. Nouvel appui bref : elle s\'éteint.')
        .key('MONI', () => {});
      sc.step('Appui bref sur CALL : radio FM (65-108 MHz). Nouvel appui bref : retour à la radio.')
        .key('CALL', () => {});
      sc.step('⚠ Appui LONG sur CALL = alarme (sirène). Appuyez de nouveau sur CALL pour l\'arrêter.');
    }, mrInit),
  },

  // ---------------------------------------------------------------- Fréquences et tonalités
  {
    id: 'frequence', groupe: 'Fréquences et canaux', titre: 'Saisir une fréquence (ex. PMR 1 : 446.00625)',
    note: 'Prérequis : pas (menu 1 STEP) réglé sur 6.25K. La radio arrondit au pas inférieur.',
    steps: () => build((sc) => {
      sc.set((s) => { s.a = { f: '136.025', m: '', ch: '' }; });
      sc.step('Vérifiez que vous êtes en mode Fréquence (pas de petit numéro de canal) et sur la ligne A (▶ en haut). Sinon : VFO/MR et A/B.');
      sc.step('Appuyez sur BAND pour passer en bande UHF (400-520 MHz) si la ligne affiche une fréquence VHF (136-174 MHz).')
        .key('BAND', (s) => { s.a = { f: '400.025', m: '', ch: '' }; });
      sc.step('Tapez 4 4 6 : la saisie commence.')
        .key('4', (s) => { s.entry = '4------'; })
        .key('4', (s) => { s.entry = '44-----'; })
        .key('6', (s) => { s.entry = '446.---'; });
      sc.step('Tapez 0 0 7 : on ne peut saisir que 3 décimales ; 446.007 est arrondi au pas de 6,25 kHz inférieur → 446.00625 (affiché « 446.006 » + « 25 »).')
        .key('0', (s) => { s.entry = '446.0--'; })
        .key('0', (s) => { s.entry = '446.00-'; })
        .key('7', (s) => { s.entry = null; s.a = { f: '446.006', m: '25', ch: '' }; });
    }, vfoInit),
  },
  {
    id: 'pas', groupe: 'Fréquences et canaux', titre: 'Régler le pas de fréquence (STEP 6.25K)',
    note: 'Indispensable pour les fréquences PMR446 (446.00625, 446.01875…).',
    steps: () => build((sc) => menuSetting(sc, 1, '6.25K', { from: '2.50K' }), vfoInit),
  },
  {
    id: 'ctcss', groupe: 'Fréquences et canaux', titre: 'Régler un CTCSS (ex. 88.5 Hz)',
    note: 'À faire en mode Fréquence (VFO) : en mode Canal, les menus de tonalité sont sans effet. Enregistrez ensuite le canal (MEM-CH).',
    steps: () => build((sc) => {
      ctcss(sc, 11, '88.5');
      sc.step('Le CTCSS de réception est réglé. Sans quitter le menu, tapez 1 puis 3 pour aller au menu 13 T-CTCS (émission).')
        .key('1', (s) => { s.menu = { num: 1, edit: false }; })
        .key('3', (s) => { s.menu = { num: 13, edit: false }; });
      sc.step('Appuyez sur MENU pour modifier la valeur.').menuEnter();
      sc.step('Tapez 8 8 5 (88.5 Hz).')
        .key('8', (s) => { s.settings[13] = '8'; })
        .key('8', (s) => { s.settings[13] = '88'; })
        .key('5', (s) => { s.settings[13] = '88.5'; });
      sc.step('Appuyez sur MENU pour confirmer.').menuConfirm((s) => { if (!s.icons.includes('CT')) s.icons.push('CT'); });
      sc.step('Appuyez sur EXIT : l\'icône « CT » s\'allume en haut de l\'écran.').exit();
    }, vfoInit),
  },
  {
    id: 'memch', groupe: 'Fréquences et canaux', titre: 'Enregistrer un canal (MEM-CH)',
    note: 'En mode Fréquence, sur la ligne A, avec la fréquence et les réglages (CTCSS, puissance, bande) déjà en place. Un canal occupé doit d\'abord être supprimé (DEL-CH).',
    steps: () => build((sc) => {
      sc.set((s) => { s.icons = ['CT', 'N', 'L']; s.settings[27] = 'CH-000'; });
      sc.step('La fréquence à enregistrer est affichée sur la ligne A (ici 446.00625, CTCSS, bande étroite, puissance basse).');
      sc.step('Appuyez sur MENU puis tapez 2 7 : « MEM-CH » (menu 27).').menuOpen(27);
      sc.step('Appuyez sur MENU pour choisir le numéro de canal.').menuEnter();
      sc.step('Tapez le numéro sur 3 chiffres, ex. 0 0 1 (ou ▲/▼).')
        .key('0', (s) => { s.settings[27] = 'CH-000'; })
        .key('0', (s) => { s.settings[27] = 'CH-000'; })
        .key('1', (s) => { s.settings[27] = 'CH-001'; });
      sc.step('Appuyez sur MENU pour enregistrer (annonce vocale de confirmation).').menuConfirm();
      sc.step('Appuyez sur EXIT pour quitter le menu.').exit();
      sc.step('Appuyez sur VFO/MR pour vérifier : le canal 1 s\'affiche en mode Canal.')
        .key('VFO/MR', (s) => { s.mode = 'mr'; s.a.ch = '1'; s.b.ch = '2'; });
    }, vfoInit),
  },
  {
    id: 'delch', groupe: 'Fréquences et canaux', titre: 'Supprimer un canal (DEL-CH)',
    note: 'Un canal enregistré ne se modifie pas : on le supprime puis on le réenregistre.',
    steps: () => build((sc) => {
      sc.set((s) => { s.settings[28] = 'CH-001'; });
      sc.step('Appuyez sur MENU puis tapez 2 8 : « DEL-CH » (menu 28).').menuOpen(28);
      sc.step('Appuyez sur MENU pour choisir le canal à supprimer.').menuEnter();
      sc.step('Tapez son numéro sur 3 chiffres, ex. 0 0 3.')
        .key('0', () => {}).key('0', () => {})
        .key('3', (s) => { s.settings[28] = 'CH-003'; });
      sc.step('Appuyez sur MENU pour supprimer, puis EXIT.').menuConfirm().exit();
    }, vfoInit),
  },
  {
    id: 'pmr446', groupe: 'Fréquences et canaux', titre: '★ Programmer un canal PMR446 complet',
    note: 'Enchaîne : pas 6.25K, bande étroite, puissance basse, fréquence, CTCSS, enregistrement. Vérifiez la réglementation (voir ci-dessous).',
    steps: () => build((sc) => {
      sc.set((s) => { s.a = { f: '136.025', m: '', ch: '' }; s.settings[1] = '2.50K'; });
      sc.step('1/6 — Placez-vous en mode Fréquence (VFO), ligne A (▶ en haut).');
      menuSetting(sc, 1, '6.25K', { from: '2.50K', after: 'Appuyez sur EXIT. Pas réglé sur 6.25K.' });
      menuSetting(sc, 5, 'NARR', {
        from: 'WIDE', intro: '2/6 — Bande étroite (PMR446 = 12,5 kHz) : MENU puis 5, « WN » s\'affiche.',
        effect: (s) => { s.icons.push('N'); }, after: 'Appuyez sur EXIT : l\'icône « N » s\'allume.',
      });
      menuSetting(sc, 2, 'LOW', {
        from: 'HIGH', intro: '3/6 — Puissance basse : MENU puis 2, « TXP » s\'affiche.',
        effect: (s) => { s.icons.push('L'); }, after: 'Appuyez sur EXIT : l\'icône « L » s\'allume.',
      });
      sc.step('4/6 — Appuyez sur BAND si la ligne A est en VHF, pour passer en UHF.')
        .key('BAND', (s) => { s.a = { f: '400.025', m: '', ch: '' }; });
      sc.step('Tapez 4 4 6 0 0 7 : la radio affiche 446.006 + « 25 » (= 446.00625, canal PMR 1).')
        .key('4', (s) => { s.entry = '4------'; }).key('4', (s) => { s.entry = '44-----'; })
        .key('6', (s) => { s.entry = '446.---'; }).key('0', (s) => { s.entry = '446.0--'; })
        .key('0', (s) => { s.entry = '446.00-'; })
        .key('7', (s) => { s.entry = null; s.a = { f: '446.006', m: '25', ch: '' }; });
      sc.step('5/6 — CTCSS (si votre équipe en utilise un, ex. 88.5 Hz). Sinon passez à l\'étape 6.');
      ctcss(sc, 11, '88.5');
      sc.step('Tapez 1 3 pour le menu T-CTCS (émission).')
        .key('1', (s) => { s.menu = { num: 1, edit: false }; })
        .key('3', (s) => { s.menu = { num: 13, edit: false }; });
      sc.step('MENU, tapez 8 8 5, puis MENU pour confirmer.').menuEnter()
        .key('8', (s) => { s.settings[13] = '8'; }).key('8', (s) => { s.settings[13] = '88'; })
        .key('5', (s) => { s.settings[13] = '88.5'; })
        .menuConfirm((s) => { s.icons.push('CT'); });
      sc.step('Appuyez sur EXIT : l\'icône « CT » s\'allume.').exit();
      sc.step('6/6 — Enregistrer : MENU puis 2 7 (« MEM-CH »).').set((s) => { s.settings[27] = 'CH-000'; }).menuOpen(27);
      sc.step('MENU, tapez 0 0 1 (canal 1), puis MENU pour enregistrer.').menuEnter()
        .key('0', () => {}).key('0', () => {})
        .key('1', (s) => { s.settings[27] = 'CH-001'; })
        .menuConfirm();
      sc.step('EXIT, puis VFO/MR : votre canal 1 est prêt en mode Canal.')
        .exit()
        .key('VFO/MR', (s) => { s.mode = 'mr'; s.a.ch = '1'; s.b.ch = ''; });
    }, vfoInit),
  },

  // ---------------------------------------------------------------- Réglages utiles
  {
    id: 'sql', groupe: 'Réglages', titre: 'Régler le squelch (SQL)',
    note: '0 = squelch ouvert (souffle permanent), 9 = le plus fermé. 5 est un bon compromis.',
    steps: () => build((sc) => menuSetting(sc, 0, '5', { from: '3' }), vfoInit),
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
  actions: ACTIONS,
  avertissement: "En Europe, émettre sur les fréquences PMR446 sans licence n'est autorisé qu'avec un poste PMR446 homologué "
    + '(0,5 W, antenne fixe). L\'UV-5R n\'est pas homologué PMR446 : renseignez-vous sur la réglementation avant d\'émettre.',
};
