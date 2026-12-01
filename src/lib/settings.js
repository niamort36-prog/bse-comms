// Réglages locaux (localStorage), partagés entre pages joueur et admin.
const KEY = 'bse.settings';

const DEFAULTS = { theme: 'dark' };

export function getSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function setSetting(name, value) {
  const s = getSettings();
  s[name] = value;
  localStorage.setItem(KEY, JSON.stringify(s));
  if (name === 'theme') applyTheme();
}

/** Applique le thème mémorisé (dark | light | night) sur <html>. */
export function applyTheme() {
  document.documentElement.dataset.theme = getSettings().theme;
}
