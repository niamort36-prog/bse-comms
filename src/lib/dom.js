// Petits utilitaires d'interface partagés (sans framework).

/** Échappe une chaîne avant insertion dans du HTML (protection XSS). */
export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Raccourci querySelector / querySelectorAll. */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Message temporaire en bas d'écran. type : 'ok' | 'error' */
export function toast(message, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  document.body.append(el);
  setTimeout(() => el.remove(), type === 'error' ? 6000 : 2500);
}

/**
 * Exécute une action asynchrone en affichant l'erreur éventuelle.
 * Renvoie le résultat, ou undefined en cas d'erreur.
 */
export async function attempt(fn, okMessage) {
  try {
    const result = await fn();
    if (okMessage) toast(okMessage);
    return result;
  } catch (err) {
    console.error(err);
    toast(err.message || String(err), 'error');
    return undefined;
  }
}

/**
 * Fenêtre modale simple. `body` est du HTML ; `onMount(root, close)` permet
 * de brancher les événements. Renvoie une fonction de fermeture.
 */
export function modal(title, body, onMount) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-head"><h2>${esc(title)}</h2><button class="btn-icon" data-close>✖</button></div>
      <div class="modal-body">${body}</div>
    </div>`;
  const close = () => overlay.remove();
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('[data-close]')) close();
  });
  document.body.append(overlay);
  onMount?.(overlay, close);
  return close;
}

/** Lit les champs nommés d'un formulaire en objet (checkbox → booléen). */
export function formData(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') {
      if (el.dataset.multi) (out[el.name] ||= []).push(...(el.checked ? [el.value] : []));
      else out[el.name] = el.checked;
    } else out[el.name] = el.value.trim();
  }
  return out;
}
