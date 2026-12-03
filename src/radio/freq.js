// Calculs de fréquences pour l'UV-5R (pur JS, testé) : affichage, touches à
// taper, pas nécessaire, bande, et décalage (offset) émission / réception.
// Calculs en hertz entiers pour éviter les erreurs d'arrondi.

const VHF = [136e6, 174e6];
const UHF = [400e6, 520e6];

/** « 446.00625 » ou « 446,00625 » → hertz (entier), ou NaN. */
export function toHz(text) {
  const t = String(text ?? '').trim().replace(',', '.');
  if (!/^\d{2,3}(\.\d{0,6})?$/.test(t)) return NaN;
  const [mhz, dec = ''] = t.split('.');
  return Number(mhz) * 1e6 + Number(dec.padEnd(6, '0'));
}

/** Hertz → « 446.00625 » (5 décimales). */
export const fromHz = (hz) => `${Math.floor(hz / 1e6)}.${String(hz % 1e6).padStart(6, '0').slice(0, 5)}`;

/**
 * Analyse une fréquence.
 * @returns {{ok:boolean, error?:string, hz, label, main, small, typed:string[], step, band}}
 *  main  : 7 caractères affichés (« 446.006 »)
 *  small : petits chiffres (« 25 », « 75 », « 50 » ou vide)
 *  typed : 6 chiffres à taper (3 décimales, arrondies au-dessus : la radio arrondit au pas inférieur)
 *  step  : pas de fréquence nécessaire (« 6.25K », « 5.00K » ou « 2.50K »)
 */
export function analyse(text) {
  const hz = toHz(text);
  if (Number.isNaN(hz)) return { ok: false, error: 'Format attendu : 446.00625' };
  const band = hz >= VHF[0] && hz <= VHF[1] ? 'VHF' : hz >= UHF[0] && hz <= UHF[1] ? 'UHF' : null;
  if (!band) return { ok: false, error: 'Hors des bandes de l\'UV-5R (136-174 et 400-520 MHz)' };
  const step = hz % 6250 === 0 ? '6.25K' : hz % 5000 === 0 ? '5.00K' : hz % 2500 === 0 ? '2.50K' : null;
  if (!step) return { ok: false, error: 'Fréquence hors pas (2,5 / 5 / 6,25 kHz)' };
  const khz = Math.floor(hz / 1000);
  const rest = hz % 1000; // partie sous le kHz (0, 250, 500 ou 750 Hz)
  const typedKhz = rest ? khz + 1 : khz;
  const typed = String(typedKhz).padStart(6, '0').slice(-6).split('');
  const main = `${Math.floor(khz / 1000)}.${String(khz % 1000).padStart(3, '0')}`;
  return {
    ok: true, hz, band, step, typed, main,
    small: rest ? String(rest / 10).padStart(2, '0') : '',
    label: fromHz(hz),
  };
}

/** Affichage progressif pendant la saisie (« 4------ », « 446.0-- »…). */
export function entryDisplay(digits) {
  const s = digits.join('');
  const mhz = s.slice(0, 3).padEnd(3, '-');
  if (s.length < 3) return `${s.padEnd(3, '-')}----`.slice(0, 7);
  return `${mhz}.${s.slice(3).padEnd(3, '-')}`;
}

/**
 * Décalage émission / réception (relais).
 * @returns {{ok, dir:'+'|'-'|'OFF', offsetHz, display:'00.600', typed:string[], method:'offset'|'split'}}
 *  method 'offset' : menus 25 SFT-D + 26 OFFSET (pas de 10 kHz, ≤ 69,99 MHz)
 *  method 'split'  : sinon, enregistrement RX puis TX dans le même canal
 */
export function offset(rxText, txText) {
  const rx = analyse(rxText);
  const tx = analyse(txText);
  if (!rx.ok) return { ok: false, error: `Réception : ${rx.error}` };
  if (!tx.ok) return { ok: false, error: `Émission : ${tx.error}` };
  const diff = tx.hz - rx.hz;
  const abs = Math.abs(diff);
  const dir = diff > 0 ? '+' : diff < 0 ? '-' : 'OFF';
  const method = abs % 10000 === 0 && abs <= 69.99e6 ? 'offset' : 'split';
  const khz10 = abs / 10000; // en dizaines de kHz
  const display = `${String(Math.floor(abs / 1e6)).padStart(2, '0')}.${String(Math.floor((abs % 1e6) / 1000)).padStart(3, '0')}`;
  return {
    ok: true, rx, tx, dir, offsetHz: abs, method, display,
    typed: method === 'offset' ? String(Math.round(khz10)).padStart(4, '0').concat('0').slice(-5).split('') : [],
  };
}

/** Tonalités CTCSS de l'UV-5R (50). */
export const CTCSS = [
  '67.0', '69.3', '71.9', '74.4', '77.0', '79.7', '82.5', '85.4', '88.5', '91.5', '94.8', '97.4', '100.0',
  '103.5', '107.2', '110.9', '114.8', '118.8', '123.0', '127.3', '131.8', '136.5', '141.3', '146.2', '151.4',
  '156.7', '159.8', '162.2', '165.5', '167.9', '171.3', '173.8', '177.3', '179.9', '183.5', '186.2', '189.9',
  '192.8', '196.6', '199.5', '203.5', '206.5', '210.7', '218.1', '225.7', '229.1', '233.6', '241.8', '250.3', '254.1',
];
