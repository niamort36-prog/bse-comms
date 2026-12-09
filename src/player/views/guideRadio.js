// Docu → GUIDE RADIO : fréquences UHF (PMR446, LPD433, sous-tons), réglages expliqués avec schémas,
// réglages recommandés pour l'airsoft, porter la radio, antenne, ligne de vue, procédure radio.
// Sources : tableaux PMR446 (Wikipedia, ETSI), définitions des menus UV-5R (miklor, manuels),
// guides airsoft (Redwolf, forums airsoft-forums.uk / airsoftcanada), notes techniques (VK4MSL, Urgent Comms).
import { $, $$, esc } from '../../lib/dom.js';
import { RADIOS } from '../../radio/models/index.js';
import { EQUIPEMENT, DUREES, items, bilanBatterie, heures } from '../../radio/checklist.js';

const mhz = (v, d) => v.toFixed(d).replace('.', ',');
const PMR = Array.from({ length: 16 }, (_, i) => 446.00625 + i * 0.0125);
const LPD = Array.from({ length: 69 }, (_, i) => 433.075 + i * 0.025);
const CTCSS = [67.0, 71.9, 74.4, 77.0, 79.7, 82.5, 85.4, 88.5, 91.5, 94.8, 97.4, 100.0, 103.5, 107.2, 110.9, 114.8, 118.8,
  123.0, 127.3, 131.8, 136.5, 141.3, 146.2, 151.4, 156.7, 162.2, 167.9, 173.8, 179.9, 186.2, 192.8, 203.5, 210.7, 218.1,
  225.7, 233.6, 241.8, 250.3];

// ------------------------------------------------------------------ schémas (SVG, animés en CSS)
// Style Bravo Sierra : fond sombre texturé (courbes de niveau / grille), coins de visée or, kaki, silhouettes détaillées.

/** Dégradés et motifs partagés, insérés une seule fois dans la vue (pas en display:none, sinon invisibles). */
const DEFS = `<svg class="gr-defs" aria-hidden="true" width="0" height="0"><defs>
  <linearGradient id="gr-g-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1f18"/><stop offset="1" stop-color="#0d0e0b"/></linearGradient>
  <radialGradient id="gr-g-glow"><stop offset="0" stop-color="#e3b23c" stop-opacity=".55"/><stop offset="1" stop-color="#e3b23c" stop-opacity="0"/></radialGradient>
  <radialGradient id="gr-g-glow-ok"><stop offset="0" stop-color="#5fd37a" stop-opacity=".45"/><stop offset="1" stop-color="#5fd37a" stop-opacity="0"/></radialGradient>
  <radialGradient id="gr-g-glow-ko"><stop offset="0" stop-color="#ff5a46" stop-opacity=".5"/><stop offset="1" stop-color="#ff5a46" stop-opacity="0"/></radialGradient>
  <linearGradient id="gr-g-shadow" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ff5a46" stop-opacity=".35"/><stop offset="1" stop-color="#ff5a46" stop-opacity="0"/></linearGradient>
  <linearGradient id="gr-g-vest" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#66744a"/><stop offset="1" stop-color="#3a4429"/></linearGradient>
  <linearGradient id="gr-g-radio" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a3a36"/><stop offset=".5" stop-color="#22221f"/><stop offset="1" stop-color="#121210"/></linearGradient>
  <linearGradient id="gr-g-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0f0b"/><stop offset=".75" stop-color="#22261a"/><stop offset="1" stop-color="#4a3f1c"/></linearGradient>
  <linearGradient id="gr-g-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b5732"/><stop offset="1" stop-color="#1d2314"/></linearGradient>
  <linearGradient id="gr-g-screen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#121a10"/><stop offset="1" stop-color="#070a06"/></linearGradient>
  <radialGradient id="gr-g-lobe"><stop offset="0" stop-color="#e3b23c" stop-opacity=".55"/><stop offset=".7" stop-color="#e3b23c" stop-opacity=".18"/><stop offset="1" stop-color="#e3b23c" stop-opacity=".05"/></radialGradient>
  <linearGradient id="gr-g-fresnel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fd37a" stop-opacity=".05"/><stop offset=".5" stop-color="#5fd37a" stop-opacity=".28"/><stop offset="1" stop-color="#5fd37a" stop-opacity=".05"/></linearGradient>
  <pattern id="gr-p-topo" width="120" height="80" patternUnits="userSpaceOnUse">
    <path d="M0 18 C30 6 50 30 80 20 S110 8 120 16 M0 44 C25 34 55 58 85 46 S112 36 120 42 M0 70 C35 60 60 80 90 70 S115 62 120 68"
      fill="none" stroke="#e3b23c" stroke-opacity=".07" stroke-width="1"/></pattern>
  <pattern id="gr-p-grid" width="16" height="16" patternUnits="userSpaceOnUse">
    <path d="M16 0 H0 V16" fill="none" stroke="#8fbf5a" stroke-opacity=".09" stroke-width="1"/></pattern>
  <pattern id="gr-p-scan" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#000" opacity=".25"/></pattern>
</defs></svg>`;

/** Cadre commun : fond sombre, texture, coins de visée or. type = 'topo' | 'ecran' | 'nuit'. */
function cadre(w, h, type = 'topo') {
  const c = 12;
  const coins = `M2 ${c + 2} V2 H${c + 2} M${w - c - 2} 2 H${w - 2} V${c + 2} M${w - 2} ${h - c - 2} V${h - 2} H${w - c - 2} M${c + 2} ${h - 2} H2 V${h - c - 2}`;
  const fond = type === 'ecran'
    ? `<rect width="${w}" height="${h}" rx="8" fill="url(#gr-g-screen)"/><rect width="${w}" height="${h}" fill="url(#gr-p-grid)"/>`
    : type === 'nuit' ? `<rect width="${w}" height="${h}" rx="8" fill="url(#gr-g-sky)"/>`
      : `<rect width="${w}" height="${h}" rx="8" fill="url(#gr-g-bg)"/><rect width="${w}" height="${h}" fill="url(#gr-p-topo)"/>`;
  return `${fond}<path d="${coins}" class="gr-coins"/>`;
}
const fin = (type) => (type === 'ecran' ? '<rect width="100%" height="100%" fill="url(#gr-p-scan)" pointer-events="none"/>' : '');
const svg = (w, h, type, contenu) => `<svg viewBox="0 0 ${w} ${h}" class="gr-svg">${cadre(w, h, type)}${contenu}${fin(type)}</svg>`;

/** Radio portative, base au point (x, y), hauteur ≈ 52 × s (antenne comprise). */
const radio = (x, y, s = 1, cls = '') => `<g class="gr-radio-ico ${cls}" transform="translate(${x} ${y}) scale(${s})">
  <line x1="4" y1="-28" x2="4" y2="-52" class="gr-ico-ant"/><circle cx="4" cy="-52" r="1.8" class="gr-ico-tip"/>
  <rect x="-6" y="-33" width="5" height="5" rx="1" class="gr-ico-knob"/>
  <rect x="-9" y="-29" width="18" height="29" rx="3" fill="url(#gr-g-radio)" class="gr-ico-body"/>
  <rect x="-6" y="-25" width="12" height="7" rx="1" class="gr-ico-lcd"/>
  <path d="M-5 -14 h3 m2 0 h3 m2 0 h1 M-5 -10 h3 m2 0 h3 m2 0 h1 M-5 -6 h3 m2 0 h3 m2 0 h1" class="gr-ico-keys"/></g>`;

/** Haut-parleur (ouvert = ondes vertes, muet = barré rouge). */
const hp = (x, y, ouvert) => `<g transform="translate(${x} ${y})" class="${ouvert ? 'gr-hp-ok' : 'gr-hp-ko'}">
  <path d="M-6 -3 h4 l5 -5 v16 l-5 -5 h-4 z" class="gr-hp"/>
  ${ouvert ? '<path d="M6 -4 q3 4 0 8 M9 -7 q6 7 0 14" class="gr-hp-w"/>' : '<path d="M6 -4 l7 8 M13 -4 l-7 8" class="gr-hp-w"/>'}</g>`;

/** Joueur de profil (pieds en x, y ; ≈ 34 de haut), antenne de la radio jusqu'à y − 32. */
const man = (x, y) => `<g class="gr-man">
  <path d="M${x - 4} ${y} l1.5 -10 h2.5 l0.5 10 z M${x + 1} ${y} l0.5 -10 h2.5 l1.5 10 z" class="gr-man-leg"/>
  <rect x="${x - 5}" y="${y - 21}" width="10" height="12" rx="2" class="gr-man-vest"/>
  <path d="M${x + 3} ${y - 18} l6 5 l5 -1" class="gr-man-arm"/>
  <circle cx="${x}" cy="${y - 25}" r="4" class="gr-man-head"/>
  <path d="M${x - 5} ${y - 25} q0 -6 5 -6 q5 0 5 6 z" class="gr-man-helm"/>
  <line x1="${x - 3}" y1="${y - 20}" x2="${x - 3}" y2="${y - 32}" class="gr-man-ant"/></g>`;

const SVG_PUISSANCE = svg(320, 120, 'topo', `
  <circle cx="160" cy="60" r="56" fill="url(#gr-g-glow)" opacity=".5"/>
  <circle cx="160" cy="60" r="50" class="gr-zone gr-zone-h"/><circle cx="160" cy="60" r="24" class="gr-zone gr-zone-l"/>
  ${radio(160, 74, 0.55)}
  <text x="160" y="32" class="gr-s gr-tag">LOW</text><text x="118" y="22" class="gr-s gr-tag" text-anchor="end">HIGH</text>
  <text x="265" y="50" class="gr-s">×2 en W</text><text x="265" y="66" class="gr-s">≈ +20 à 40 %</text><text x="265" y="82" class="gr-s">de portée</text>
  <g transform="translate(40 52)" class="gr-batt"><rect x="0" y="0" width="34" height="16" rx="3"/><rect x="34" y="5" width="3" height="6"/>
    <rect x="3" y="3" width="8" height="10" class="gr-batt-lvl"/></g>`);

const SVG_SQUELCH = svg(320, 130, 'ecran', `
  <line x1="10" y1="110" x2="310" y2="110" class="gr-axis"/>
  <rect x="150" y="34" width="70" height="76" class="gr-signal"/>
  <path d="M10 92 l10 -6 l10 8 l10 -10 l10 7 l10 -5 l10 9 l10 -8 l10 6 l10 -7 l10 5 l10 -6 l10 8 l10 -9 l10 7 l10 -5 l10 6
    l10 -8 l10 9 l10 -7 l10 4 l10 -6 l10 7 l10 -5 l10 8 l10 -7 l10 6 l10 -6 l10 5 l10 -4" class="gr-noise"/>
  <line x1="10" y1="72" x2="310" y2="72" class="gr-thr gr-anim-thr"/>
  <text x="300" y="66" class="gr-s gr-ko" text-anchor="end">seuil SQL</text>
  <text x="185" y="28" class="gr-s gr-ok">message</text>${hp(30, 52, false)}${hp(176, 52, true)}
  <text x="60" y="124" class="gr-s">souffle (coupé)</text>
  <text x="185" y="124" class="gr-s">haut-parleur ouvert</text>`);

const SVG_CTCSS = svg(320, 120, 'topo', `
  <circle cx="40" cy="38" r="30" fill="url(#gr-g-glow)"/>${radio(40, 62, 0.95)}
  <text x="50" y="80" class="gr-s gr-tag">émet 88,5 Hz</text>
  <path d="M70 34 q12 -14 24 0 t24 0 t24 0 t24 0 t24 0" class="gr-wave gr-anim-wave"/>
  <path d="M192 36 L236 24 M192 36 L236 82" class="gr-axis"/>
  <circle cx="262" cy="22" r="22" fill="url(#gr-g-glow-ok)"/>${radio(262, 40, 0.7)}${hp(290, 24, true)}
  <text x="262" y="54" class="gr-s gr-ok">88,5 → ouvre ✓</text>
  ${radio(262, 96, 0.7, 'gr-off')}${hp(290, 80, false)}
  <text x="262" y="110" class="gr-s gr-ko">100,0 → muet ✗</text>`);

const SVG_BANDE = svg(320, 120, 'ecran', `
  <line x1="10" y1="100" x2="310" y2="100" class="gr-axis"/>
  <path d="M130 100 v4 M140 100 v4 M190 100 v4 M240 100 v4" class="gr-axis"/>
  <path d="M40 100 Q80 20 120 100" class="gr-bell gr-bell-w"/>
  <path d="M110 100 Q140 30 170 100" class="gr-bell"/><path d="M160 100 Q190 30 220 100" class="gr-bell"/>
  <path d="M210 100 Q240 30 270 100" class="gr-bell"/>
  <text x="80" y="16" class="gr-s gr-ko">Large (25 kHz)</text><text x="80" y="30" class="gr-s gr-ko">déborde chez le voisin</text>
  <text x="215" y="22" class="gr-s gr-ok">Étroite (12,5 kHz)</text><text x="190" y="114" class="gr-s">canaux PMR446 voisins</text>`);

const SVG_TDR = svg(320, 94, 'ecran', `
  <rect x="30" y="20" width="110" height="40" rx="6" class="gr-box gr-anim-a"/><text x="85" y="45" class="gr-t2">Canal A</text>
  <rect x="180" y="20" width="110" height="40" rx="6" class="gr-box gr-anim-b"/><text x="235" y="45" class="gr-t2">Canal B</text>
  <path d="M150 34 l-6 6 l6 6" class="gr-arrow gr-anim-a"/><path d="M170 34 l6 6 l-6 6" class="gr-arrow gr-anim-b"/>
  <text x="160" y="75" class="gr-s">la radio écoute A, puis B, puis A…</text><text x="160" y="87" class="gr-s">on émet sur la bande principale</text>`);

const SVG_LOBE = svg(320, 150, 'topo', `
  <ellipse cx="105" cy="72" rx="58" ry="32" fill="url(#gr-g-lobe)" class="gr-lobe"/>
  <ellipse cx="215" cy="72" rx="58" ry="32" fill="url(#gr-g-lobe)" class="gr-lobe"/>
  <ellipse cx="105" cy="72" rx="34" ry="18" class="gr-lobe-in gr-anim-pulse"/><ellipse cx="215" cy="72" rx="34" ry="18" class="gr-lobe-in gr-anim-pulse"/>
  <path d="M160 26 L146 4 M160 26 L174 4" class="gr-cone"/>
  <line x1="160" y1="24" x2="160" y2="112" class="gr-ant"/><circle cx="160" cy="24" r="3" class="gr-ico-tip"/>
  <rect x="151" y="110" width="18" height="22" rx="3" fill="url(#gr-g-radio)" class="gr-ico-body"/><rect x="154" y="114" width="12" height="5" rx="1" class="gr-ico-lcd"/>
  <text x="62" y="76" class="gr-s gr-ok">fort ✓</text><text x="258" y="76" class="gr-s gr-ok">fort ✓</text>
  <text x="160" y="14" class="gr-s gr-ko">pointe = trou ✗</text><text x="160" y="146" class="gr-s">rayonne en « donut » autour de l'antenne</text>`);

const SVG_PORT = svg(400, 200, 'topo', `
  <ellipse cx="92" cy="192" rx="44" ry="5" class="gr-sol"/>
  <circle cx="108" cy="14" r="14" fill="url(#gr-g-glow)"/>
  <!-- jambes, bottes -->
  <path d="M68 118 h22 l-2 60 h-17 z" class="gr-pant"/><path d="M94 118 h22 l1 60 h-18 z" class="gr-pant"/>
  <rect x="68" y="146" width="19" height="10" rx="3" class="gr-pad"/><rect x="96" y="146" width="20" height="10" rx="3" class="gr-pad"/>
  <path d="M66 176 h24 v12 h-26 q-2 -6 2 -12 z M96 176 h22 q8 4 8 12 h-30 z" class="gr-boot"/>
  <!-- torse, gilet, ceinturon -->
  <rect x="66" y="54" width="50" height="70" rx="12" class="gr-shirt"/>
  <rect x="62" y="60" width="58" height="52" rx="6" fill="url(#gr-g-vest)" class="gr-vest"/>
  <path d="M66 72 h50 M66 84 h50 M66 96 h50" class="gr-molle"/>
  <rect x="118" y="80" width="9" height="26" rx="2" class="gr-pouch"/><rect x="62" y="108" width="58" height="9" rx="2" class="gr-belt"/>
  <rect x="96" y="50" width="14" height="16" rx="3" fill="url(#gr-g-vest)" class="gr-vest"/>
  <!-- bras -->
  <path d="M84 64 L98 98 L126 94" class="gr-arm"/><circle cx="128" cy="94" r="5" class="gr-glove"/>
  <!-- tête, casque, masque, coquille -->
  <rect x="84" y="44" width="13" height="10" class="gr-neck"/>
  <circle cx="90" cy="36" r="14" class="gr-head"/>
  <path d="M93 31 h14 v7 h-14 z" class="gr-goggle"/><path d="M96 33 h8" class="gr-goggle-r"/>
  <path d="M72 34 Q71 14 90 13 Q109 13 109 31 L109 34 Z" class="gr-helm"/><rect x="103" y="18" width="7" height="7" rx="1" class="gr-mount"/>
  <rect x="79" y="30" width="9" height="13" rx="3" class="gr-earpro"/>
  <!-- radio sur l'épaule, antenne verticale, PTT déporté -->
  <path d="M108 86 C 112 98, 132 86, 126 74" class="gr-cable"/><rect x="121" y="64" width="8" height="11" rx="2" class="gr-ptt"/>
  <line x1="108" y1="60" x2="108" y2="8" class="gr-ico-ant"/><circle cx="108" cy="8" r="2.5" class="gr-ico-tip"/>
  <rect x="101" y="58" width="14" height="28" rx="3" fill="url(#gr-g-radio)" class="gr-ico-body"/><rect x="104" y="62" width="8" height="6" rx="1" class="gr-ico-lcd"/>
  <!-- repères -->
  <path d="M112 16 H136 M117 72 H136 M131 69 L136 69 M131 89 H136" class="gr-lead"/>
  <text x="140" y="20" class="gr-s gr-ok" text-anchor="start">✓ antenne verticale, au-dessus de l'épaule</text>
  <text x="140" y="70" class="gr-s gr-ok" text-anchor="start">✓ haut du gilet, côté main faible</text>
  <text x="140" y="90" class="gr-s gr-ok" text-anchor="start">✓ PTT déporté devant, main faible</text>
  <rect x="136" y="111" width="254" height="62" rx="5" class="gr-ko-box"/>
  <text x="146" y="127" class="gr-s gr-ko" text-anchor="start">✗ en bas du dos, dans une poche fermée</text>
  <text x="146" y="147" class="gr-s gr-ko" text-anchor="start">✗ antenne pliée / collée au corps</text>
  <text x="146" y="167" class="gr-s gr-ko" text-anchor="start">✗ corps entre vous et l'autre poste</text>`);

const raccord = (x, y, n) => `<g class="gr-racc"><circle cx="${x}" cy="${y}" r="7"/><text x="${x}" y="${y + 3.5}" class="gr-racc-n">${n}</text></g>`;
const SVG_DEPORT = svg(320, 150, 'topo', `
  <path d="M68 112 C 68 96, 150 120, 170 80 S 222 46, 230 50" class="gr-coax"/>
  ${radio(60, 140, 0.9)}${raccord(84, 104, 1)}
  <rect x="226" y="46" width="24" height="10" rx="2" class="gr-mount-b"/>${raccord(218, 66, 2)}
  <line x1="240" y1="46" x2="240" y2="8" class="gr-ico-ant"/><circle cx="240" cy="8" r="2.5" class="gr-ico-tip"/>${raccord(256, 34, 3)}
  <text x="100" y="140" class="gr-s" text-anchor="start">radio basse / dans le dos</text>
  <text x="140" y="76" class="gr-s gr-tag">câble ≈ 1 m</text>
  <text x="256" y="70" class="gr-s" text-anchor="start">support</text><text x="256" y="82" class="gr-s" text-anchor="start">d’épaule</text>
  <text x="312" y="16" class="gr-s gr-ok" text-anchor="end">antenne</text><text x="312" y="28" class="gr-s gr-ok" text-anchor="end">dégagée</text>
  <text x="12" y="18" class="gr-s" text-anchor="start">① ② ③ raccords :</text><text x="12" y="31" class="gr-s" text-anchor="start">≈ 0,1 dB chacun</text>`);

const SVG_CORPS = svg(320, 110, 'topo', `
  <path d="M46 55 L2 18 V92 Z" fill="url(#gr-g-shadow)"/>
  <path d="M40 55 q-6 -8 -12 0 t-12 0" class="gr-wave gr-weak"/>
  <!-- joueur vu de dessus, face à droite -->
  <ellipse cx="60" cy="55" rx="15" ry="26" class="gr-shirt"/>
  <ellipse cx="62" cy="55" rx="12" ry="20" fill="url(#gr-g-vest)" class="gr-vest"/>
  <circle cx="58" cy="55" r="10" class="gr-helm"/><rect x="66" y="52" width="6" height="6" rx="1" class="gr-mount"/>
  <rect x="73" y="62" width="8" height="12" rx="2" fill="url(#gr-g-radio)" class="gr-ico-body"/><circle cx="77" cy="68" r="2" class="gr-ico-tip"/>
  <text x="66" y="102" class="gr-s">vous (vue de dessus)</text>
  <path d="M90 55 q10 -12 20 0 t20 0 t20 0 t20 0 t20 0 t20 0" class="gr-wave gr-anim-wave"/>
  <circle cx="282" cy="46" r="24" fill="url(#gr-g-glow)"/>${radio(282, 66, 0.8)}
  <text x="312" y="100" class="gr-s gr-ok" text-anchor="end">tournez la radio vers lui</text>
  <text x="12" y="16" class="gr-s gr-ko" text-anchor="start">derrière : −10 à −20 dB</text>`);

const SVG_LDV = svg(340, 170, 'nuit', `
  <path d="M40 22 h1 M96 12 h1 M210 18 h1 M268 30 h1 M318 14 h1 M150 8 h1" class="gr-stars"/>
  <path d="M0 150 L40 140 L90 140 L150 85 L190 85 L240 140 L340 140 L340 170 L0 170 Z" fill="url(#gr-g-ground)" class="gr-ground"/>
  <path d="M0 150 L40 140 L90 140 L150 85 L190 85 L240 140 L340 140" class="gr-crest"/>
  <path d="M106 132 l4 -12 l4 12 z M118 122 l4 -12 l4 12 z M222 124 l4 -12 l4 12 z M232 134 l4 -12 l4 12 z" class="gr-tree"/>
  ${man(30, 140)}${man(300, 140)}
  <line x1="30" y1="118" x2="300" y2="118" class="gr-los gr-ko-line"/>
  <text x="170" y="112" class="gr-s gr-ko">ligne directe coupée par la colline</text>
  <g class="gr-anim-climb">${man(170, 85)}</g>
  <line x1="30" y1="118" x2="170" y2="66" class="gr-los gr-ok-line gr-anim-show"/>
  <line x1="170" y1="66" x2="300" y2="118" class="gr-los gr-ok-line gr-anim-show"/>
  <text x="170" y="40" class="gr-s gr-ok gr-anim-show">sur la crête : les deux le voient → relais</text>`);

const SVG_FRESNEL = svg(340, 150, 'nuit', `
  <rect x="0" y="118" width="340" height="32" fill="url(#gr-g-ground)" class="gr-ground"/><path d="M0 118 H340" class="gr-crest"/>
  <ellipse cx="170" cy="80" rx="140" ry="34" fill="url(#gr-g-fresnel)" class="gr-fresnel"/>
  <line x1="30" y1="80" x2="310" y2="80" class="gr-los"/>
  ${radio(27, 118, 0.73)}${radio(307, 118, 0.73)}
  <circle cx="170" cy="104" r="22" fill="url(#gr-g-glow-ko)"/>
  <path d="M148 118 q-4 -12 6 -16 q2 -10 12 -8 q6 -8 14 0 q10 -2 10 10 q8 4 4 14 z" class="gr-bush"/>
  <text x="170" y="134" class="gr-s gr-ko">haie</text>
  <text x="170" y="40" class="gr-s">zone de Fresnel : à garder dégagée à 60 %</text>
  <text x="170" y="146" class="gr-s">446 MHz, 1 km : ≈ 13 m de rayon au milieu !</text>`);

// ------------------------------------------------------------------ contenu

const SECTIONS = [
  {
    id: 'freq', titre: 'Fréquences',
    html: () => `
      <p>Le <strong>PMR446</strong> est la bande UHF libre d'usage en Europe : 16 canaux analogiques espacés de 12,5 kHz.
        Les talkies « grand public » utilisent ces numéros de canal ; sur une UV-5R / AR-152 / DM-32, on programme la fréquence complète.</p>
      <table class="gr-table">
        <thead><tr><th>Canal</th><th>Fréquence (MHz)</th><th>Canal</th><th>Fréquence (MHz)</th></tr></thead>
        <tbody>${PMR.slice(0, 8).map((f, i) => `<tr><td>PMR ${i + 1}</td><td>${mhz(f, 5)}</td><td>PMR ${i + 9}</td><td>${mhz(PMR[i + 8], 5)}</td></tr>`).join('')}</tbody>
      </table>
      <p class="hint">PMR 1 à 8 existent sur tous les postes ; 9 à 16 seulement sur les postes récents (depuis 2018).
        Le canal 8 avec le sous-ton 88,5 Hz sert souvent de canal d'appel : évitez-le pour la partie.</p>
      <div class="gr-warn">⚖️ <strong>Réglementation (ANFR / CEPT)</strong> : en PMR446, 0,5 W maximum, poste homologué PMR446 et antenne non démontable.
        Une UV-5R, une AR-152 ou un poste réglé en « High » n'est pas un poste PMR446 : renseignez-vous et respectez les règles du terrain.</div>
      <details class="gr-details"><summary>Sous-tons CTCSS (codes 1 à 38)</summary>
        <table class="gr-table gr-table-4"><tbody>${Array.from({ length: 10 }, (_, r) => `<tr>${[0, 10, 20, 30].map((c) => {
          const k = r + c;
          return k < 38 ? `<td><b>${k + 1}</b> · ${mhz(CTCSS[k], 1)} Hz</td>` : '<td></td>';
        }).join('')}</tr>`).join('')}</tbody></table>
        <p class="hint">Le « code » d'un talkie PMR (ex. canal 3 code 12) = canal + sous-ton : PMR 3 + 100,0 Hz.</p>
      </details>
      <details class="gr-details"><summary>LPD433 (69 canaux, 10 mW seulement)</summary>
        <table class="gr-table gr-table-4"><tbody>${Array.from({ length: 18 }, (_, r) => `<tr>${[0, 18, 36, 54].map((c) => {
          const k = r + c;
          return k < 69 ? `<td><b>${k + 1}</b> · ${mhz(LPD[k], 3)}</td>` : '<td></td>';
        }).join('')}</tr>`).join('')}</tbody></table>
        <p class="hint">Bande partagée avec les télécommandes et les radioamateurs (430-440 MHz) : portée très faible à 10 mW.</p>
      </details>`,
  },
  {
    id: 'reglages', titre: 'Réglages',
    html: () => `
      ${card('Puissance (POW / TXP : High / Low)', 'Plus de watts = un peu plus de portée, mais pas proportionnellement : doubler la puissance ne gagne que ~3 dB. La batterie se vide beaucoup plus vite en High. L\'antenne et la hauteur comptent bien plus.', SVG_PUISSANCE)}
      ${card('Squelch (SQL, 0 à 9)', 'Coupe le souffle quand personne ne parle. Trop bas : souffle permanent. Trop haut : les postes lointains ou faibles ne sont plus entendus. Le haut-parleur s\'ouvre seulement si le signal dépasse le seuil.', SVG_SQUELCH)}
      ${card('Sous-ton CTCSS / DCS (R-CTCS, T-CTCS, R-DCS, T-DCS)', 'Un son très grave (67 à 250 Hz) inaudible est ajouté à votre voix. Le poste qui a le même sous-ton s\'ouvre, les autres restent muets. Ce n\'est PAS un cryptage : tout le monde sur la fréquence sans sous-ton vous entend. Réglez le même en émission (T) et réception (R).', SVG_CTCSS)}
      ${card('Largeur de bande (W/N, WN, BW)', 'Wide = 25 kHz, Narrow = 12,5 kHz. Le PMR446 est en Narrow : en Wide vous débordez sur le canal voisin et votre voix sort trop fort / saturée chez les postes PMR.', SVG_BANDE)}
      ${card('Double veille (TDR, DW)', 'Écoute alternativement deux canaux (ex. escouade + commandement). Pratique, mais un message peut être manqué au moment où la radio est sur l\'autre canal.', SVG_TDR)}
      <div class="gr-grid">
        ${mini('Pas (STEP)', 'Incrément des flèches en mode fréquence. PMR446 : 6,25 ou 12,5 kHz.')}
        ${mini('VOX', 'Émission déclenchée par la voix, sans appuyer. Se déclenche au moindre bruit (tir, essoufflement) : à éviter en partie.')}
        ${mini('Économiseur (SAVE)', 'Coupe le récepteur par intervalles pour durer plus. Risque de perdre le début des messages : 1:1 ou OFF.')}
        ${mini('TOT (Time-out)', 'Coupe l\'émission après X secondes. Évite de bloquer le canal si le PTT reste coincé : 30 à 60 s.')}
        ${mini('Roger beep', 'Bip en fin de message. Signale la fin, mais trahit votre position et agace : OFF.')}
        ${mini('Bip touches (BEEP)', 'Son à chaque touche : OFF pour rester discret.')}
        ${mini('Annonce vocale (VOICE)', 'La radio annonce les menus à haute voix : OFF sur le terrain.')}
        ${mini('Rétroéclairage (ABR, LED)', 'Écran allumé X secondes : court (5 s) la nuit pour ne pas être repéré.')}
        ${mini('Verrouillage (LOCK, #)', 'Bloque le clavier : évite de changer de canal en rampant.')}
        ${mini('Scan', 'Balaye les canaux pour trouver une activité. Utile pour retrouver son équipe, pas pendant le jeu.')}
        ${mini('Décalage (OFFSET, SFT-D)', 'Émettre sur une autre fréquence que la réception (relais radioamateurs). En airsoft : OFF.')}
        ${mini('Canal / Fréquence (VFO / MR)', 'MR = canaux mémorisés (recommandé, on ne se trompe pas) ; VFO = saisie libre de fréquence.')}
      </div>
      <p class="hint">Le pas-à-pas de chaque réglage, touche par touche, est dans Docu → RÉGLAGES RADIO.</p>`,
  },
  {
    id: 'reco', titre: 'Recommandés',
    html: () => `
      <p>Réglages conseillés pour une partie (tous les postes de l'équipe réglés <strong>pareil</strong>) :</p>
      <table class="gr-table">
        <thead><tr><th>Réglage</th><th>Valeur</th><th>Pourquoi</th></tr></thead>
        <tbody>
          ${row('Fréquence', 'Un canal PMR par escouade, un pour le commandement', 'éviter que tout le monde parle sur le même canal')}
          ${row('Mode', 'Canaux mémorisés (MR), nommés', 'on change de canal sans se tromper')}
          ${row('Largeur', 'Narrow (N)', 'norme PMR446, pas de débordement')}
          ${row('Sous-ton', 'Le même CTCSS pour l\'équipe (ex. 88,5 Hz ou 100,0 Hz)', 'filtre les autres groupes du terrain')}
          ${row('Squelch', '3 à 4', 'assez bas pour entendre les postes lointains')}
          ${row('Puissance', 'Low par défaut (règles PMR / terrain)', 'batterie + réglementation ; High uniquement si autorisé')}
          ${row('VOX', 'OFF', 'déclenchements intempestifs')}
          ${row('Double veille', 'OFF (ON seulement pour les chefs)', 'ne pas rater de message')}
          ${row('Économiseur', '1:1 ou OFF', 'ne pas couper le début des messages')}
          ${row('Roger beep, bip touches, voix', 'OFF', 'discrétion')}
          ${row('TOT', '60 s', 'PTT coincé = canal bloqué')}
          ${row('Rétroéclairage', '5 s', 'discrétion de nuit')}
          ${row('Verrouillage', 'ON en jeu', 'pas de changement de canal accidentel')}
        </tbody>
      </table>
      <div class="gr-tip">🔋 Chargez la veille, emportez une batterie de rechange (une partie de 6 h en High vide une UV-5R).
        Faites un <strong>essai radio</strong> avec toute l'équipe avant le début : « Alpha 1, test radio, comment me recevez-vous ? »</div>`,
  },
  {
    id: 'port', titre: 'Porter la radio',
    html: () => `
      ${card('Où placer la radio sur le gilet', 'En haut du gilet (épaule, poche radio haute ou « wing » côté main faible), antenne verticale et qui dépasse de l\'épaule. Le PTT déporté se fixe devant, accessible de la main faible : la main forte reste sur la réplique. Les câbles passent dans le MOLLE sans gêner l\'épaulement, les chargeurs ni la sangle.', SVG_PORT)}
      ${card('Le corps bloque l\'onde', 'Le corps humain (surtout en UHF) absorbe le signal : quand l\'autre poste est derrière vous, vous perdez 10 à 20 dB, soit la moitié de la portée ou plus. Pour une liaison difficile, tournez-vous face à la direction de l\'autre poste, ou sortez la radio du gilet et tenez-la haute.', SVG_CORPS)}
      ${card('Comment rayonne l\'antenne', 'L\'antenne envoie l\'onde tout autour d\'elle, pas par sa pointe. Antenne verticale chez les deux joueurs = meilleure liaison. Pointer l\'antenne vers l\'autre poste est la PIRE position. Une antenne couchée à l\'horizontale perd beaucoup face à une antenne verticale.', SVG_LOBE)}
      ${card('Câble de déport d\'antenne', 'Pour que l\'antenne dépasse de l\'épaule sans porter la radio en haut du gilet, il existe des câbles de déport (kits « antenna relocation ») : la radio reste en poche basse ou dans le dos, l\'antenne se fixe sur la bretelle ou l\'épaule. On sort l\'antenne du masque du corps (10 à 20 dB), mais chaque mètre de câble et chaque raccord perdent un peu de puissance, à l\'émission ET à la réception.', SVG_DEPORT)}
      <table class="gr-table gr-table-dep">
        <tr><th>Câble (50 Ω)</th><th>UHF 446<br>dB / m</th><th>VHF 145<br>dB / m</th><th>Remarque</th></tr>
        <tr><td><b>RG-174</b></td><td>≈ 0,6-0,8</td><td>≈ 0,35</td><td>très fin et souple, le plus de pertes</td></tr>
        <tr><td><b>RG-316</b></td><td>≈ 0,55</td><td>≈ 0,3</td><td>fin, souple, courant dans les kits</td></tr>
        <tr><td><b>RG-58</b></td><td>≈ 0,35</td><td>≈ 0,2</td><td>plus gros, bon compromis</td></tr>
        <tr><td><b>LMR-195</b></td><td>≈ 0,25</td><td>≈ 0,15</td><td>« faibles pertes », assez souple</td></tr>
        <tr><td><b>LMR-240</b></td><td>≈ 0,17</td><td>≈ 0,1</td><td>trop rigide pour un gilet</td></tr>
      </table>
      <div class="gr-grid">
        ${mini('Raccords', 'Un raccord SMA, BNC ou TNC de qualité perd environ 0,1 dB. Chaque adaptateur ajouté en ajoute un autre : évitez de les empiler.')}
        ${mini('Fiches à éviter', 'PL-259 / SO-239 (« UHF ») : impédance non constante, faites pour moins de 300 MHz. RP-SMA (Wi-Fi) : ne se raccorde pas correctement à une SMA.')}
        ${mini('Mâle ou femelle ?', 'Baofeng, Abbree, Ailunce : radio SMA mâle, antenne SMA femelle. Répliques PRC : TNC. Le câble doit avoir la bonne fiche de chaque côté.')}
        ${mini('Mauvais raccord', 'Mal serré, oxydé, humide ou bas de gamme : la perte grimpe vite et la radio peut chauffer en émission. Serrez à la main et gardez les caches.')}
      </div>
      <div class="gr-tip"><b>Exemple :</b> 1 m de RG-316 + 3 raccords ≈ 0,55 + 0,3 ≈ <b>0,9 dB</b>, environ 5 à 10 % de portée en moins,
        contre 10 à 20 dB récupérés en sortant l'antenne du masque du corps : largement gagnant.</div>
      <div class="gr-warn"><b>À l'inverse :</b> 3 m de RG-174 + 5 adaptateurs ≈ 2,1 + 0,5 ≈ <b>2,6 dB</b>, plus encore avec des raccords bas de gamme ;
        à 3 dB, la moitié de la puissance est perdue. Câble le plus court possible, sans pli serré ni écrasement, et le moins de raccords possible.
        Sans le boîtier de la radio, l'antenne perd son plan de masse : préférez un kit prévu pour (support métallique) ou ajoutez un contrepoids.</div>
      <div class="gr-grid">
        ${mini('Distance au corps', 'Une antenne qui touche le corps se désaccorde : la portée peut s\'effondrer. Gardez quelques cm entre l\'antenne et vous.')}
        ${mini('Ne la tenez pas', 'Ne serrez pas l\'antenne dans la main pour émettre : tenez le boîtier.')}
        ${mini('Antenne plus longue', 'Une antenne de 40 à 50 cm (ex. NA-771, Abbree 48 cm) gagne beaucoup sur l\'antenne d\'origine, surtout en VHF. Voir Docu → CARTE DE PORTÉE.')}
        ${mini('Contrepoids', 'Un fil d\'environ 50 cm (VHF) ou 17 cm (UHF) relié à la masse de l\'antenne (« tiger tail ») améliore nettement une antenne de portatif.')}
        ${mini('Micro', 'Parlez à 3-5 cm du micro, sur le côté, sans crier : une voix saturée est moins compréhensible.')}
        ${mini('Oreillette', 'Une oreillette évite que l\'adversaire entende votre radio et vous permet d\'entendre en plein échange de tirs.')}
        ${mini('Pluie, sueur', 'Fermez les caches des prises jack ; un connecteur humide crache et émet tout seul.')}
      </div>`,
  },
  {
    id: 'ldv', titre: 'Ligne de vue',
    html: () => `
      <p>En VHF et UHF, l'onde voyage presque en <strong>ligne droite</strong> : si vous ne « voyez » pas l'autre poste (colline, bâtiment, talus),
        le signal passe mal ou pas du tout. Elle contourne un peu les obstacles (diffraction) mais perd beaucoup à chaque fois.</p>
      ${card('Prendre de la hauteur', 'Une colline entre deux joueurs coupe la liaison. Monter sur la crête rétablit la vue des deux côtés : ce joueur peut relayer les messages. Même 1 à 2 m de plus (talus, rocher, étage) changent tout.', SVG_LDV)}
      ${card('La zone de Fresnel', 'Le signal n\'utilise pas qu\'un trait : il occupe un « fuseau » autour de la ligne directe. Si le sol, une haie ou des voitures entrent dans ce fuseau, le signal baisse même si vous voyez l\'autre joueur. À 446 MHz sur 1 km, le fuseau fait environ 13 m de rayon au milieu : avec des antennes à 1,65 m, le sol en mange une grande partie. C\'est pour cela que la hauteur de l\'antenne compte autant.', SVG_FRESNEL)}
      <div class="gr-grid">
        ${mini('Horizon radio', 'Deux joueurs debout sur un terrain parfaitement plat : environ 10 km au maximum, à cause de la courbure de la Terre. En pratique, bien moins.')}
        ${mini('Forêt', 'Le feuillage absorbe le signal, surtout mouillé. Placez-vous en lisière ou dans une clairière pour émettre. La VHF traverse mieux la végétation que l\'UHF.')}
        ${mini('Bâtiments', 'L\'UHF passe mieux par les portes et fenêtres (longueur d\'onde de 67 cm). Pour sortir d\'un bâtiment, approchez-vous d\'une ouverture ou montez d\'un étage.')}
        ${mini('Fossé, tranchée', 'Allongé ou dans un creux, vous perdez énormément : redressez-vous ou levez la radio quelques secondes pour émettre.')}
        ${mini('Relais humain', 'Un joueur placé en hauteur entre les deux groupes répète les messages : « Bravo, de Charlie, relayez à Alpha… ».')}
        ${mini('Si ça ne passe pas', '1) se tourner face à l\'autre, 2) se relever / monter, 3) se décaler de quelques mètres (zones mortes), 4) passer en High si autorisé, 5) relais.')}
      </div>
      <p class="hint">Pour une zone de portée calculée sur votre terrain (relief, forêts, villes) : Docu → CARTE DE PORTÉE.</p>`,
  },
  {
    id: 'proc', titre: 'Procédure',
    html: () => `
      <div class="gr-steps">
        ${step(1, 'Écouter', 'Vérifiez que personne ne parle avant d\'appuyer.')}
        ${step(2, 'Appuyer, attendre 1 s', 'Le sous-ton et la radio en face ont besoin d\'un instant : le premier mot est sinon coupé.')}
        ${step(3, 'Appeler', '« Alpha, de Bravo 2 » : qui vous appelez, puis qui vous êtes.')}
        ${step(4, 'Message court', 'Une idée par message. Lieu, quoi, combien. Épelez si besoin (Alpha, Bravo, Charlie…).')}
        ${step(5, 'Terminer', '« À vous » = j\'attends une réponse ; « Terminé » = fin de l\'échange. Relâchez le PTT.')}
      </div>
      <div class="gr-grid">
        ${mini('Collationner', 'Répétez l\'essentiel d\'un ordre reçu pour confirmer : « Compris, je me replie au POI 3 ».')}
        ${mini('Un seul à la fois', 'Si deux personnes émettent ensemble, personne n\'entend rien (ou un sifflement).')}
        ${mini('Chiffres', 'Dites les nombres chiffre par chiffre : « trois – cinq » pour 35.')}
        ${mini('Urgence réelle', 'Blessé, danger réel : dites « URGENCE RÉELLE » puis utilisez le triangle rouge de l\'app.')}
      </div>`,
  },
  {
    id: 'check', titre: 'Check-list',
    html: () => checklistHtml(),
    bind: (body) => bindChecklist(body),
  },
];

// ------------------------------------------------------------------ check-list (cases mémorisées, impression A4)

const CK_KEY = 'bse-checklist-v1';
const ckLoad = () => {
  try { return { radio: '', duree: 8, mah: {}, coche: {}, ...JSON.parse(localStorage.getItem(CK_KEY) || '{}') }; } catch { return { radio: '', duree: 8, mah: {}, coche: {} }; }
};
const ckSave = (s) => localStorage.setItem(CK_KEY, JSON.stringify(s));
const nomRadio = (id) => { const m = RADIOS.find((x) => x.id === id); return m ? `${m.marque} ${m.nom}` : 'Général (toutes radios)'; };
const ckMah = (s) => s.mah[s.radio] || EQUIPEMENT[s.radio]?.mah || 0;

function battHtml(s) {
  if (!s.radio) return '<p class="ck-batt">Choisissez votre radio pour une estimation d\'autonomie et du nombre de batteries de rechange.</p>';
  const b = bilanBatterie(s.radio, ckMah(s), s.duree);
  return `<div class="ck-batt"><b>🔋 Autonomie estimée</b> : ≈ ${heures(b.mieux)} h en puissance basse et trafic calme,
    ≈ ${heures(b.moyen)} h en basse et trafic intense, ≈ ${heures(b.pire)} h en haute et trafic intense.
    <br><b>${b.rechanges ? `→ ${b.rechanges} batterie${b.rechanges > 1 ? 's' : ''} de rechange conseillée${b.rechanges > 1 ? 's' : ''} pour ${s.duree} h.` : `→ Une batterie suffit pour ${s.duree} h (rechange conseillée par sécurité).`}</b>
    <small>Estimation (batterie de ${ckMah(s)} mAh, froid et vieillissement inclus) ; les capacités annoncées sont souvent optimistes.</small></div>`;
}

function checklistHtml() {
  const s = ckLoad();
  const phases = items(s.radio || null, s.duree, ckMah(s));
  const total = phases.reduce((n, p) => n + p.items.length, 0);
  const faits = phases.reduce((n, p) => n + p.items.filter((it) => s.coche[`${p.id}.${it.id}`]).length, 0);
  return `
    <p>Tout ce qu'il faut préparer avec sa radio, de la veille au rangement. Les cases restent cochées sur ce téléphone.</p>
    <div class="ck-bar">
      <label>Radio <select id="ck-radio"><option value="">Général (toutes radios)</option>
        ${RADIOS.map((m) => `<option value="${m.id}" ${m.id === s.radio ? 'selected' : ''}>${esc(m.marque)} ${esc(m.nom)}</option>`).join('')}</select></label>
      <label>Durée de la partie <select id="ck-duree">${DUREES.map(([v, l]) => `<option value="${v}" ${v === s.duree ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${s.radio ? `<label>Batterie <span class="ck-unit">(mAh)</span> <input id="ck-mah" type="number" inputmode="numeric" min="500" max="30000" step="100" value="${ckMah(s)}"></label>` : ''}
    </div>
    ${battHtml(s)}
    <div class="ck-actions">
      <span class="ck-prog"><b>${faits}</b> / ${total} fait${faits > 1 ? 's' : ''}</span>
      <button class="btn-choice" id="ck-print">🖨 Imprimer (A4)</button>
      <button class="btn-choice" id="ck-reset">↺ Tout décocher</button>
    </div>
    ${phases.map((p) => `<section class="ck-phase"><h3>${p.titre}</h3>
      ${p.items.map((it) => `<label class="ck-item"><input type="checkbox" data-ck="${p.id}.${it.id}" ${s.coche[`${p.id}.${it.id}`] ? 'checked' : ''}><span>${esc(it.txt)}</span></label>`).join('')}
    </section>`).join('')}`;
}

function bindChecklist(body) {
  const redraw = () => { const y = body.scrollTop; body.innerHTML = checklistHtml(); bindChecklist(body); body.scrollTop = y; };
  const maj = (f) => { const s = ckLoad(); f(s); ckSave(s); redraw(); };
  $('#ck-radio', body).addEventListener('change', (e) => maj((s) => { s.radio = e.target.value; }));
  $('#ck-duree', body).addEventListener('change', (e) => maj((s) => { s.duree = Number(e.target.value); }));
  $('#ck-mah', body)?.addEventListener('change', (e) => maj((s) => {
    const v = Math.round(Number(e.target.value));
    if (v >= 500 && v <= 30000) s.mah[s.radio] = v; else delete s.mah[s.radio];
  }));
  $('#ck-reset', body).addEventListener('click', () => {
    if (confirm('Décocher toutes les cases de la check-list ?')) maj((s) => { s.coche = {}; });
  });
  $('#ck-print', body).addEventListener('click', imprimer);
  if (body.dataset.ckBound) return;
  body.dataset.ckBound = '1';
  body.addEventListener('change', (e) => {
    const c = e.target.closest('[data-ck]');
    if (!c) return;
    navigator.vibrate?.(10);
    maj((s) => { if (c.checked) s.coche[c.dataset.ck] = true; else delete s.coche[c.dataset.ck]; });
  });
}

/** Feuille A4 : bandeau noir avec le logo BSE, bilan batterie, 4 phases à cocher. */
function imprimer() {
  const s = ckLoad();
  const phases = items(s.radio || null, s.duree, ckMah(s));
  const base = import.meta.env.BASE_URL;
  document.getElementById('gr-print')?.remove();
  const el = document.createElement('div');
  el.id = 'gr-print';
  el.innerHTML = `
    <header class="ckp-head">
      <img src="${base}logo.png" onerror="this.onerror=null;this.src='${base}logo.svg'" alt="Bravo Sierra Events">
      <div><h1>Check-list radio</h1>
        <p>${esc(nomRadio(s.radio))} · partie de ${s.duree} h · Nom : ________________ · Date : ___ / ___ / ______</p></div>
    </header>
    ${s.radio ? `<div class="ckp-batt">${battHtml(s).replace(/<\/?div[^>]*>/g, '')}</div>` : ''}
    <div class="ckp-cols">${phases.map((p) => `<section><h2>${p.titre}</h2><ul>
      ${p.items.map((it) => `<li><span class="ckp-box">${s.coche[`${p.id}.${it.id}`] ? '✔' : ''}</span>${esc(it.txt)}</li>`).join('')}</ul></section>`).join('')}</div>
    <footer>BSE COMMS · Bravo Sierra Events — à garder dans le sac radio</footer>`;
  document.body.appendChild(el);
  document.body.classList.add('ck-printing');
  const fin = () => { document.body.classList.remove('ck-printing'); el.remove(); window.removeEventListener('afterprint', fin); };
  window.addEventListener('afterprint', fin);
  // Attendre le logo (ou son repli) avant d'ouvrir l'impression
  const img = el.querySelector('img');
  let fait = false;
  const go = () => { if (!fait) { fait = true; window.print(); } };
  if (img.complete && img.naturalWidth) go();
  else { img.addEventListener('load', go); setTimeout(go, 1500); }
}

function card(titre, texte, svg) {
  return `<div class="gr-card"><div class="gr-card-txt"><h3>${titre}</h3><p>${texte}</p></div>${svg ? `<div class="gr-card-fig">${svg}</div>` : ''}</div>`;
}
const mini = (t, x) => `<div class="gr-mini"><h4>${t}</h4><p>${x}</p></div>`;
const row = (a, b, c) => `<tr><td><b>${a}</b></td><td>${b}</td><td>${c}</td></tr>`;
const step = (n, t, x) => `<div class="gr-step"><span>${n}</span><div><h4>${t}</h4><p>${x}</p></div></div>`;

let current = 'freq';

export function renderGuideRadio(main) {
  main.innerHTML = `
    <div class="gr-wrap">${DEFS}
      <div class="gr-head">
        <a class="act act-back gr-back" href="#/docu">←</a>
        <h1 class="screen-title">Guide radio</h1>
      </div>
      <div class="gr-tabs">${SECTIONS.map((s) => `<button class="btn-choice" data-sec="${s.id}">${s.titre}</button>`).join('')}</div>
      <div class="gr-body-wrap" id="gr-body"></div>
    </div>`;
  const draw = () => {
    $$('[data-sec]', main).forEach((b) => b.classList.toggle('selected', b.dataset.sec === current));
    const body = $('#gr-body', main);
    const sec = SECTIONS.find((s) => s.id === current);
    body.innerHTML = sec.html();
    sec.bind?.(body);
    body.scrollTop = 0;
  };
  $('.gr-tabs', main).addEventListener('click', (e) => {
    const b = e.target.closest('[data-sec]');
    if (!b) return;
    navigator.vibrate?.(10);
    current = b.dataset.sec;
    draw();
  });
  draw();
}
