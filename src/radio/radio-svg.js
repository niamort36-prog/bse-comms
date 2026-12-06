// Dessin schématique (mais reconnaissable) de la radio, en SVG, d'après une
// photo de face de l'UV-5R : écran en haut, grille du haut-parleur avec VFO/MR,
// A/B et BAND, rangée MENU ▲ ▼ EXIT puis clavier 4 colonnes.
// Les touches portent data-key pour pouvoir être mises en évidence.
import { lcdSvg } from './lcd.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Zone de l'écran dans le dessin (viewBox 0 0 300 523)
export const LCD_BOX = { x: 68, y: 112, w: 164, h: 66 };

/** Petite clé (icône du verrou sur la touche #). */
const keyIcon = (x, y) => `<g stroke="#7fb8ff" stroke-width="1.6" fill="none">
  <circle cx="${x}" cy="${y}" r="2.6"/><path d="M${x + 2.6} ${y} h7 m-2 0 v2.5 m-2.5 -2.5 v2"/></g>`;

const DEFS = `<defs>
  <linearGradient id="uv5-body" x1="0" x2="1"><stop offset="0" stop-color="#060606"/><stop offset=".07" stop-color="#262626"/>
    <stop offset=".2" stop-color="#161616"/><stop offset=".8" stop-color="#161616"/><stop offset=".93" stop-color="#262626"/><stop offset="1" stop-color="#060606"/></linearGradient>
  <linearGradient id="uv5-bezel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2a2a"/><stop offset=".15" stop-color="#121212"/><stop offset="1" stop-color="#0a0a0a"/></linearGradient>
  <linearGradient id="uv5-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#363636"/><stop offset=".55" stop-color="#1a1a1a"/><stop offset="1" stop-color="#0b0b0b"/></linearGradient>
  <linearGradient id="uv5-orange" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8c4a"/><stop offset="1" stop-color="#d9531a"/></linearGradient>
  <linearGradient id="uv5-blue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5aa6f2"/><stop offset="1" stop-color="#2a6fc4"/></linearGradient>
  <linearGradient id="uv5-chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#9a9a9a"/><stop offset=".55" stop-color="#d8d8d8"/><stop offset="1" stop-color="#f4f4f4"/></linearGradient>
  <linearGradient id="uv5-knob" x1="0" x2="1"><stop offset="0" stop-color="#0a0a0a"/><stop offset=".4" stop-color="#3a3a3a"/><stop offset="1" stop-color="#0a0a0a"/></linearGradient>
  <linearGradient id="uv5-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".4" stop-color="#fff" stop-opacity=".03"/><stop offset=".41" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>`;

function keySvg(k) {
  if (k.knob) {
    // Bouton volume à facettes (pointes de diamant) sur une embase striée
    const cx = k.x + k.w / 2;
    const facets = Array.from({ length: 4 }, (_, i) => {
      const x = k.x + 8 + i * ((k.w - 16) / 4);
      const w = (k.w - 16) / 4;
      return `<path d="M${x} ${k.y + 8} l${w / 2} -6 l${w / 2} 6 l0 12 l-${w / 2} 6 l-${w / 2} -6 z" fill="${i % 2 ? '#262626' : '#333'}" stroke="#0a0a0a" stroke-width=".8"/>`;
    }).join('');
    return `<g data-key="${esc(k.id)}">
      <rect x="${k.x + 6}" y="${k.y + 26}" width="${k.w - 12}" height="${k.h - 24}" rx="4" fill="url(#uv5-knob)" stroke="#000"/>
      ${Array.from({ length: 9 }, (_, i) => `<line x1="${k.x + 10 + i * (k.w - 20) / 8}" y1="${k.y + 30}" x2="${k.x + 10 + i * (k.w - 20) / 8}" y2="${k.y + k.h}" stroke="#000" stroke-width="1.5"/>`).join('')}
      <path d="M${k.x + 8} ${k.y} h${k.w - 16} l8 7 v16 l-8 7 h-${k.w - 16} l-8 -7 v-16 z" fill="url(#uv5-knob)" stroke="#000"/>
      ${facets}
      <text x="${cx}" y="${k.y + k.h + 11}" class="rk-sub" text-anchor="middle">VOL</text></g>`;
  }
  if (k.side) {
    const orange = k.color === 'orange';
    return `<g data-key="${esc(k.id)}"><rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="3.5"
      fill="${orange ? 'url(#uv5-orange)' : 'url(#uv5-knob)'}" stroke="#000"/>
      ${k.id === 'PTT' ? Array.from({ length: 6 }, (_, i) => `<line x1="${k.x + 2}" y1="${k.y + 10 + i * 10}" x2="${k.x + k.w - 2}" y2="${k.y + 10 + i * 10}" stroke="#000" stroke-width="1.4"/>`).join('') : ''}
      <text transform="translate(${k.x - 4} ${k.y + k.h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(k.label)}</text></g>`;
  }
  const fills = { orange: ['url(#uv5-orange)', 'rk-orange'], bleu: ['url(#uv5-blue)', 'rk-blue'] };
  const [fill, cls] = fills[k.color] ?? ['url(#uv5-key)', 'rk-label'];
  // Touche caoutchouc bombée dans un logement noir (comme sur la photo)
  const body = `<rect x="${k.x - 2}" y="${k.y - 1.5}" width="${k.w + 4}" height="${k.h + 4}" rx="7" fill="#050505"/>
    <rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="6" fill="${fill}" stroke="${k.color ? '#000' : '#4a4a4a'}" stroke-width=".8"/>
    <rect x="${k.x + 3}" y="${k.y + 1.5}" width="${k.w - 6}" height="${k.h / 2 - 2}" rx="4" fill="#fff" opacity="${k.color ? '.18' : '.07'}"/>`;
  let text;
  if (k.label === '▲' || k.label === '▼') {
    const cx = k.x + k.w / 2;
    const cy = k.y + k.h / 2;
    text = `<path d="${k.label === '▲' ? `M${cx - 6} ${cy + 4} L${cx} ${cy - 5} L${cx + 6} ${cy + 4} Z` : `M${cx - 6} ${cy - 4} L${cx} ${cy + 5} L${cx + 6} ${cy - 4} Z`}" fill="#f2f2f2"/>`;
  } else if (k.sub) {
    // Chiffre à gauche, fonction en petit bleu à droite (comme sur l'appareil)
    text = `<text x="${k.x + 11}" y="${k.y + k.h / 2 + 5.5}" text-anchor="middle" class="rk-digit">${esc(k.label)}</text>
      ${k.sub === 'KEY' ? keyIcon(k.x + 21, k.y + k.h / 2) : `<text x="${k.x + 24}" y="${k.y + k.h / 2 + 3}" text-anchor="middle" class="rk-fn">${esc(k.sub)}</text>`}`;
  } else {
    text = `<text x="${k.x + k.w / 2}" y="${k.y + k.h / 2 + 4}" text-anchor="middle" class="${cls}">${esc(k.label)}</text>`;
  }
  return `<g data-key="${esc(k.id)}">${body}${text}</g>`;
}

/** Radio complète. `screen` = état de l'écran. */
export function radioSvg(model, screen) {
  // Haut-parleur : fentes en relief, en quinconce (comme sur la photo)
  let grille = '';
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 8; c++) {
      const x = 106 + c * 17 + (r % 2 ? 8.5 : 0);
      if (x > 226 || (r > 3 && x < 112)) continue;
      grille += `<rect x="${x}" y="${217 + r * 10.5}" width="13" height="5" rx="1.2" fill="#0a0a0a" stroke="#333" stroke-width=".7"/>`;
    }
  }
  const L = LCD_BOX;
  return `<svg viewBox="0 0 300 523" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="${esc(model.marque)} ${esc(model.nom)}">
    ${DEFS}
    <!-- Antenne : boudin annelé sur une embase cylindrique -->
    <path d="M66 0 h42 v38 h-42 z" fill="url(#uv5-knob)"/>
    ${Array.from({ length: 6 }, (_, i) => `<rect x="62" y="${1 + i * 6.2}" width="50" height="3.6" rx="1.8" fill="#2a2a2a" stroke="#000" stroke-width=".6"/>`).join('')}
    <rect x="50" y="36" width="72" height="44" rx="5" fill="url(#uv5-knob)" stroke="#000"/>
    <rect x="54" y="72" width="64" height="12" rx="3" fill="#0c0c0c"/>
    <!-- Lampe torche et sélecteur central -->
    <rect x="128" y="74" width="50" height="12" rx="4" fill="#111" stroke="#2a2a2a"/>
    <path d="M140 76 q13 -8 26 0" fill="#2a2a2a" stroke="#000"/>
    <ellipse cx="153" cy="80" rx="8" ry="3.2" fill="#bdbdbd" class="torch"/>
    <!-- Corps : partie haute (écran + haut-parleur) puis partie basse plus large (clavier) -->
    <path d="M52 84 h196 q16 0 16 16 v236 q6 4 6 12 v150 q0 24 -24 24 h-192 q-24 0 -24 -24 v-150 q0 -8 6 -12 v-236 q0 -16 16 -16 z"
      fill="url(#uv5-body)" stroke="#000" stroke-width="2"/>
    <!-- Ergots latéraux -->
    <rect x="262" y="110" width="12" height="44" rx="4" fill="url(#uv5-knob)" stroke="#000"/>
    <rect x="264" y="186" width="10" height="120" rx="4" fill="#121212" stroke="#000"/>
    <rect x="25" y="186" width="12" height="132" rx="5" fill="#101010" stroke="#000"/>
    <!-- Cadre de l'écran : gros entourage caoutchouc -->
    <rect x="${L.x - 26}" y="${L.y - 22}" width="${L.w + 52}" height="${L.h + 46}" rx="22" fill="url(#uv5-bezel)" stroke="#000" stroke-width="1.6"/>
    <rect x="${L.x - 10}" y="${L.y - 8}" width="${L.w + 20}" height="${L.h + 16}" rx="7" fill="#050505" stroke="#2c2c2c"/>
    <g id="lcd-slot">${lcdNested(screen)}</g>
    <rect x="${L.x}" y="${L.y}" width="${L.w}" height="${L.h}" fill="url(#uv5-glass)" pointer-events="none"/>
    <!-- Haut-parleur, voyant d'état -->
    <path d="M58 202 h184 q8 0 8 8 v104 q0 8 -8 8 h-184 q-8 0 -8 -8 v-104 q0 -8 8 -8 z" fill="#121212" stroke="#262626"/>
    ${grille}
    <rect x="64" y="256" width="15" height="15" rx="3" fill="#d6d6d6" stroke="#888" class="led"/>
    <circle cx="96" cy="296" r="1.6" fill="#050505"/>
    <!-- Logo chromé -->
    <rect x="110" y="316" width="100" height="22" rx="3" fill="#080808" stroke="#2a2a2a"/>
    <text x="160" y="333" text-anchor="middle" class="rk-brand" style="fill:url(#uv5-chrome);font-style:italic">${esc(model.marque.toUpperCase())}</text>
    <!-- Plaque du clavier (en relief) -->
    <path d="M50 346 h200 q8 0 8 8 v116 q0 10 -10 10 h-196 q-10 0 -10 -10 v-116 q0 -8 8 -8 z" fill="#0f0f0f" stroke="#2a2a2a"/>
    ${model.keys.map(keySvg).join('')}
    <!-- Plaque du modèle -->
    <path d="M100 482 h100 l10 14 h-120 z" fill="#0c0c0c" stroke="#2a2a2a"/>
    <rect x="114" y="484" width="72" height="14" rx="7" fill="#0a0a0a" stroke="#4a4a4a"/>
    <text x="150" y="495" text-anchor="middle" class="rk-model">${esc(model.nom)}</text>
    <g id="rk-hl"></g>
  </svg>`;
}

/** Écran LCD inséré dans le dessin de la radio. */
export function lcdNested(screen) {
  return lcdSvg(screen).replace('<svg ', `<svg x="${LCD_BOX.x}" y="${LCD_BOX.y}" width="${LCD_BOX.w}" height="${LCD_BOX.h}" `);
}

/** Cadre de mise en évidence d'une touche (+ doigt et type d'appui). */
export function highlightSvg(model, keyId, press, repeat = 1) {
  const k = model.keys.find((x) => x.id === keyId);
  if (!k) return '';
  const pad = 4;
  const cx = k.x + k.w / 2;
  const label = press === 'long' ? 'APPUI LONG 2 s' : press === 'tourner' ? 'TOURNER ↻' : repeat > 1 ? `× ${repeat}` : '';
  const anchor = cx > 200 ? 'end' : cx < 90 ? 'start' : 'middle';
  const tx = anchor === 'end' ? k.x + k.w + pad : anchor === 'start' ? k.x - pad : cx;
  return `<rect x="${k.x - pad}" y="${k.y - pad}" width="${k.w + pad * 2}" height="${k.h + pad * 2}" rx="8"
      class="hl-ring ${press === 'long' ? 'hl-long' : ''}"/>
    <text x="${cx + 4}" y="${k.y + k.h + 17}" text-anchor="middle" class="hl-finger">👆</text>
    ${label ? `<text x="${tx}" y="${k.y - pad - 4}" text-anchor="${anchor}" class="hl-label">${label}</text>` : ''}`;
}
