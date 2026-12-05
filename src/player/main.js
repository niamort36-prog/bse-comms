// Point d'entrée de la page JOUEUR (index.html) : session + routeur par hash.
//   #/join?code=XXXX   inscription via l'URL du QR (on saute le scan)
//   #/scan             scan du QR / saisie du code
//   #/canaux  #/reglages  #/docu  #/urgence
import '../styles/theme.css';
import '../styles/player.css';
import '../styles/medic.css'; // habillage BSE MEDICAL (thème sombre)
import { sidebarHtml } from '../lib/icons.js';
import { supabaseConfigured } from '../lib/supabase.js';
import { applyTheme, getSettings, setSetting } from '../lib/settings.js';
import { linkStatus, onLinkChange } from '../lib/link.js';
import { setWakeLock } from '../lib/wakelock.js';
import { $, $$, esc } from '../lib/dom.js';
import { getPlayer, verifyPlayer, leaveGame } from './session.js';
import { renderScan, stopScan } from './views/scan.js';
import { renderJoin } from './views/join.js';
import { renderSettings } from './views/settings.js';
import { renderDocu } from './views/home.js';
import { renderRadio } from './views/radio.js';
import { renderComposer } from './views/composer.js';
import { stopBoussole } from './widgets/boussole.js';
import { stopDictee } from './widgets/dictee.js';
import { getStore } from './store.js';
import { watchIncoming } from './incoming.js';
import { onSpeaking, stopSpeaking } from './speech.js';
import { renderCanaux, setActiveTab } from './views/canaux.js';
import { syncPush } from './push.js';

applyTheme();
setWakeLock(getSettings().wakeLock);

const main = $('#main');
const sidebar = $('#sidebar');

// Barre latérale joueur : pas de bouton Chat ni Custom (cf. spec §4).
sidebar.innerHTML = '<button class="side-toggle" id="side-toggle"></button>' + sidebarHtml([
  { id: 'canaux', label: 'Canaux', icon: 'canaux' },
  { id: 'reglages', label: 'Réglages', icon: 'reglages' },
  { id: 'docu', label: 'Docu', icon: 'docu' },
  { id: 'urgence', label: 'Urgence', icon: 'urgence', cls: 'urgence' },
]) + '<div class="link-indicator" id="link"></div>';

/** Barre latérale réduite / dépliée (mémorisé sur l'appareil). Urgence et liaison restent visibles. */
function drawSide() {
  const mini = getSettings().sideMini;
  sidebar.closest('.app').classList.toggle('side-mini', mini);
  const t = $('#side-toggle');
  t.textContent = mini ? '»' : '«';
  t.setAttribute('aria-label', mini ? 'Déplier le menu' : 'Réduire le menu');
  t.title = t.getAttribute('aria-label');
}
drawSide();
$('#side-toggle').addEventListener('click', () => {
  navigator.vibrate?.(15);
  setSetting('sideMini', !getSettings().sideMini);
  drawSide();
});

/** Met à jour l'indicateur de liaison (vert / orange / rouge). */
function drawLink(s = linkStatus()) {
  const el = $('#link');
  el.className = `link-indicator link-${s.level}`;
  el.title = s.detail;
  el.innerHTML = `<span class="link-dot"></span>${s.mode === 'lora' ? 'LoRa' : '4G/5G'}<br>${esc(s.label)}`;
}
onLinkChange(drawLink);
drawLink();

sidebar.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-nav]')?.dataset.nav;
  if (nav) {
    navigator.vibrate?.(15); // retour haptique court
    // Ferme toute fenêtre ouverte (saisie libre, réponses rapides, menu d'un onglet)
    document.querySelectorAll('.modal-overlay').forEach((m) => m.remove());
    // Même écran (ex. Canaux pendant une conversation directe) : on ré-affiche quand même
    if (location.hash === `#/${nav}`) route();
    else location.hash = `#/${nav}`;
  }
});

/** Analyse le hash : { name, params } */
function parseHash() {
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  return { name: path || '', params: new URLSearchParams(query || '') };
}

let synced = false;
let checked = false; // vérification serveur de la session faite une fois par lancement

async function route() {
  stopScan();
  stopBoussole(); // quitte proprement l'étape boussole du composeur
  stopDictee(); // et une dictée en cours
  if (!supabaseConfigured) {
    main.innerHTML = '<h1 class="screen-title">Configuration manquante</h1>';
    return;
  }
  const { name, params } = parseHash();
  let player = getPlayer();

  // Ouverture via l'URL du QR : inscription directe (même si une session existe)
  if (name === 'join' && params.get('code')) {
    return highlight(null, renderJoin(main, params.get('code').toUpperCase(), onJoined));
  }
  // Docu (guide PDF, réglages radio) : accessible sans avoir rejoint de partie
  const docuViews = {
    docu: () => renderDocu(main),
    radio: () => renderRadio(main),
    portee: () => import('./views/portee.js').then((m) => m.renderPortee(main)), // carte chargée à la demande
    'guide-radio': () => import('./views/guideRadio.js').then((m) => m.renderGuideRadio(main)),
  };
  if (!player && docuViews[name]) return highlight('docu', docuViews[name]());
  if (!player) {
    return highlight(null, renderScan(main));
  }
  if (!checked) {
    checked = true;
    const state = await verifyPlayer(player);
    if (state === 'gone') {
      await leaveGame();
      main.innerHTML = `<h1 class="screen-title">Session terminée</h1>
        <p class="hint">Vous avez été retiré de la partie, ou elle n'existe plus.</p>
        <button class="btn-choice" id="rescan">Scanner un QR code</button>`;
      $('#rescan', main).addEventListener('click', () => { location.hash = '#/scan'; route(); });
      return;
    }
  }
  player = getPlayer();
  if (!synced) { synced = true; syncPush(player); } // abonnement push à jour (joueur, réglages)
  // Ouverture depuis une notification : onglet du message
  if (name === 'canaux' && params.get('conv')) {
    setActiveTab(params.get('conv'));
    history.replaceState(null, '', '#/canaux');
  }
  watchIncoming(getStore(player)); // alertes et lecture vocale sur tous les écrans
  const views = {
    canaux: () => renderCanaux(main, player),
    reglages: () => renderSettings(main, player, onLeft),
    ...docuViews,
    composer: () => renderComposer(main, player),
    urgence: () => renderComposer(main, player, { urgence: true }),
  };
  const view = views[name] ? name : 'canaux';
  highlight(view === 'composer' ? 'canaux' : ['radio', 'portee', 'guide-radio'].includes(view) ? 'docu' : view, views[view]());
}

function highlight(active) {
  $$('#sidebar [data-nav]').forEach((b) => b.classList.toggle('active', b.dataset.nav === active));
}

function onJoined() {
  location.hash = '#/canaux';
}

function onLeft() {
  location.hash = '#/scan';
  route();
}

// Bouton « Stop » visible pendant la lecture vocale
const stopBtn = document.createElement('button');
stopBtn.className = 'tts-stop';
stopBtn.textContent = '■ STOP VOIX';
stopBtn.hidden = true;
stopBtn.addEventListener('click', stopSpeaking);
document.body.append(stopBtn);
onSpeaking((on) => { stopBtn.hidden = !on; });

window.addEventListener('hashchange', route);
route();

// PWA : enregistrement du service worker (production uniquement)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
}
