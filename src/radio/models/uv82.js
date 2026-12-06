// Baofeng UV-82 : même logiciel que l'UV-5R (menus 0-41), mais boîtier différent.
// Source : manuel officiel traduit (Passion-Radio / F4HWD, 2018) : touches (§8.2), écran (§9), menus (§12.1),
// fonctionnement du menu (§12.2), mémorisation (§12.17), tonalité 1750 Hz (§10).
// Différences avec l'UV-5R : pas de touche VFO/MR (MENU maintenu à l'allumage), pas de touche A/B (EXIT/AB),
// pas de touche BAND (fréquence tapée directement), double PTT (A = ligne du haut en double veille, B = ligne choisie),
// touches latérales F (CALL : radio FM, alarme) et M (MONI : lampe, squelch), # = verrou, * = scan.
import { analyse } from '../freq.js';
import { lcdSvg } from '../lcd.js';
import {
  MENUS, PMR446, vfoInit, mrInit, menuSetting, ctcss, typeTone, withDefaults, build, ensureStep, typeFreq,
  memStore, P,
} from './uv5r.js';

// ------------------------------------------------------------------ dessin (viewBox 0 0 300 540, relevé sur la photo de face × 0,7)
const ROWS = [402, 430, 459, 487];
const COLS = [73, 124, 176];
const grid = (id, label, sub, col, row) => ({ id, label, sub, x: COLS[col], y: ROWS[row], w: 45, h: 24 });
const KEYS = [
  { id: 'MENU', label: 'MENU', x: 70, y: 373, w: 33, h: 23 },
  { id: '▲', label: '▲', x: 112, y: 373, w: 33, h: 23, tri: 'up' },
  { id: '▼', label: '▼', x: 153, y: 373, w: 33, h: 23, tri: 'down' },
  { id: 'EXIT', label: 'EXIT/AB', x: 193, y: 373, w: 35, h: 23 },
  grid('1', '1', 'STEP', 0, 0), grid('2', '2', 'TXP', 1, 0), grid('3', '3', 'SAVE', 2, 0),
  grid('4', '4', 'VOX', 0, 1), grid('5', '5', 'WN', 1, 1), grid('6', '6', 'ABR', 2, 1),
  grid('7', '7', 'TDR', 0, 2), grid('8', '8', 'BEEP', 1, 2), grid('9', '9', 'TOT', 2, 2),
  grid('*', '✱', 'SCAN', 0, 3), grid('0', '0', 'SQL', 1, 3), grid('#', '#', 'KEY', 2, 3),
  // Touches latérales (côté gauche, de haut en bas) et bouton volume
  { id: 'PTT-A', label: 'PTT-A', x: 34, y: 134, w: 13, h: 60, side: true },
  { id: 'PTT-B', label: 'PTT-B', x: 34, y: 200, w: 13, h: 48, side: true },
  { id: 'CALL', label: 'F', x: 36, y: 266, w: 11, h: 24, side: true },
  { id: 'MONI', label: 'M', x: 36, y: 298, w: 11, h: 30, side: true },
  { id: 'VOL', label: 'VOL', x: 190, y: 40, w: 44, h: 62, knob: true },
];
const LCD = { x: 80, y: 297, w: 128, h: 53 };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const keyIcon = (x, y) => `<g stroke="#7fb8ff" stroke-width="1.6" fill="none">
  <circle cx="${x}" cy="${y}" r="2.8"/><path d="M${x + 2.8} ${y} h7 m-2 0 v2.5 m-2.5 -2.5 v2"/></g>`;

function keySvg(k) {
  if (k.knob) {
    // Bouton volume cylindrique strié, sur une embase
    const ridges = Array.from({ length: 9 }, (_, i) =>
      `<rect x="${k.x + 3 + i * 4.6}" y="${k.y + 6}" width="2.2" height="34" rx="1" fill="#2e2e2e"/>`).join('');
    return `<g data-key="VOL"><rect x="${k.x + 5}" y="${k.y + 42}" width="${k.w - 10}" height="${k.h - 42}" rx="3" fill="#0f0f0f" stroke="#262626"/>
      <rect x="${k.x}" y="${k.y}" width="${k.w}" height="46" rx="10" fill="url(#uv82-knob)" stroke="#333"/>${ridges}
      <ellipse cx="${k.x + k.w / 2}" cy="${k.y + 4}" rx="${k.w / 2 - 3}" ry="4" fill="#262626"/></g>`;
  }
  if (k.side) {
    return `<g data-key="${esc(k.id)}"><rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="5" fill="#141414" stroke="#2e2e2e"/>
      <rect x="${k.x + 2}" y="${k.y + 3}" width="3" height="${k.h - 6}" rx="1.5" fill="#2a2a2a"/>
      <text transform="translate(${k.x - 4} ${k.y + k.h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(k.label)}</text></g>`;
  }
  // Touche caoutchouc bombée
  const body = `<rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="9" fill="url(#uv82-key)" stroke="#000" stroke-width="1.4"/>
    <rect x="${k.x + 3}" y="${k.y + 2}" width="${k.w - 6}" height="${k.h / 2 - 2}" rx="6" fill="#fff" opacity=".06"/>`;
  let text;
  if (k.tri) {
    const cx = k.x + k.w / 2;
    const cy = k.y + k.h / 2;
    text = `<path d="${k.tri === 'up' ? `M${cx - 7} ${cy + 4} L${cx} ${cy - 5} L${cx + 7} ${cy + 4} Z` : `M${cx - 7} ${cy - 4} L${cx} ${cy + 5} L${cx + 7} ${cy - 4} Z`}" fill="#f2f2f2"/>`;
  } else if (k.sub) {
    text = `<text x="${k.x + 13}" y="${k.y + k.h / 2 + 6}" text-anchor="middle" class="rk-digit" style="font-size:17px">${esc(k.label)}</text>
      ${k.sub === 'KEY' ? keyIcon(k.x + 26, k.y + k.h / 2) : `<text x="${k.x + 30}" y="${k.y + k.h / 2 + 3.5}" text-anchor="middle" class="rk-fn" style="font-style:italic;font-size:8px">${esc(k.sub)}</text>`}`;
  } else {
    text = `<text x="${k.x + k.w / 2}" y="${k.y + k.h / 2 + 3.5}" text-anchor="middle" class="rk-label" style="font-size:${k.label.length > 4 ? 8 : 9.5}px">${esc(k.label)}</text>`;
  }
  return `<g data-key="${esc(k.id)}">${body}${text}</g>`;
}

// Écran gris-vert (rétroéclairage éteint), comme sur la photo
const nested = (s) => lcdSvg({ ...s, light: s.light === 'eteint' ? 'eteint' : 'gris' })
  .replace('<svg ', `<svg x="${LCD.x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" `);

function figure(s) {
  // Haut-parleur : 6 grandes fentes horizontales entre nervures
  const fentes = Array.from({ length: 6 }, (_, i) => {
    const y = 166 + i * 20;
    return `<rect x="72" y="${y - 6}" width="160" height="5" rx="2.5" fill="#262626"/>
      <rect x="74" y="${y}" width="156" height="9" rx="4.5" fill="#050505" stroke="#1c1c1c"/>`;
  }).join('');
  return `<svg viewBox="0 0 300 540" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="Baofeng UV-82">
    <defs>
      <linearGradient id="uv82-body" x1="0" x2="1"><stop offset="0" stop-color="#0c0c0c"/><stop offset=".12" stop-color="#1d1d1d"/>
        <stop offset=".5" stop-color="#161616"/><stop offset=".88" stop-color="#1d1d1d"/><stop offset="1" stop-color="#0c0c0c"/></linearGradient>
      <linearGradient id="uv82-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f4f4"/><stop offset=".5" stop-color="#c9c9c9"/><stop offset="1" stop-color="#e6e6e6"/></linearGradient>
      <linearGradient id="uv82-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2a2a"/><stop offset="1" stop-color="#0d0d0d"/></linearGradient>
      <linearGradient id="uv82-knob" x1="0" x2="1"><stop offset="0" stop-color="#0e0e0e"/><stop offset=".45" stop-color="#2b2b2b"/><stop offset="1" stop-color="#0e0e0e"/></linearGradient>
      <linearGradient id="uv82-ant" x1="0" x2="1"><stop offset="0" stop-color="#0a0a0a"/><stop offset=".4" stop-color="#262626"/><stop offset="1" stop-color="#0a0a0a"/></linearGradient>
    </defs>
    <!-- Antenne souple (s'élargit vers la base) -->
    <path d="M86 0 h38 l4 88 h-46 z" fill="url(#uv82-ant)"/>
    <text transform="translate(108 40) rotate(-88)" class="rk-sub" style="fill:#555;font-size:7px">V-A0</text>
    <rect x="76" y="84" width="58" height="16" rx="5" fill="#0d0d0d" stroke="#222"/>
    <!-- Témoin lumineux du dessus -->
    <rect x="134" y="88" width="40" height="13" rx="6" fill="#1b1b1b" stroke="#333"/>
    <ellipse cx="154" cy="98" rx="13" ry="3" fill="#5f9be0" opacity=".8"/>
    <!-- Flancs caoutchoutés et bosses latérales droites -->
    <rect x="256" y="136" width="10" height="44" rx="4" fill="#101010" stroke="#262626"/>
    <rect x="256" y="266" width="10" height="46" rx="4" fill="#101010" stroke="#262626"/>
    <!-- Corps : large en haut, plus étroit au niveau du clavier -->
    <path d="M62 100 Q150 92 238 100 Q262 104 262 130 L262 346 Q262 362 252 368 L248 372 L248 506 Q248 534 220 534 L80 534 Q52 534 52 506 L52 372 L48 368 Q40 362 40 346 L40 130 Q40 104 62 100 Z"
      fill="url(#uv82-body)" stroke="#2c2c2c" stroke-width="2"/>
    <!-- Capot supérieur moulé -->
    <path d="M58 112 Q150 104 242 112 L246 158 Q150 150 54 158 Z" fill="#191919" stroke="#262626"/>
    <!-- Plaque BAOFENG chromée -->
    <rect x="106" y="125" width="96" height="25" rx="5" fill="#0c0c0c"/>
    <rect x="109" y="127.5" width="90" height="20" rx="3.5" fill="url(#uv82-plate)" stroke="#9a9a9a" stroke-width=".8"/>
    <text x="154" y="142.5" text-anchor="middle" style="font: italic 900 13px Arial, sans-serif; letter-spacing: 1.5px; fill: #141414">BAOFENG</text>
    <!-- Haut-parleur -->
    ${fentes}
    <!-- Encadrement de l'écran -->
    <path d="M70 280 L234 280 L230 360 L74 360 Z" fill="#0e0e0e" stroke="#2a2a2a" stroke-width="1.5"/>
    <text x="144" y="292" text-anchor="middle" style="font: italic 700 7.5px Arial, sans-serif; fill: #e8e8e8">Dual Band FM Transceiver</text>
    <rect x="${LCD.x - 2}" y="${LCD.y - 2}" width="${LCD.w + 4}" height="${LCD.h + 4}" rx="3" fill="#2c2f2a"/>
    <g id="lcd-slot">${nested(s)}</g>
    <!-- Clavier -->
    <rect x="62" y="366" width="176" height="152" rx="12" fill="#0d0d0d" stroke="#1f1f1f"/>
    ${KEYS.map(keySvg).join('')}
    <g id="rk-hl"></g>
  </svg>`;
}

// ------------------------------------------------------------------ procédures propres à l'UV-82
/** Pas de touche VFO/MR : éteindre, maintenir MENU, rallumer. */
function basculeMode(sc, vers, intro = '') {
  sc.step(`${intro}Éteignez la radio (VOLUME à fond dans le sens antihoraire, « clic »).`)
    .key('VOL', () => {}, 'tourner');
  sc.step(`Maintenez MENU enfoncé et rallumez la radio : elle passe en mode ${vers === 'mr' ? 'Canal (numéro en petit à droite)' : 'Fréquence'}.`)
    .key('MENU', () => {}, 'long')
    .key('VOL', (s) => {
      s.mode = vers; s.prevMode = vers;
      if (vers === 'mr') { s.a.ch = s.a.ch || '1'; s.b.ch = s.b.ch || '2'; } else { s.a.ch = ''; s.b.ch = ''; }
    }, 'tourner');
}

/** Fréquence : pas de touche BAND, on tape directement 6 chiffres sur la ligne A. */
const tape = (sc, f, prefix = '') => typeFreq(sc, f, prefix, { bandKey: false });

/** Tonalités réception (11 R-CTCS) puis émission (13 T-CTCS) sans quitter le menu. */
function deuxTons(sc, rx, tx) {
  if (rx !== 'OFF') ctcss(sc, 11, rx);
  if (tx !== 'OFF') {
    if (rx !== 'OFF') {
      sc.step('Sans quitter le menu, tapez 1 puis 3 pour le menu 13 T-CTCS (émission).')
        .key('1', (s) => { s.menu = { num: 1, edit: false }; })
        .key('3', (s) => { s.menu = { num: 13, edit: false }; });
      typeTone(sc, 13, tx);
    } else ctcss(sc, 13, tx);
  }
  if (rx === 'OFF' && tx === 'OFF') return false;
  sc.set((s) => { s.icons.push('CT'); });
  sc.step('Appuyez sur EXIT : l\'icône « CT » s\'allume.').exit();
  return true;
}

export const ACTIONS = [
  // ---------------------------------------------------------------- Bases
  {
    id: 'allumer', groupe: 'Bases', titre: 'Allumer et régler le volume',
    steps: () => build((sc) => {
      sc.set((s) => { s.light = 'eteint'; s.a.f = ''; s.a.m = ''; s.b.f = ''; s.b.m = ''; s.active = null; });
      sc.step('Tournez le bouton VOLUME (en haut à droite) dans le sens horaire jusqu\'au « clic » : la radio s\'allume.')
        .key('VOL', (s) => Object.assign(s, vfoInit()), 'tourner');
      sc.step('Maintenez M (MONI, touche latérale du bas) : le squelch s\'ouvre, on entend le souffle. Réglez le volume pendant ce temps.')
        .key('MONI', () => {}, 'long');
    }, vfoInit),
  },
  {
    id: 'vfomr', groupe: 'Bases', titre: 'Passer en mode Fréquence ↔ Canal',
    note: 'Pas de touche VFO/MR sur l\'UV-82 : le changement se fait à l\'allumage, MENU maintenu.',
    steps: () => build((sc) => {
      basculeMode(sc, 'mr', 'Mode Fréquence → Canal. ');
      basculeMode(sc, 'vfo', 'Retour au mode Fréquence : même manœuvre. ');
    }, vfoInit),
  },
  {
    id: 'ab', groupe: 'Bases', titre: 'Ligne A / B et double PTT',
    note: 'PTT-A émet sur la ligne du haut quand la double veille (TDR) est active ; PTT-B émet sur la ligne choisie.',
    steps: () => build((sc) => {
      sc.step('Le petit triangle ▲ à gauche indique la ligne active (A en haut).');
      sc.step('Appuyez sur EXIT/AB : le triangle passe sur la ligne B (en bas).').key('EXIT', (s) => { s.active = 'b'; });
      sc.step('Appuyez de nouveau sur EXIT/AB pour revenir sur la ligne A.').key('EXIT', (s) => { s.active = 'a'; });
      sc.step('Pour parler : PTT-B (grand bouton du bas) émet sur la ligne active. PTT-A (au-dessus) émet sur la ligne A, seulement si la double veille TDR est activée.')
        .key('PTT-B', () => {}, 'long');
    }, vfoInit),
  },
  {
    id: 'canal', groupe: 'Bases', titre: 'Aller à un canal enregistré',
    note: 'En mode Canal. Seuls les canaux enregistrés sont accessibles.',
    params: [P.ch(3, 'Canal à afficher (0-127)'), P.freq('446.03125')],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      const n = String(p.ch).padStart(3, '0');
      sc.step('En mode Canal, ▲ / ▼ = canal suivant / précédent (maintenir pour défiler vite).');
      sc.step(`Accès direct : tapez le numéro sur 3 chiffres : ${n.split('').join(' ')}.`);
      n.split('').forEach((d, i) => sc.key(d, (s) => {
        if (i === 2) s.a = { f: f.main, m: f.small, ch: String(Number(p.ch)) };
      }));
    }, mrInit, withDefaults([P.ch(3), P.freq('446.03125')], v)),
  },
  {
    id: 'verrou', groupe: 'Bases', titre: 'Verrouiller / déverrouiller le clavier',
    note: 'Menu 24 AUTOLK = verrouillage automatique.',
    steps: () => build((sc) => {
      sc.step('Maintenez # environ 2 secondes : l\'icône de verrou apparaît.').key('#', (s) => { s.icons.push('LOCK'); }, 'long');
      sc.step('Pour déverrouiller : maintenez de nouveau #.').key('#', (s) => { s.icons = s.icons.filter((i) => i !== 'LOCK'); }, 'long');
    }, mrInit),
  },
  {
    id: 'scan', groupe: 'Bases', titre: 'Lancer / arrêter le scan',
    note: 'Reprise du scan selon le menu 18 SC-REV (TO, CO ou SE).',
    steps: () => build((sc) => {
      sc.step('Maintenez ✱ SCAN environ 2 secondes : le scan démarre.')
        .key('*', (s) => { s.a = { f: PMR446[1][0], m: PMR446[1][1], ch: '2' }; }, 'long');
      sc.step('Le scan s\'arrête sur un canal actif.').set((s) => { s.a = { f: PMR446[3][0], m: PMR446[3][1], ch: '4' }; s.bars = 4; });
      sc.step('Appuyez sur EXIT/AB pour arrêter le scan.').key('EXIT', (s) => { s.bars = 0; });
    }, mrInit),
  },
  {
    id: 'torche', groupe: 'Bases', titre: 'Lampe torche, radio FM et alarme',
    steps: () => build((sc) => {
      sc.step('Appui bref sur M (MONI) : la lampe s\'allume ; nouvel appui : elle s\'éteint.').key('MONI', () => {});
      sc.step('Appui bref sur F (CALL) : radio FM. EXIT/AB passe de la bande 65-75 MHz à 76-108 MHz. F à nouveau : retour à la radio.')
        .key('CALL', () => {}).key('CALL', () => {});
      sc.step('⚠ Appui LONG sur F = alarme (sirène). Nouvel appui long pour l\'arrêter.');
    }, mrInit),
  },

  // ---------------------------------------------------------------- Fréquences et canaux
  {
    id: 'frequence', groupe: 'Fréquences et canaux', titre: 'Saisir une fréquence',
    note: 'En mode Fréquence, ligne A. Pas de touche BAND : la fréquence se tape directement, VHF ou UHF. Le pas est réglé si nécessaire.',
    params: [P.freq()],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      sc.step('Vérifiez le mode Fréquence (pas de petit numéro de canal) et la ligne A (▲ en haut). Sinon : EXIT/AB.');
      ensureStep(sc, f);
      tape(sc, f);
    }, vfoInit, withDefaults([P.freq()], v)),
  },
  {
    id: 'pas', groupe: 'Fréquences et canaux', titre: 'Régler le pas de fréquence (STEP)',
    note: '6.25K pour le PMR446.',
    params: [{ id: 'step', type: 'select', label: 'Pas', default: '6.25K', options: MENUS[1].values }],
    steps: (v) => build((sc, p) => menuSetting(sc, 1, p.step, { from: p.step === '2.50K' ? '6.25K' : '2.50K' }),
      vfoInit, withDefaults([{ id: 'step', default: '6.25K' }], v)),
  },
  {
    id: 'ctcss', groupe: 'Fréquences et canaux', titre: 'Régler un CTCSS (réception et émission)',
    note: 'En mode Fréquence : en mode Canal, les menus de tonalité sont sans effet (manuel §12.2). Enregistrez ensuite le canal.',
    params: [P.tone('88.5', 'CTCSS réception (R-CTCS)'), { ...P.tone('88.5', 'CTCSS émission (T-CTCS)'), id: 'toneTx' }],
    steps: (v) => build((sc, p) => {
      if (!deuxTons(sc, p.tone, p.toneTx)) sc.step('Aucune tonalité choisie : rien à régler (OFF par défaut).');
    }, vfoInit, withDefaults([P.tone('88.5'), { id: 'toneTx', default: '88.5' }], v)),
  },
  {
    id: 'memch', groupe: 'Fréquences et canaux', titre: '★ Enregistrer un canal',
    note: 'Manuel §12.17 : un canal déjà occupé (« CH » devant le numéro dans le menu 28) doit d\'abord être supprimé.',
    params: [P.freq(), P.ch(1), P.tone('OFF')],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      sc.step('Mode Fréquence, ligne A (▲ en haut). Sinon : MENU maintenu à l\'allumage, puis EXIT/AB.');
      ensureStep(sc, f);
      tape(sc, f);
      deuxTons(sc, p.tone, p.tone);
      memStore(sc, p.ch);
      basculeMode(sc, 'mr', `Vérification : le canal ${Number(p.ch)} est disponible en mode Canal. `);
      sc.set((s) => { s.a.ch = String(Number(p.ch)); s.b.ch = ''; });
    }, vfoInit, withDefaults([P.freq(), P.ch(1), P.tone('OFF')], v)),
  },
  {
    id: 'pmr446', groupe: 'Fréquences et canaux', titre: 'Programmer un canal PMR446 complet',
    note: 'Enchaîne : pas 6.25K, bande étroite, puissance basse, fréquence, CTCSS, enregistrement.',
    params: [
      { id: 'pmr', type: 'select', label: 'Canal PMR446', default: '1', options: PMR446.map((_, i) => String(i + 1)) },
      P.ch(1, 'Enregistrer dans le canal mémoire'), P.tone('OFF'),
    ],
    steps: (v) => build((sc, p) => {
      const [main, small] = PMR446[Number(p.pmr) - 1];
      const f = analyse(`${main}${small}`);
      sc.set((s) => { s.settings[1] = '2.50K'; });
      sc.step('1/5 — Mode Fréquence, ligne A (▲ en haut).');
      ensureStep(sc, f);
      menuSetting(sc, 5, 'NARR', {
        from: 'WIDE', intro: '2/5 — Bande étroite : MENU puis 5, « WN » s\'affiche.',
        effect: (s) => { s.icons.push('N'); }, after: 'Appuyez sur EXIT : l\'icône « N » s\'allume.',
      });
      menuSetting(sc, 2, 'LOW', {
        from: 'HIGH', intro: '3/5 — Puissance basse : MENU puis 2, « TXP ».',
        effect: (s) => { s.icons.push('L'); }, after: 'Appuyez sur EXIT : l\'icône « L » s\'allume.',
      });
      tape(sc, f, `4/5 — PMR ${p.pmr} (${f.label}) : `);
      deuxTons(sc, p.tone, p.tone);
      memStore(sc, p.ch, { intro: '5/5 — Enregistrer : MENU puis 2 7 (« MEM-CH »).' });
    }, vfoInit, withDefaults([{ id: 'pmr', default: '1' }, P.ch(1), P.tone('OFF')], v)),
  },
  {
    id: 'relais', groupe: 'Fréquences et canaux', titre: 'Relais : décalage (SFT-D / OFFSET)',
    note: 'Exemple du manuel : sortie 145.600, entrée 145.000 → OFFSET 0.600, sens « - ». Tonalité 1750 Hz : PTT + F maintenus.',
    params: [P.freq('145.600')],
    steps: (v) => build((sc, p) => {
      const f = analyse(p.freq);
      tape(sc, f, 'Fréquence de sortie du relais (réception) : ');
      menuSetting(sc, 25, '-', {
        from: 'OFF', intro: 'Sens du décalage : MENU puis 2 5, « SFT-D ».',
        effect: (s) => { s.icons.push('-'); }, after: 'Appuyez sur EXIT : l\'icône « - » s\'allume.',
      });
      sc.set((s) => { s.settings[26] = '00.000'; });
      sc.step('Valeur : MENU puis 2 6, « OFFSET ».').menuOpen(26);
      sc.step('Appuyez sur MENU, puis tapez 0 0 6 0 0 (0.600 MHz).').menuEnter();
      ['0', '0', '6', '0', '0'].forEach((d, i) => sc.key(d, (s) => { s.settings[26] = ['0', '00', '00.6', '00.60', '00.600'][i]; }));
      sc.step('Appuyez sur MENU pour confirmer, puis EXIT. En émission, la radio passe sur 145.000.').menuConfirm().exit();
    }, vfoInit, withDefaults([P.freq('145.600')], v)),
  },
  {
    id: 'delch', groupe: 'Fréquences et canaux', titre: 'Supprimer un canal (DEL-CH)',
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

  // ---------------------------------------------------------------- Réglages
  {
    id: 'sql', groupe: 'Réglages', titre: 'Régler le squelch (SQL)',
    note: '0 = ouvert (souffle permanent), 9 = le plus fermé.',
    params: [{ id: 'level', type: 'select', label: 'Niveau', default: '5', options: MENUS[0].values }],
    steps: (v) => build((sc, p) => menuSetting(sc, 0, p.level, { from: p.level === '3' ? '5' : '3' }),
      vfoInit, withDefaults([{ id: 'level', default: '5' }], v)),
  },
  {
    id: 'txp', groupe: 'Réglages', titre: 'Puissance d\'émission (TXP 5 W / 1 W)',
    note: 'Seul réglage modifiable en mode Canal (manuel §12.2).',
    steps: () => build((sc) => menuSetting(sc, 2, 'LOW', {
      from: 'HIGH', effect: (s) => { s.icons.push('L'); }, after: 'Appuyez sur EXIT : l\'icône « L » s\'allume.',
    }), vfoInit),
  },
  {
    id: 'wn', groupe: 'Réglages', titre: 'Bande étroite / large (WN)',
    steps: () => build((sc) => menuSetting(sc, 5, 'NARR', {
      from: 'WIDE', effect: (s) => { s.icons.push('N'); }, after: 'Appuyez sur EXIT : l\'icône « N » s\'allume.',
    }), vfoInit),
  },
  {
    id: 'tdr', groupe: 'Réglages', titre: 'Double veille A + B (TDR) et PTT-A',
    note: 'Indispensable pour utiliser PTT-A. Menu 34 TX-AB : ligne d\'émission imposée en double veille.',
    steps: () => build((sc) => menuSetting(sc, 7, 'ON', {
      from: 'OFF', effect: (s) => { s.icons.push('S'); }, after: 'Appuyez sur EXIT : l\'icône « S » s\'allume. PTT-A émet sur la ligne A, PTT-B sur la ligne B.',
    }), mrInit),
  },
  {
    id: 'discret', groupe: 'Réglages', titre: 'Mode discret : bips et voix',
    steps: () => build((sc) => {
      menuSetting(sc, 8, 'OFF', { from: 'ON', after: 'Appuyez sur EXIT. Les touches ne bipent plus.' });
      menuSetting(sc, 14, 'OFF', { from: 'ENG', after: 'Appuyez sur EXIT. Annonces vocales coupées.' });
    }, mrInit),
  },
  {
    id: 'reset', groupe: 'Réglages', titre: 'Réinitialiser (RESET)',
    note: 'VFO = réglages seulement ; ALL = efface aussi les canaux.',
    steps: () => build((sc) => menuSetting(sc, 41, 'VFO', {
      from: 'VFO', after: 'La radio redémarre avec les réglages d\'usine.',
      intro: 'Appuyez sur MENU puis tapez 4 1 : « RESET » (menu 41 sur l\'UV-82).',
    }), vfoInit),
  },
];

export const UV82 = {
  id: 'uv82',
  marque: 'Baofeng',
  nom: 'UV-82',
  description: 'Bibande VHF/UHF à double PTT (A / B), même logiciel que l\'UV-5R, 5 W / 1 W.',
  keys: KEYS,
  menus: MENUS,
  figure,
  nested,
  ratio: '300 / 540',
  actions: ACTIONS,
  avertissement: 'D\'après le manuel officiel traduit. Supposé : saisie directe d\'une fréquence VHF ou UHF sans changer de bande '
    + '(sinon menu 33 BAND). L\'UV-82 n\'est pas homologué PMR446 : renseignez-vous sur la réglementation avant d\'émettre.',
};
