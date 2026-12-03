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

function keySvg(k) {
  if (k.knob) {
    // Bouton volume octogonal strié
    const cx = k.x + k.w / 2;
    const ridges = Array.from({ length: 7 }, (_, i) =>
      `<line x1="${k.x + 8 + i * 8.5}" y1="${k.y + 2}" x2="${k.x + 8 + i * 8.5}" y2="${k.y + 26}" stroke="#3a3a3a" stroke-width="2"/>`).join('');
    return `<g data-key="${esc(k.id)}">
      <rect x="${k.x + 4}" y="${k.y + 24}" width="${k.w - 8}" height="${k.h - 22}" rx="5" fill="#141414" stroke="#2e2e2e"/>
      <path d="M${k.x + 10} ${k.y} h${k.w - 20} l10 8 v14 l-10 8 h-${k.w - 20} l-10 -8 v-14 z" fill="#1c1c1c" stroke="#3c3c3c"/>
      ${ridges}
      <text x="${cx}" y="${k.y + k.h + 11}" class="rk-sub" text-anchor="middle">VOL</text></g>`;
  }
  if (k.side) {
    return `<g data-key="${esc(k.id)}"><rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="3.5"
      fill="${k.color === 'orange' ? '#d4621c' : '#1e1e1e'}" stroke="#3c3c3c"/>
      <text transform="translate(${k.x - 4} ${k.y + k.h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(k.label)}</text></g>`;
  }
  const fills = { orange: ['#e2621f', '#ff8a4a', 'rk-orange'], bleu: ['#2f7fd6', '#5aa2ee', 'rk-blue'] };
  const [fill, stroke, cls] = fills[k.color] ?? ['#202020', '#454545', 'rk-label'];
  const body = `<rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="1.2"/>
    <rect x="${k.x + 2}" y="${k.y + 1.5}" width="${k.w - 4}" height="${k.h / 2 - 1}" rx="4" fill="#fff" opacity=".05"/>`;
  let text;
  if (k.sub) {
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
  // Fentes du haut-parleur (quinconce)
  let grille = '';
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 7; c++) {
      const x = 112 + c * 18 + (r % 2 ? 9 : 0);
      if (x > 224) continue;
      grille += `<rect x="${x}" y="${216 + r * 10.5}" width="13" height="4.5" rx="1" fill="#0c0c0c" stroke="#262626" stroke-width=".6"/>`;
    }
  }
  return `<svg viewBox="0 0 300 523" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="${esc(model.marque)} ${esc(model.nom)}">
    <!-- Antenne (annelée en haut) -->
    <rect x="62" y="0" width="50" height="78" rx="6" fill="#151515"/>
    ${Array.from({ length: 6 }, (_, i) => `<rect x="58" y="${2 + i * 7}" width="58" height="4" rx="2" fill="#222"/>`).join('')}
    <rect x="56" y="64" width="62" height="16" rx="3" fill="#111"/>
    <!-- Lampe torche -->
    <rect x="140" y="66" width="26" height="14" rx="5" fill="#1a1a1a" stroke="#333"/>
    <ellipse cx="153" cy="71" rx="7" ry="4" fill="#bbb" class="torch"/>
    <!-- Corps -->
    <path d="M44 80 h212 a12 12 0 0 1 12 12 v100 l4 6 v300 a22 22 0 0 1 -22 22 h-200 a22 22 0 0 1 -22 -22 v-300 l4 -6 v-100 a12 12 0 0 1 12 -12 z"
      fill="#181818" stroke="#333" stroke-width="2"/>
    <!-- Clip latéral droit -->
    <rect x="266" y="112" width="10" height="36" rx="3" fill="#111" stroke="#333"/>
    <!-- Cadre de l'écran -->
    <rect x="${LCD_BOX.x - 14}" y="${LCD_BOX.y - 16}" width="${LCD_BOX.w + 28}" height="${LCD_BOX.h + 30}" rx="16" fill="#101010" stroke="#2e2e2e" stroke-width="2"/>
    <g id="lcd-slot">${lcdNested(screen)}</g>
    <!-- Grille du haut-parleur, LED d'état, logo -->
    <rect x="56" y="206" width="192" height="138" rx="12" fill="#151515" stroke="#2a2a2a"/>
    ${grille}
    <rect x="65" y="258" width="14" height="14" rx="2.5" fill="#cfcfcf" class="led"/>
    <rect x="112" y="316" width="96" height="22" rx="3" fill="#0c0c0c" stroke="#2a2a2a"/>
    <text x="160" y="333" text-anchor="middle" class="rk-brand">${esc(model.marque.toUpperCase())}</text>
    ${model.keys.map(keySvg).join('')}
    <!-- Plaque du modèle -->
    <rect x="112" y="476" width="76" height="16" rx="8" fill="#101010" stroke="#3a3a3a"/>
    <text x="150" y="488.5" text-anchor="middle" class="rk-model">${esc(model.nom)}</text>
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
