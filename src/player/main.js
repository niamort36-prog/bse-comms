// Point d'entrée de la page JOUEUR (index.html).
import '../styles/theme.css';
import { sidebarHtml } from '../lib/icons.js';
import { renderHello } from '../lib/hello.js';

// Barre latérale joueur : pas de bouton Chat ni Custom (cf. spec §4).
document.getElementById('sidebar').innerHTML = sidebarHtml([
  { id: 'canaux', label: 'Canaux', icon: 'canaux' },
  { id: 'reglages', label: 'Réglages', icon: 'reglages' },
  { id: 'docu', label: 'Docu', icon: 'docu' },
  { id: 'urgence', label: 'Urgence', icon: 'urgence', cls: 'urgence' },
]);

renderHello(document.getElementById('main'), 'Joueur');
