// Réponses rapides (§5) : message court et indépendant, adressé à l'émetteur
// du message d'origine. Code : 6-<catégorie d'origine>-<choix>, ex. 6-3-1.

/** Jeu de réponses proposé pour un message reçu (selon sa catégorie). */
export function repliesFor(arbo, category) {
  const jeux = arbo.reponses?.jeux ?? {};
  return Object.values(jeux).find((j) => j.pour.includes(category))?.choix ?? [];
}

/** Contenu du message de réponse. */
export function buildReply(arbo, original, choice) {
  const cat = arbo.reponses.categorie;
  return {
    category: cat,
    code: `${cat}-${original.category ?? 9}-${choice.code}`,
    segments: [
      { etape: 'REPONSE', code: String(choice.code), label: choice.bouton, texte: choice.texte },
    ],
    text: `${choice.texte}.`,
    replyTo: original.id,
  };
}
