// Alphabet OTAN : noms automatiques des escouades.
export const NATO = [
  'Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India',
  'Juliett', 'Kilo', 'Lima', 'Mike', 'November', 'Oscar', 'Papa', 'Quebec', 'Romeo',
  'Sierra', 'Tango', 'Uniform', 'Victor', 'Whiskey', 'X-ray', 'Yankee', 'Zulu',
];

/**
 * Renvoie `count` noms OTAN non encore utilisés (insensible à la casse).
 * @param {string[]} used noms déjà pris
 */
export function nextNatoNames(used, count) {
  const taken = new Set(used.map((n) => n.toLowerCase()));
  const free = NATO.filter((n) => !taken.has(n.toLowerCase()));
  const out = free.slice(0, count);
  // Au-delà de 26 escouades : numérotation
  for (let i = out.length; i < count; i++) out.push(`Escouade ${used.length + i + 1}`);
  return out;
}
