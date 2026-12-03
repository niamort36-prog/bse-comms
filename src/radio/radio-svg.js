// Dessin schématique (mais reconnaissable) de la radio, en SVG.
// Les touches portent data-key pour pouvoir être mises en évidence.
import { lcdSvg } from './lcd.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Zone de l'écran dans le dessin (viewBox 0 0 260 640)
export const LCD_BOX = { x: 34, y: 222, w: 192, h: 106 };

function keySvg(k) {
  if (k.knob) {
    // Bouton volume / marche-arrêt (stries)
    const ridges = Array.from({ length: 9 }, (_, i) =>
      `<line x1="${k.x + 5 + i * 4.3}" y1="${k.y + 4}" x2="${k.x + 5 + i * 4.3}" y2="${k.y + k.h - 4}" stroke="#555" stroke-width="1.6"/>`).join('');
    return `<g data-key="${esc(k.id)}"><rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="6" fill="#262626" stroke="#444"/>${ridges}
      <text x="${k.x + k.w / 2}" y="${k.y + k.h + 13}" class="rk-sub" text-anchor="middle">VOL</text></g>`;
  }
  if (k.side) {
    return `<g data-key="${esc(k.id)}"><rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="4" fill="#2c2c2c" stroke="#555"/>
      <text transform="translate(${k.x + k.w / 2 + 3.5} ${k.y + k.h / 2}) rotate(-90)" class="rk-side" text-anchor="middle">${esc(k.label)}</text></g>`;
  }
  const orange = k.color === 'orange';
  return `<g data-key="${esc(k.id)}">
    <rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="${orange ? 5 : 8}"
      fill="${orange ? '#e07a10' : '#2a2a2a'}" stroke="${orange ? '#ff9a2e' : '#4a4a4a'}"/>
    <text x="${k.x + k.w / 2}" y="${k.y + (k.sub ? k.h / 2 + 1 : k.h / 2 + 5)}" text-anchor="middle"
      class="${orange ? 'rk-orange' : 'rk-label'}">${esc(k.label)}</text>
    ${k.sub ? `<text x="${k.x + k.w / 2}" y="${k.y + k.h - 5}" text-anchor="middle" class="rk-sub">${esc(k.sub)}</text>` : ''}
  </g>`;
}

/** Radio complète (UV-5R). `screen` = état de l'écran. */
export function radioSvg(model, screen) {
  const grille = Array.from({ length: 8 }, (_, i) =>
    `<rect x="52" y="${142 + i * 8}" width="156" height="3.5" rx="1.7" fill="#0d0d0d"/>`).join('');
  return `<svg viewBox="0 0 260 640" xmlns="http://www.w3.org/2000/svg" class="radio-svg" aria-label="${esc(model.marque)} ${esc(model.nom)}">
    <!-- Antenne -->
    <rect x="44" y="0" width="30" height="118" rx="13" fill="#1a1a1a" stroke="#333"/>
    <rect x="50" y="112" width="18" height="10" fill="#555"/>
    <!-- Lampe torche -->
    <rect x="118" y="100" width="26" height="18" rx="4" fill="#333"/>
    <circle cx="131" cy="109" r="5" fill="#ddd" class="torch"/>
    <!-- Corps -->
    <rect x="18" y="118" width="224" height="512" rx="22" fill="#1b1b1b" stroke="#3a3a3a" stroke-width="2"/>
    <!-- Haut-parleur, marque et LED d'état -->
    <rect x="44" y="134" width="172" height="74" rx="10" fill="#161616" stroke="#2c2c2c"/>
    ${grille}
    <text x="130" y="203" text-anchor="middle" class="rk-brand">${esc(model.marque.toUpperCase())}</text>
    <circle cx="224" cy="140" r="3.2" fill="#2a3a2a" stroke="#444"/>
    <!-- Écran -->
    <rect x="${LCD_BOX.x - 6}" y="${LCD_BOX.y - 6}" width="${LCD_BOX.w + 12}" height="${LCD_BOX.h + 12}" rx="10" fill="#0e0e0e" stroke="#3a3a3a"/>
    <g id="lcd-slot">${lcdNested(screen)}</g>
    ${model.keys.map(keySvg).join('')}
    <!-- Grille micro et modèle -->
    <text x="130" y="590" text-anchor="middle" class="rk-model">${esc(model.nom)}</text>
    <g id="rk-hl"></g>
  </svg>`;
}

/** Écran LCD inséré dans le dessin de la radio. */
export function lcdNested(screen) {
  return lcdSvg(screen).replace('<svg ', `<svg x="${LCD_BOX.x}" y="${LCD_BOX.y}" width="${LCD_BOX.w}" height="${LCD_BOX.h}" `);
}

/** Cadre de mise en évidence d'une touche (+ doigt et durée d'appui). */
export function highlightSvg(model, keyId, press) {
  const k = model.keys.find((x) => x.id === keyId);
  if (!k) return '';
  const pad = 5;
  const cx = k.x + k.w / 2;
  const label = press === 'long' ? 'APPUI LONG 2 s' : press === 'tourner' ? 'TOURNER ↻' : '';
  // Indication au-dessus de la touche, alignée pour rester dans le dessin
  const anchor = cx > 170 ? 'end' : cx < 90 ? 'start' : 'middle';
  const tx = anchor === 'end' ? k.x + k.w + pad : anchor === 'start' ? k.x - pad : cx;
  return `<rect x="${k.x - pad}" y="${k.y - pad}" width="${k.w + pad * 2}" height="${k.h + pad * 2}" rx="10"
      class="hl-ring ${press === 'long' ? 'hl-long' : ''}"/>
    <text x="${cx}" y="${k.y + k.h + 22}" text-anchor="middle" class="hl-finger">👆</text>
    ${label ? `<text x="${tx}" y="${k.y - pad - 4}" text-anchor="${anchor}" class="hl-label">${label}</text>` : ''}`;
}
