// npm run check-arbo — vérifie src/data/arbo.json avant de committer.
// Échoue (code 1) si une étape dépasse 8 choix, si deux choix ont le même
// code, si une liste référencée n'existe pas ou si un parcours dépasse 8 touches.
import { readFileSync } from 'node:fs';
import { validateArbo } from '../src/engine/validate.js';

const path = new URL('../src/data/arbo.json', import.meta.url);
let arbo;
try {
  arbo = JSON.parse(readFileSync(path, 'utf8'));
} catch (err) {
  console.error(`✖ arbo.json illisible (JSON invalide ?) : ${err.message}`);
  process.exit(1);
}

const { errors, maxTouches, worst } = validateArbo(arbo);
if (errors.length) {
  console.error(`✖ arbo.json : ${errors.length} erreur(s)`);
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}
const nLists = Object.keys(arbo.listes).length;
const nSubjects = arbo.categories.reduce((n, c) => n + (c.sujets?.length ?? 0), 0);
console.log(`✓ arbo.json v${arbo.version} valide — ${arbo.categories.length} catégories, ${nSubjects} sujets, ${nLists} listes`);
console.log(`  Parcours le plus long : ${maxTouches} touches (${worst})`);
