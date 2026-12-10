// Icônes SVG inline (légères, héritent de currentColor) pour la barre latérale.
export const icons = {
  canaux: `<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="4" r="2.2"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0v1h-5z"/><path d="M12 10v2M5 12h14M5 12v2M12 12v2M19 12v2" stroke="currentColor" stroke-width="1" fill="none"/><circle cx="5" cy="16" r="2"/><circle cx="12" cy="16" r="2"/><circle cx="19" cy="16" r="2"/><path d="M2.5 21a2.5 2.5 0 0 1 5 0v1h-5zM9.5 21a2.5 2.5 0 0 1 5 0v1h-5zM16.5 21a2.5 2.5 0 0 1 5 0v1h-5z"/></svg>`,
  custom: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 1 5 14h6l-1 9 8-13h-6z"/></svg>`,
  reglages: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="3.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"/><circle cx="12" cy="12" r="7"/></svg>`,
  docu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 5c3-1 7-1 10 1v15c-3-2-7-2-10-1zM22 5c-3-1-7-1-10 1v15c3-2 7-2 10-1z"/></svg>`,
  urgence: `<svg viewBox="0 0 24 24"><path d="M12 2 1 21h22z" fill="currentColor"/><path d="M12 9v6M12 17v2" stroke="#fff" stroke-width="2.2"/></svg>`,
};

/**
 * Construit le HTML de la barre latérale.
 * @param {Array<{id:string,label:string,icon:string,cls?:string}>} items
 */
export function sidebarHtml(items, base = import.meta.env.BASE_URL) {
  const buttons = items
    .map((i) => `<button data-nav="${i.id}" class="${i.cls || ''}" aria-label="${i.label}">${icons[i.icon]}<span>${i.label}</span></button>`)
    .join('');
  // logo.png = vrai logo Bravo Sierra ; repli sur logo.svg (provisoire) s'il manque.
  return `<a class="logo-link" href="https://bravosierraevents.com/" target="_blank" rel="noopener" title="Site Bravo Sierra Events">`
    + `<img class="logo" src="${base}logo.png" onerror="this.onerror=null;this.src='${base}logo.svg'" alt="Bravo Sierra Events"></a>${buttons}`;
}
