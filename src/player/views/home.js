// Écrans Canaux (aperçu phase 2), Docu et Urgence du joueur.
// Le fil temps réel et le composeur arrivent en phases 3 et 4.
import { $$, esc } from '../../lib/dom.js';
import { supabase } from '../../lib/supabase.js';

/** Onglets des canaux accessibles (la RLS ne renvoie que ceux de sa faction). */
export async function renderCanaux(main, player) {
  main.innerHTML = '<p class="hint">Chargement des canaux…</p>';
  const { data: channels, error } = await supabase.from('channels')
    .select('id, name, type, sort').eq('game_id', player.gameId).order('sort').order('name');
  if (error) {
    main.innerHTML = `<p class="hint">Canaux indisponibles : ${esc(error.message)}</p>`;
    return;
  }
  const tabs = [...channels, { id: 'directs', name: 'Directs' }];
  main.innerHTML = `
    <nav class="chan-tabs">${tabs.map((c, i) => `
      <button class="chan-tab ${i === 0 ? 'active' : ''}" data-chan="${c.id}">${esc(c.type === 'squad' ? `Canal ${c.name}` : c.name)}</button>`).join('')}
    </nav>
    <div class="feed">
      <div>&gt; ${esc(player.callsign)} — ${esc(player.factionName)}${player.squadName ? ` / ${esc(player.squadName)}` : ''} connecté à « ${esc(player.gameName)} ».</div>
      <div class="hint" style="color:inherit;opacity:.7">Fil de messages en temps réel : prochaine version.</div>
      <button class="btn-message" disabled>Message …</button>
    </div>`;
  $$('[data-chan]', main).forEach((b) => b.addEventListener('click', () => {
    $$('[data-chan]', main).forEach((x) => x.classList.toggle('active', x === b));
  }));
}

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

export function renderUrgence(main) {
  main.innerHTML = `
    <h1 class="screen-title" style="color:var(--urgent)">Urgence</h1>
    <p class="hint">L'envoi d'une URGENCE à l'organisation arrive avec le composeur (prochaine version).
      En attendant, en cas de problème réel : prévenez un marshal ou l'organisation par téléphone.</p>`;
}
