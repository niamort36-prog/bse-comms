// Écran Docu du joueur.

export function renderDocu(main) {
  main.innerHTML = `
    <h1 class="screen-title">Docu</h1>
    <!-- Guide complet : fonctionnement, utilisation, arborescence de tous les messages, FAQ -->
    <a class="btn-choice guide-link radio-link" href="#/radio">
      📻 RÉGLAGES RADIO<small>Choisir sa radio et l'action : animation touche par touche</small></a>
    <a class="btn-choice guide-link radio-link guide-radio-link" href="#/guide-radio">
      📡 GUIDE RADIO<small>Fréquences PMR446 · réglages expliqués · porter la radio · ligne de vue · procédure</small></a>
    <a class="btn-choice guide-link radio-link portee-link" href="#/portee">
      🗺️ CARTE DE PORTÉE<small>GPS ou point sur la carte · radio · puissance : zone couverte (relief, forêts, villes)</small></a>
    <a class="btn-choice guide-link" href="${import.meta.env.BASE_URL}BSE_COMMS_Guide.pdf" target="_blank" rel="noopener">
      📄 GUIDE COMPLET (PDF)<small>Utilisation · arborescence de tous les messages · FAQ</small></a>
    <div style="font-size:20px;line-height:1.5">
      <p><strong>CANAUX</strong> : lire les messages de vos canaux ; bouton jaune « Message… » pour écrire sur le canal affiché.</p>
      <p><strong>COMPOSER</strong> : touchez les gros boutons étape par étape (6 à 8 touches).
        <span style="color:var(--act-manual)">Saisie = texte libre</span> ·
        Ignorer = passer l'étape ·
        <span style="color:var(--act-back)">Retour</span> ·
        <span style="color:var(--act-cancel)">Annuler</span> ·
        <span style="color:var(--act-ok)">Valider</span>.</p>
      <p><strong>CATÉGORIES</strong> : 1 SITREP (je suis) · 2 RENS (je vois) · 3 ORDRE (fais ceci) · 4 REQUÊTE (je demande). Texte libre : bouton Saisie. Urgence réelle : triangle rouge.</p>
      <p><strong>URGENCE</strong> : triangle rouge, toujours visible. Réservé aux problèmes réels (blessé, danger, joueur perdu) : diffusé à TOUTE la partie (toutes factions + ORGA).</p>
    </div>`;
}
