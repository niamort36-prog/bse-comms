// Point d'entrée de la page ADMIN (admin.html).
import '../styles/theme.css';
import { sidebarHtml } from '../lib/icons.js';
import { renderHello } from '../lib/hello.js';

// Barre latérale admin : même style que le joueur + Custom (vocabulaire de la partie).
document.getElementById('sidebar').innerHTML = sidebarHtml([
  { id: 'canaux', label: 'Canaux', icon: 'canaux' },
  { id: 'custom', label: 'Custom', icon: 'custom' },
  { id: 'reglages', label: 'Réglages', icon: 'reglages' },
  { id: 'docu', label: 'Docu', icon: 'docu' },
  { id: 'urgence', label: 'Urgence', icon: 'urgence', cls: 'urgence' },
]);

renderHello(document.getElementById('main'), 'Admin');
