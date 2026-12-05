// Saisie libre : choix CLAVIER ou DICTÉE (reconnaissance vocale du navigateur, Web Speech API).
// Chrome / Edge / Safari (iOS 14.5+) : oui ; Firefox : non (le bouton Dictée est alors masqué).
// La dictée remplit le champ en direct ; le texte reste modifiable avant OK.
import { $ } from '../../lib/dom.js';

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const dicteeDispo = Boolean(Recognition);
const KEY = 'bse-saisie-mode';

let current = null; // reconnaissance en cours (une seule à la fois)

/** Arrête la dictée en cours (fermeture de la fenêtre, changement d'écran). */
export function stopDictee() {
  try { current?.abort(); } catch { /* déjà arrêtée */ }
  current = null;
}

/**
 * Ajoute au-dessus du champ les boutons ⌨ CLAVIER / 🎤 DICTÉE.
 * @param {HTMLElement} host élément où insérer les boutons (avant le champ)
 * @param {HTMLInputElement|HTMLTextAreaElement} field champ texte à remplir
 */
export function attachSaisie(host, field) {
  const bar = document.createElement('div');
  bar.className = 'saisie-modes';
  bar.innerHTML = `
    <button type="button" class="btn-choice" data-mode="clavier">⌨ CLAVIER</button>
    ${dicteeDispo ? '<button type="button" class="btn-choice" data-mode="dictee">🎤 DICTÉE</button>' : ''}
    <div class="dictee-status" hidden></div>`;
  host.before(bar);
  const status = $('.dictee-status', bar);
  const micBtn = $('[data-mode="dictee"]', bar);

  const show = (mode) => {
    bar.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('selected', b.dataset.mode === mode));
  };

  const listen = () => {
    stopDictee();
    field.blur(); // pas de clavier à l'écran pendant la dictée
    const rec = new Recognition();
    rec.lang = 'fr-FR';
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;
    const base = field.value.trim() ? `${field.value.trim()} ` : '';
    let final = '';
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t; else interim += t;
      }
      const text = `${base}${final}${interim}`.replace(/\s+/g, ' ').trimStart();
      field.value = text.slice(0, field.maxLength > 0 ? field.maxLength : 280);
    };
    let failed = false;
    rec.onerror = (e) => {
      failed = true;
      status.textContent = e.error === 'not-allowed' || e.error === 'service-not-allowed'
        ? 'Micro refusé : autorisez le micro pour ce site, ou utilisez le clavier.'
        : e.error === 'no-speech' ? 'Rien entendu : touchez 🎤 et parlez.'
          : e.error === 'network' ? 'Dictée indisponible sans réseau : utilisez le clavier.'
            : `Dictée interrompue (${e.error}).`;
    };
    rec.onend = () => {
      if (current !== rec) return;
      current = null;
      bar.classList.remove('listening');
      if (micBtn) micBtn.textContent = '🎤 DICTÉE';
      if (!failed) status.textContent = field.value ? 'Vérifiez le texte puis OK, ou 🎤 pour continuer.' : 'Touchez 🎤 et parlez.';
    };
    try {
      rec.start();
    } catch {
      status.textContent = 'Dictée impossible : utilisez le clavier.';
      return;
    }
    current = rec;
    navigator.vibrate?.(20);
    bar.classList.add('listening');
    status.hidden = false;
    status.textContent = 'Parlez… touchez ⏹ pour arrêter.';
    if (micBtn) micBtn.textContent = '⏹ ARRÊTER';
  };

  bar.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (!b) return;
    navigator.vibrate?.(10);
    localStorage.setItem(KEY, b.dataset.mode);
    show(b.dataset.mode);
    if (b.dataset.mode === 'clavier') {
      stopDictee();
      status.hidden = true;
      field.focus();
    } else if (current) {
      current.stop(); // 2e appui : arrêter
    } else listen();
  });

  // Mode mémorisé sur l'appareil (clavier par défaut) ; la dictée démarre après un appui (exigé par les navigateurs)
  const mode = dicteeDispo && localStorage.getItem(KEY) === 'dictee' ? 'dictee' : 'clavier';
  show(mode);
  if (mode === 'clavier') field.focus();
  else {
    status.hidden = false;
    status.textContent = 'Touchez 🎤 DICTÉE et parlez.';
  }
}
