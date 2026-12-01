// Écran Docu du joueur.

export function renderDocu(main) {
  main.innerHTML = `
    <h1 class="screen-title">Docu</h1>
    <div style="font-size:20px;line-height:1.5">
      <p><strong>CANAUX</strong> : lire les messages de vos canaux ; bouton jaune « Message… » pour écrire sur le canal affiché.</p>
      <p><strong>COMPOSER</strong> : touchez les gros boutons étape par étape (6 à 8 touches).
        <span style="color:var(--act-manual)">9 = saisie libre</span> ·
        0 = ignorer l'étape ·
        <span style="color:var(--act-back)">Retour</span> ·
        <span style="color:var(--act-cancel)">Annuler</span> ·
        <span style="color:var(--act-ok)">Valider</span>.</p>
      <p><strong>CATÉGORIES</strong> : 1 SITREP (je suis) · 2 RENS (je vois) · 3 ORDRE (fais ceci) · 4 REQUÊTE (je demande) · 5 URGENCE (sécurité réelle, HRP) · 9 CUSTOM (texte libre).</p>
      <p><strong>URGENCE</strong> : triangle rouge, toujours visible. Réservé aux problèmes réels (blessé, danger, joueur perdu) : prévient l'organisation.</p>
    </div>`;
}
