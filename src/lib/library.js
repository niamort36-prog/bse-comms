// Vocabulaire Custom de la partie (module admin) : types, codes et branches.

/** Types d'entrées Custom. `prefix` = lettre du code (§7), `branches` = défaut. */
export const LIBRARY_TYPES = {
  lieu:     { label: 'Lieu', pluriel: 'Lieux',              prefix: 'L', branches: ['LIEU'],  exemple: 'Le Booze Bar' },
  objectif: { label: 'Objectif', pluriel: 'Objectifs',          prefix: 'B', branches: ['LIEU'],  exemple: 'OBJ ALPHA – Le pont' },
  vip:      { label: 'VIP / Personnage', pluriel: 'VIP / Personnages',  prefix: 'V', branches: ['VIP'],   exemple: 'Le Colonel' },
  objet:    { label: 'Objet', pluriel: 'Objets',             prefix: 'O', branches: ['OBJET'], exemple: 'Valise nucléaire' },
};

/**
 * Branches de l'arborescence où une entrée Custom peut être injectée.
 * Chaque id correspond à une liste « dynamique » de arbo.json (phase 4).
 */
export const LIBRARY_BRANCHES = [
  { id: 'LIEU',  label: 'Étapes LIEU (localisation)' },
  { id: 'VIP',   label: 'RENS / PERSONNAGE et ORDRE / VIP' },
  { id: 'OBJET', label: 'RENS / MATÉRIEL et REQUÊTE / RESSOURCES' },
];

/** Code d'une entrée Custom, ex. { type: 'lieu', num: 3 } → « L03 ». */
export function libraryCode(entry) {
  return LIBRARY_TYPES[entry.type].prefix + String(entry.num).padStart(2, '0');
}
