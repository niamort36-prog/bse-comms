// Point d'entrée de la page ADMIN (admin.html) : connexion + routeur par hash.
//   #/                     liste des parties
//   #/game/<id>/<onglet>   partie (onglets : partie, factions, custom, qr)
//   #/reglages  #/docu  #/supervision
import '../styles/theme.css';
import '../styles/admin.css';
import '../styles/medic.css'; // habillage BSE MEDICAL (thème sombre)
import { sidebarHtml } from '../lib/icons.js';
import { supabase, supabaseConfigured } from '../lib/supabase.js';
import { applyTheme } from '../lib/settings.js';
import { $, $$ } from '../lib/dom.js';
import { auth } from './api.js';
import { renderLogin } from './views/login.js';
import { renderGames } from './views/games.js';
import { renderGame } from './views/game.js';
import { renderSettings, renderDocu, renderSupervision } from './views/misc.js';

applyTheme();

const main = $('#main');
const LAST_GAME = 'bse.admin.lastGame';

// Barre latérale admin : même style que le joueur + Custom.
$('#sidebar').innerHTML = sidebarHtml([
  { id: 'canaux', label: 'Canaux', icon: 'canaux' },
  { id: 'custom', label: 'Custom', icon: 'custom' },
  { id: 'reglages', label: 'Réglages', icon: 'reglages' },
  { id: 'docu', label: 'Docu', icon: 'docu' },
  { id: 'urgence', label: 'Urgence', icon: 'urgence', cls: 'urgence' },
]);

$('#sidebar').addEventListener('click', (e) => {
  const nav = e.target.closest('[data-nav]')?.dataset.nav;
  if (!nav) return;
  const game = localStorage.getItem(LAST_GAME);
  const routes = {
    canaux: game ? `#/game/${game}/factions` : '#/',
    custom: game ? `#/game/${game}/custom` : '#/',
    reglages: '#/reglages',
    docu: '#/docu',
    urgence: game ? `#/game/${game}/supervision` : '#/supervision',
  };
  location.hash = routes[nav];
});

/** Affiche la vue correspondant au hash courant. */
async function route() {
  if (!supabaseConfigured) {
    main.innerHTML = '<h1>Configuration manquante</h1><p>Variables VITE_SUPABASE_* absentes.</p>';
    return;
  }
  const session = await auth.session();
  if (!session || session.user.is_anonymous) {
    renderLogin(main, route);
    return;
  }

  const parts = location.hash.replace(/^#\/?/, '').split('/');
  let active = 'canaux';
  if (parts[0] === 'game' && parts[1]) {
    localStorage.setItem(LAST_GAME, parts[1]);
    const tab = parts[2] || 'partie';
    active = tab === 'custom' ? 'custom' : tab === 'supervision' ? 'urgence' : 'canaux';
    await renderGame(main, parts[1], tab);
  } else if (parts[0] === 'reglages') {
    active = 'reglages';
    renderSettings(main, session);
  } else if (parts[0] === 'docu') {
    active = 'docu';
    renderDocu(main);
  } else if (parts[0] === 'supervision') {
    active = 'urgence';
    renderSupervision(main);
  } else {
    await renderGames(main);
  }
  $$('#sidebar [data-nav]').forEach((b) => b.classList.toggle('active', b.dataset.nav === active));
}

window.addEventListener('hashchange', route);
supabase?.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') route();
});
route();

