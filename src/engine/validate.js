// Vérification de arbo.json (utilisée par `npm run check-arbo` et les tests).
// Règles : ≤ 8 choix par étape, codes 1..8 uniques, listes référencées
// existantes, types connus, et aucun parcours standard > 8 touches.
import { MAX_CHOICES, MAX_TOUCHES } from './composer.js';

const TYPES = ['choix', 'molette', 'boussole', 'grille', 'jauge', 'direction', 'heure'];

/** @returns {{errors: string[], maxTouches: number, worst: string}} */
export function validateArbo(arbo) {
  const errors = [];

  function checkChoices(where, choix = []) {
    if (choix.length > MAX_CHOICES) errors.push(`${where} : ${choix.length} choix (max ${MAX_CHOICES})`);
    const seen = new Set();
    for (const c of choix) {
      if (!Number.isInteger(c.code) || c.code < 1 || c.code > 8) errors.push(`${where} : code invalide ${c.code} (1 à 8)`);
      if (seen.has(c.code)) errors.push(`${where} : code ${c.code} en double`);
      seen.add(c.code);
      if (!c.bouton) errors.push(`${where} : choix ${c.code} sans « bouton »`);
      if (c.suite) checkSuite(`${where} / ${c.bouton}`, c.suite);
    }
  }

  function checkSuite(where, suite) {
    if (!Array.isArray(suite)) return errors.push(`${where} : « suite » doit être une liste`);
    for (const e of suite) {
      const name = typeof e === 'string' ? e : e?.liste;
      if (!arbo.listes[name]) errors.push(`${where} : liste « ${name} » inexistante`);
    }
  }

  // Listes de précision
  for (const [id, l] of Object.entries(arbo.listes)) {
    const type = l.type ?? 'choix';
    if (!TYPES.includes(type)) errors.push(`Liste ${id} : type inconnu « ${type} »`);
    if (type === 'molette' || type === 'jauge') {
      for (const k of ['min', 'max', 'defaut']) if (typeof l[k] !== 'number') errors.push(`Liste ${id} : « ${k} » manquant`);
      if (l.min > l.max) errors.push(`Liste ${id} : min > max`);
    }
    checkChoices(`Liste ${id}`, l.choix);
  }

  // Catégories, sujets, choix
  const catCodes = new Set();
  for (const c of arbo.categories) {
    if (catCodes.has(c.code)) errors.push(`Catégorie ${c.bouton} : code ${c.code} en double`);
    catCodes.add(c.code);
    if (c.libre) continue;
    if (c.sujets) {
      checkChoices(`${c.bouton} (sujets)`, c.sujets.map(({ code, bouton }) => ({ code, bouton })));
      for (const s of c.sujets) {
        checkChoices(`${c.bouton} / ${s.bouton}`, s.choix);
        if (s.suite) checkSuite(`${c.bouton} / ${s.bouton}`, s.suite);
      }
    } else {
      checkChoices(c.bouton, c.choix);
      if (c.suite) checkSuite(c.bouton, c.suite);
    }
  }
  if (arbo.categories.length > 9) errors.push('Étape 1 : trop de catégories');

  // Réponses rapides : un jeu de choix par famille de catégories
  for (const [id, jeu] of Object.entries(arbo.reponses?.jeux ?? {})) {
    checkChoices(`Réponses ${id}`, jeu.choix);
  }

  // Parcours le plus long (seulement si la structure est saine)
  let maxTouches = 0;
  let worst = '';
  if (!errors.length) {
    const norm = (e) => (typeof e === 'string' ? { liste: e } : e);
    // Coût maximal d'une file de listes : chaque étape = 1 touche, une grille = 2
    const queueCost = (queue) => {
      if (!queue.length) return { n: 0, p: [] };
      const [head, ...rest] = queue;
      const def = arbo.listes[head.liste];
      const options = [{ n: def.type === 'grille' ? 2 : 1, suite: [], label: head.liste }]; // ignorer / saisie libre / dynamique / molette / boussole
      for (const ch of def.choix ?? []) {
        options.push({ n: ch.grille ? 2 : 1, suite: (ch.suite ?? []).map(norm), remplace: ch.remplace, label: `${head.liste}:${ch.bouton}` });
      }
      let best = { n: -1, p: [] };
      for (const o of options) {
        const r = queueCost([...o.suite, ...(o.remplace ? [] : rest)]);
        if (o.n + r.n > best.n) best = { n: o.n + r.n, p: [o.label, ...r.p] };
      }
      return best;
    };
    for (const c of arbo.categories) {
      if (c.libre) continue;
      const holders = c.sujets ?? [c];
      for (const h of holders) {
        const base = c.sujets ? 3 : 2; // catégorie (+ sujet) + information
        const infos = [...(h.choix ?? []), { suite: undefined, bouton: '(libre / ignoré)' }];
        for (const ch of infos) {
          const r = queueCost((ch.suite ?? h.suite ?? []).map(norm));
          if (base + r.n > maxTouches) {
            maxTouches = base + r.n;
            worst = [c.bouton, c.sujets ? h.bouton : null, ch.bouton, ...r.p].filter(Boolean).join(' → ');
          }
        }
      }
    }
    if (maxTouches > MAX_TOUCHES) errors.push(`Parcours de ${maxTouches} touches (max ${MAX_TOUCHES}) : ${worst}`);
  }
  return { errors, maxTouches, worst };
}
