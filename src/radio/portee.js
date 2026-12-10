// Portée théorique d'une radio portative (Docu → CARTE DE PORTÉE). À titre indicatif :
//   - affaiblissement de base = max(espace libre, sol plan à 2 rayons) avec hauteurs effectives : antenne
//     (debout, à genoux, couché…) + avantage de relief, combinée à la hauteur minimale due à l'onde de sol
//     en polarisation verticale (Bullington 1957, constantes du sol UIT-R P.527) ;
//   - diffraction par le relief ET par les arbres / bâtiments du milieu du trajet : Bullington (arête
//     équivalente, J(ν) UIT-R P.526), courbure terrestre k = 4/3 ; obstacles placés à leur vraie hauteur
//     (LiDAR HD IGN) comme dans UIT-R P.1812 ;
//   - végétation / bâti : un massif au milieu du trajet est traversé (dB/m) OU survolé (diffraction), le plus
//     favorable l'emporte ; un poste DANS la forêt subit une perte saturante (UIT-R P.833, Am par extrémité) ;
//   - bruit radioélectrique ambiant (UIT-R P.372) : surtout en VHF, plus fort en ville ;
//   - seuils TIA TSB-88 : « limite » = 12 dB SINAD immobile ; « fiable » = DAQ 3 en déplacement (+16 dB).
// Bilan : P émise + gains d'antenne − pertes du corps − affaiblissement ≥ sensibilité (+ marge).

/**
 * Caractéristiques des radios du Docu, par bande : puissance RÉELLE en W (mesures publiées quand elles
 * existent, sinon annonce constructeur réduite d'environ 1/3, les annonces chinoises étant optimistes)
 * et sensibilité UTILE en dBm (voix compréhensible ≈ 20 dB SINAD, environ 6 dB au-dessus des 12 dB SINAD
 * des fiches techniques).
 */
export const SPECS = {
  // ARRL / VA6LM : 4,3 / 1,6 W en VHF, 3,0 / 1,0 W en UHF ; 0,14 µV à 12 dB SINAD
  uv5r: { vhf: { High: 4.3, Low: 1.6 }, uhf: { High: 3, Low: 1 }, sens: -118 },
  // Annoncé « 10 W » (5 / 10 W), 3 niveaux H / M / L ; aucune mesure publiée du modèle de base
  // (UV-25 Plus mesuré à 12 W en VHF par un vendeur) : ≈ 2/3 de l'annonce ; 0,25 µV à 12 dB SINAD
  // Manuel UV-82 : 5 / 1 W ; même étage que l'UV-5R (mesures UV-82 « HP » 8 W : 6-7 W), 0,2 µV
  uv82: { vhf: { High: 4.5, Low: 1.5 }, uhf: { High: 3.5, Low: 1 }, sens: -118 },
  uv25: { vhf: { HIGH: 7, MIDDLE: 3.5, LOW: 1 }, uhf: { HIGH: 6, MIDDLE: 3, LOW: 1 }, sens: -116 },
  // Annoncé 10 / 4 / 1 W ; mesuré (miklor) ≈ 7,6 / 4,7 / 3,1 W VHF, 7,1 / 4,5 / 3,0 W UHF
  dm32: { vhf: { High: 7.6, Middle: 4.7, Low: 3.1 }, uhf: { High: 7.1, Middle: 4.5, Low: 3 }, sens: -117 },
  // Annoncé 10-15 W ; mesuré 6 à 7 W en haute, 5 W moyenne (spartanat), 1 W basse
  ar152: { vhf: { High: 6.5, Middle: 5, Low: 1 }, uhf: { High: 6.5, Middle: 5, Low: 1 }, sens: -117 },
  // Annoncé 10 (« 15 ») / 5 / 1 W, aucune mesure publiée : ≈ 2/3 de l'annonce
  prc152: { vhf: { HIGH: 6.5, MID: 3.5, LOW: 1 }, uhf: { HIGH: 6.5, MID: 3.5, LOW: 1 }, sens: -117 },
  // Notice TCA-148 : 0,1 / 0,5 / 2 / 3 / 5 W, 0,2 µV (VHF) / 0,25 µV (UHF) ; aucune mesure publiée : ≈ 2/3 de l'annonce
  prc148: { vhf: { '5W': 3.5, '3W': 2.2, '2W': 1.4, '0.5W': 0.4, '0.1W': 0.08 }, uhf: { '5W': 3.3, '3W': 2, '2W': 1.3, '0.5W': 0.35, '0.1W': 0.07 }, sens: -116 },
  // Annoncé 5-20 W, aucune mesure publiée : ≈ 2/3 de l'annonce
  // Notice TRI : 10 / 5 / 1 W, 0,2 µV à 12 dB SINAD ; aucune mesure publiée : ≈ 2/3 de l'annonce
  prc148tri: { vhf: { HIGH: 6.5, MIDDLE: 3.5, LOW: 1 }, uhf: { HIGH: 6.5, MIDDLE: 3.5, LOW: 1 }, sens: -117 },
  // Notice TRI PRC-152 : 10 / 5 / 1 W, 0,2 µV à 12 dB SINAD ; aucune mesure publiée : ≈ 2/3 de l'annonce
  prc152tri: { vhf: { HIGH: 6.5, MOD: 3.5, LOW: 1 }, uhf: { HIGH: 6.5, MOD: 3.5, LOW: 1 }, sens: -117 },
  // Guide FCS : 0,7 à 4,5 W (2 niveaux), -120 dBm annoncés
  fcs152: { vhf: { HIGH: 4.5, LOW: 0.7 }, uhf: { HIGH: 4, LOW: 0.7 }, sens: -117 },
  prc117: { vhf: { HIGH: 13, LOW: 3.5 }, uhf: { HIGH: 13, LOW: 3.5 }, sens: -117 },
  // Annoncé 10 / 5 / 1 W VHF, 8 / 4 / 1 W UHF ; mesuré ≈ 8,2 / 3,5 / 1 W ; −116 dBm à 20 dB SINAD
  hd1: { vhf: { High: 8.2, Middle: 3.5, Low: 1 }, uhf: { High: 8, Middle: 3.5, Low: 1 }, sens: -116 },
  hd2: { vhf: { High: 5, Middle: 2.5, Low: 1 }, uhf: { High: 5, Middle: 2.5, Low: 1 }, sens: -121 },
};

/** Puissance réelle (W) d'un niveau sur la bande utilisée. */
export function watts(id, niveau, mhz) {
  return SPECS[id][mhz >= 300 ? 'uhf' : 'vhf'][niveau];
}

/** Niveaux de puissance d'une radio. */
export const niveaux = (id) => Object.keys(SPECS[id].vhf);

export const HAUTEUR = 1.65; // m, hauteur d'antenne moyenne (debout, radio sur le gilet)
/** Position du joueur → hauteur de l'antenne (m). */
export const POSITIONS = {
  debout: { nom: 'Debout', h: 1.65 },
  genou: { nom: 'À genoux', h: 1.0 },
  couche: { nom: 'Couché', h: 0.4 },
  haut: { nom: 'En hauteur', h: 4 }, // étage, mirador, toit
};
const R_TERRE = 6371000;
const K = 4 / 3;
// TIA TSB-88 (FM analogique 12,5 kHz) : 12 dB SINAD = C/N 7 dB à l'arrêt ; DAQ 3,0 (« compris sans effort
// notable ») en déplacement (évanouissements) = C/N 23 dB, soit 16 dB de plus que la sensibilité.
export const MARGE = 16;
// Les sensibilités du catalogue (SPECS.sens) sont « utiles » (≈ 20 dB SINAD) : 12 dB SINAD = sens − 6 dB.
export const SINAD_UTILE = 6;

/**
 * Antennes (gain RÉEL sur un portatif tenu / porté, en dBi). Les gains annoncés (2,15 à 5 dBi) supposent
 * un plan de sol idéal : sur un portatif, une antenne courte perd beaucoup, surtout en VHF.
 * Recalé sur les mesures comparatives KM4FMK (UV-5R : antenne d'origine, V85, NA-701, NA-771, émission + réception,
 * 146 / 446 MHz) ; autres modèles d'après W9MDB / miklor, eHam et la longueur électrique. Gain net d'un UV-5R d'origine
 * porté au gilet (antenne + corps) : ≈ −14,5 dBi VHF / −11 dBi UHF, dans la fourchette publiée pour un portatif à la
 * ceinture (−15 à −20 dBd VHF, −10 à −13 dBd UHF).
 * cm = longueur ; au-delà de 70 cm l'antenne dépasse l'épaule, le corps la masque moins.
 */
export const ANTENNES = [
  { id: 'origine', nom: 'Antenne d’origine de la radio' },
  { id: 'rhd701', nom: 'Retevis RHD-701 (20 cm)', cm: 20, vhf: -4.5, uhf: -3, annonce: '2 dBi' },
  { id: 'na701', nom: 'Nagoya NA-701 (20 cm)', cm: 20, vhf: -4.5, uhf: -3, annonce: '2,15 dBi' },
  { id: 'rhd771', nom: 'Retevis RHD-771 (37 cm)', cm: 37, vhf: -2.5, uhf: -0.5, annonce: '2,15 dBi' },
  { id: 'ar771', nom: 'Abbree AR-771 (39 cm)', cm: 39, vhf: -2.5, uhf: -0.5, annonce: '2,15 dBi' },
  { id: 'na771', nom: 'Nagoya NA-771 (39 cm)', cm: 39, vhf: -2, uhf: 0, annonce: '2,15-3 dBi' },
  { id: 'srh77ca', nom: 'Diamond SRH77CA (40 cm)', cm: 40, vhf: -2.5, uhf: 0, annonce: '+6 dB / origine' },
  { id: 'sma24', nom: 'Comet SMA-24 (40 cm)', cm: 40, vhf: -2, uhf: 0.5, annonce: '2,1 / 3,5 dBi' },
  { id: 'abbree48', nom: 'Abbree tactique repliable 48 cm', cm: 48, vhf: -1.5, uhf: 0, annonce: '2,15 dBi' },
  { id: 'stick', nom: 'Signal Stuff Signal Stick (48 cm)', cm: 48, vhf: -1.5, uhf: 0, annonce: '—' },
  { id: 'abbree72', nom: 'Abbree tactique repliable 72 cm', cm: 72, vhf: -0.5, uhf: 0.5, annonce: '3 dBi' },
  { id: 'abbree88', nom: 'Abbree tactique repliable 88 cm', cm: 88, vhf: 0, uhf: 1, annonce: '3,4 dBi' },
  { id: 'abbree108', nom: 'Abbree tactique 108 cm (42,5")', cm: 108, vhf: 0.5, uhf: 1.5, annonce: '5 dBi' },
];

/** Antenne fournie avec chaque radio (gain réel estimé, dBi). */
const ORIGINE = {
  uv5r: { cm: 12, vhf: -9.5, uhf: -5 }, // « boudin » court (KM4FMK : −7,5 / −4,7 dB sous la NA-771)
  uv82: { cm: 17, vhf: -6, uhf: -1.5 }, // V85 (KM4FMK : −3,7 / −1,2 dB sous la NA-771)
  uv25: { cm: 17, vhf: -6.5, uhf: -2 }, // antenne courte d'origine
  dm32: { cm: 17, vhf: -6.5, uhf: -2 },
  ar152: { cm: 48, vhf: -1.5, uhf: 0 }, // livrée avec l'antenne tactique repliable 48 cm
  prc152: { cm: 40, vhf: -2.5, uhf: -0.5 }, // fouet souple
  prc148: { cm: 40, vhf: -2.5, uhf: -0.5 }, // fouet souple TNC
  prc148tri: { cm: 40, vhf: -2.5, uhf: -0.5 }, // fouet souple TNC
  prc152tri: { cm: 40, vhf: -2.5, uhf: -0.5 }, // fouet souple TNC
  fcs152: { cm: 40, vhf: -2.5, uhf: -0.5 }, // fouet souple TNC
  prc117: { cm: 70, vhf: -0.5, uhf: 0.5 }, // fouet long
  hd1: { cm: 18, vhf: -6.5, uhf: -2 },
  hd2: { cm: 20, vhf: -6, uhf: -2 },
};

/** Antenne effective : origine de la radio ou modèle du catalogue. */
export function antenne(radioId, antId = 'origine') {
  const a = ANTENNES.find((x) => x.id === antId);
  return !a || a.id === 'origine' ? ORIGINE[radioId] : a;
}

/** Radio sur le gilet : le corps absorbe et masque l'antenne (dB, de chaque côté). */
const perteCorps = (mhz, cm) => (mhz < 300 ? 5 : 6) - (cm >= 70 ? 2 : 0);
/** Contrepoids (« tiger tail ») : améliore surtout la VHF sur un portatif. */
const gainContrepoids = (mhz) => (mhz < 300 ? 3 : 1.5);

/** Affaiblissement de diffraction d'une arête J(ν) (UIT-R P.526), dB. */
export function knifeEdge(v) {
  if (v <= -0.78) return 0;
  return 6.9 + 20 * Math.log10(Math.sqrt((v - 0.1) ** 2 + 1) + v - 0.1);
}

// ---------------------------------------------------------------- saison et humidité de la végétation
// UIT-R P.833 : l'affaiblissement linéique d'une forêt feuillue est nettement plus faible sans feuilles
// (hiver : ~60 % de la valeur en feuilles pour un peuplement mixte feuillus / résineux, les résineux gardant leurs aiguilles).
// L'eau sur les feuilles (rosée, pluie, brouillard) augmente encore l'absorption, davantage en UHF qu'en VHF.
// La pluie elle-même est négligeable en VHF / UHF : seul compte l'état du feuillage.
export const SAISONS = {
  printemps: { nom: 'Printemps', feuilles: 0.85, txt: 'feuilles en pousse' },
  ete: { nom: 'Été', feuilles: 1, txt: 'feuillage complet' },
  automne: { nom: 'Automne', feuilles: 0.8, txt: 'feuilles en chute' },
  hiver: { nom: 'Hiver', feuilles: 0.6, txt: 'feuillus sans feuilles, résineux garnis' },
};
export const HUMIDITES = {
  sec: { nom: 'Sec', vhf: 1, uhf: 1, txt: 'feuillage sec' },
  humide: { nom: 'Humide', vhf: 1.08, uhf: 1.15, txt: 'rosée / brouillard' },
  mouille: { nom: 'Mouillé', vhf: 1.15, uhf: 1.3, txt: 'feuilles mouillées (pluie)' },
};
/** Humidité la plus probable par saison (climat tempéré : rosée et brouillards hors été). */
export const HUMIDITE_SAISON = { printemps: 'humide', ete: 'sec', automne: 'humide', hiver: 'humide' };
/** Saison d'après la date (mois). */
export function saisonDuJour(d = new Date()) {
  const m = d.getMonth();
  return m <= 1 || m === 11 ? 'hiver' : m <= 4 ? 'printemps' : m <= 7 ? 'ete' : 'automne';
}
/**
 * Facteurs appliqués à la forêt : g = affaiblissement par mètre traversé, a = plafond (l'onde passe au-dessus,
 * moins sensible au feuillage). Été sec = 1.
 */
export function facteurVegetation(saison = 'ete', humidite = 'sec', mhz = 446) {
  const f = SAISONS[saison]?.feuilles ?? 1;
  const h = HUMIDITES[humidite]?.[mhz >= 300 ? 'uhf' : 'vhf'] ?? 1;
  return { g: f * h, a: 0.5 + 0.5 * f * h };
}

/** Végétation / bâti traversés (m) → dB, saturant à Am (l'onde passe au-dessus). Deux postes dans la forêt. */
export function clutterLoss(mForet, mVille, mhz, veg = { g: 1, a: 1 }) {
  const c = classes(mhz, veg);
  const sat = (am, x) => am * (1 - Math.exp(-x / am));
  return sat(2 * c[1].am, c[1].g * mForet) + sat(2 * c[2].am, c[2].g * mVille);
}

/**
 * Propriétés des obstacles : g = affaiblissement linéique (dB/m), am = plafond par poste situé DANS l'obstacle
 * (UIT-R P.833 : Am ≈ 0,18 f^0,752 ≈ 18 dB à 446 MHz ; pris à 16 dB UHF / 12 dB VHF), h = hauteur par défaut
 * (m) sans LiDAR (UIT-R P.2108 : arbres 15 m ; bâti bas ~9 m).
 */
function classes(mhz, veg = { g: 1, a: 1 }) {
  const uhf = mhz >= 300;
  return [
    { g: 0, am: 0, h: 0 },
    { g: (uhf ? 0.12 : 0.06) * veg.g, am: (uhf ? 16 : 12) * veg.a, h: 15 },
    { g: uhf ? 0.15 : 0.1, am: uhf ? 17.5 : 14, h: 9 },
  ];
}

/**
 * Sol : hauteur minimale effective h0 (m) en polarisation verticale (Bullington) : en dessous, l'onde de sol
 * empêche la perte de croître ; compte surtout en VHF et pour un joueur couché.
 * UIT-R P.527 : sol moyennement sec εr 15, σ 1 mS/m ; sol humide εr 30, σ 10 mS/m.
 */
export const SOLS = { sec: { er: 15, sigma: 0.001 }, humide: { er: 30, sigma: 0.01 } };
export function hauteurSol(mhz, sol = SOLS.sec) {
  const lambda = 300 / mhz;
  const re = sol.er;
  const im = -60 * sol.sigma * lambda;
  const mod = Math.hypot(re, im);
  const modM1 = Math.sqrt(Math.hypot(re - 1, im));
  return (lambda / (2 * Math.PI)) * (mod / modM1);
}

/**
 * Bruit radio ambiant (UIT-R P.372, bruit artificiel médian Fam = c − d log f, + bruit galactique) :
 * remontée du plancher de bruit du récepteur (dB) selon l'environnement. Facteur de bruit du récepteur
 * déduit de sa sensibilité (12 dB SINAD = C/N 7 dB dans 12,5 kHz).
 */
const BRUIT = { calme: [53.6, 28.6], rural: [67.2, 27.7], residentiel: [72.5, 27.7], ville: [76.8, 27.7] };
export function bruitAmbiant(mhz, sens, env = 'rural') {
  const nf = Math.min(12, Math.max(3, sens - SINAD_UTILE + 174 - 10 * Math.log10(12500) - 7));
  const [c, d] = BRUIT[env];
  const fam = c - d * Math.log10(mhz);
  const fag = 52 - 23 * Math.log10(mhz);
  const fa = 10 ** (fam / 10) + 10 ** (fag / 10);
  const f = 10 ** (nf / 10);
  return Math.max(0, 10 * Math.log10((fa + f - 1) / f));
}

/** Affaiblissement maximal admissible (dB) : [fiable, limite]. */
export function budget(w, mhz, sens, ant = ORIGINE.uv5r, contrepoids = false) {
  return budgetLiaison(w, mhz, { ant, contrepoids }, { ant, contrepoids, sens });
}

/** Gain net d'un poste porté sur le gilet (dBi) : antenne + contrepoids − masque du corps. */
const gainPoste = (mhz, { ant = ORIGINE.uv5r, contrepoids = false }) =>
  (mhz < 300 ? ant.vhf : ant.uhf) + (contrepoids ? gainContrepoids(mhz) : 0) - perteCorps(mhz, ant.cm);

/**
 * Bilan d'une liaison entre deux postes différents (émetteur → récepteur), dB : [fiable, limite].
 * @param {{ant:object, contrepoids?:boolean}} tx poste émetteur
 * @param {{ant:object, contrepoids?:boolean, sens:number}} rx poste récepteur (sensibilité 12 dB SINAD, dBm)
 */
export function budgetLiaison(w, mhz, tx, rx) {
  const max = 10 * Math.log10(w * 1000) + gainPoste(mhz, tx) + gainPoste(mhz, rx) - (rx.sens - SINAD_UTILE);
  return [max - MARGE, max];
}

/**
 * Combine la hauteur LiDAR (MNH IGN, arbres + bâtiments) et l'occupation du sol OpenStreetMap.
 * Avec LiDAR : ≥ 3 m = obstacle (bâti si OSM dit « ville », sinon végétation), < 3 m = dégagé (clairière,
 * coupe rase) ; sans LiDAR (hors France, valeur absente) : classe OSM et hauteur par défaut.
 * @returns {{ clutter:(x,y)=>number, hauteur:(x,y)=>number }}
 */
export function combineObstacles(osmClutter = () => 0, mnh = null) {
  const lidar = (x, y) => { const h = mnh?.(x, y); return Number.isFinite(h) ? h : null; };
  return {
    clutter: (x, y) => {
      const h = lidar(x, y);
      const c = osmClutter(x, y);
      if (h == null) return c;
      return h < 3 ? 0 : c === 2 ? 2 : 1;
    },
    hauteur: (x, y) => lidar(x, y) ?? NaN,
  };
}

/**
 * Calcul sur des radiales autour de l'émetteur.
 * @param {object} o
 * @param {(x:number, y:number) => number} o.elev altitude du SOL (m) au point (x, y) en mètres depuis l'émetteur (x = est, y = nord)
 * @param {(x:number, y:number) => number} [o.clutter] 0 = dégagé, 1 = végétation, 2 = bâti
 * @param {(x:number, y:number) => number} [o.hauteur] hauteur des arbres / bâtiments (m, NaN = inconnue → défaut)
 * @param {(x:number, y:number) => number} [o.penalty] brouillage (dB) : lignes HT, antennes relais
 * @param {number[]} [o.bruit] remontée du bruit ambiant (dB) par classe d'environnement [dégagé, végétation, bâti]
 * @param {{g:number, a:number}} [o.veg] facteurs saison / humidité de la forêt (facteurVegetation)
 * @param {{er:number, sigma:number}} [o.sol] constantes électriques du sol
 * @param {number} [o.ht] hauteur d'antenne de l'émetteur (m) ; [o.hr] du récepteur
 * @returns {{ az:number, pas:number, n:number, loss:Float32Array }} loss[a * n + j] = affaiblissement (dB) au pas j+1 de la radiale a
 */
export function computeLoss({ elev, clutter = () => 0, hauteur = () => NaN, penalty = () => 0, bruit = [0, 0, 0], mhz, rayon, pas = 40, az = 180,
  veg = { g: 1, a: 1 }, sol = SOLS.sec, ht = HAUTEUR, hr = HAUTEUR }) {
  const C = classes(mhz, veg);
  const cls0 = clutter(0, 0);
  const pen0 = penalty(0, 0) + bruit[cls0]; // l'émetteur doit aussi entendre la réponse
  const n = Math.floor(rayon / pas);
  const lambda = 300 / mhz;
  const h0 = hauteurSol(mhz, sol);
  const loss = new Float32Array(az * n);
  const z = new Float32Array(n + 1);
  const cl = new Uint8Array(n + 1);
  const hc = new Float32Array(n + 1);
  const G = new Float32Array(n + 1); // Σ affaiblissement linéique × pas, cellules 1..i
  const run = new Int32Array(n + 1); // nb de cellules d'obstacle consécutives finissant en i
  const z0 = elev(0, 0);
  const ht0 = z0 + ht;
  const sat = (am, x) => (am > 0 ? am * (1 - Math.exp(-x / am)) : 0);
  // Diffraction de Bullington sur un profil (hauteur au point i donnée par prof(i)), terminaux à hT / hR.
  const bull = (prof, j, D, hR) => {
    let st = -Infinity;
    let sr = -Infinity;
    for (let i = 1; i < j; i++) {
      const di = i * pas;
      const hi = prof(i) + (di * (D - di)) / (2 * K * R_TERRE);
      const a1 = (hi - ht0) / di;
      const a2 = (hi - hR) / (D - di);
      if (a1 > st) st = a1;
      if (a2 > sr) sr = a2;
    }
    const sLos = (hR - ht0) / D;
    if (j > 1 && st > sLos) {
      const dx = (hR - ht0 + sr * D) / (st + sr); // arête équivalente
      const h = ht0 + st * dx - (ht0 + sLos * dx);
      return knifeEdge(h * Math.sqrt((2 * D) / (lambda * dx * (D - dx))));
    }
    if (j < 2) return 0;
    let vmax = -Infinity; // 1re zone de Fresnel partiellement obstruée
    for (let i = 1; i < j; i++) {
      const di = i * pas;
      const hi = prof(i) + (di * (D - di)) / (2 * K * R_TERRE);
      const v = (hi - (ht0 + sLos * di)) * Math.sqrt((2 * D) / (lambda * di * (D - di)));
      if (v > vmax) vmax = v;
    }
    return knifeEdge(vmax);
  };
  for (let a = 0; a < az; a++) {
    const t = (a / az) * 2 * Math.PI;
    const sx = Math.sin(t);
    const sy = Math.cos(t);
    z[0] = z0;
    cl[0] = cls0;
    let sum = z0;
    let T = -1; // fin de l'obstacle qui entoure l'émetteur (-1 = émetteur dégagé)
    for (let j = 1; j <= n; j++) {
      const d = j * pas;
      const x = d * sx;
      const y = d * sy;
      z[j] = elev(x, y);
      cl[j] = clutter(x, y);
      const hl = hauteur(x, y);
      hc[j] = cl[j] ? (Number.isFinite(hl) && hl >= 3 ? Math.min(hl, 45) : C[cl[j]].h) : 0;
      G[j] = G[j - 1] + C[cl[j]].g * pas;
      run[j] = cl[j] ? run[j - 1] + 1 : 0;
      if (T < 0 && cls0 && !cl[j]) T = j - 1;
      sum += z[j];
      const D = d;
      const hR = z[j] + hr;
      // Obstacles aux extrémités (poste dans la forêt / entre les maisons) : perte saturante P.833
      const tFin = T < 0 ? (cls0 ? j : 0) : T; // cellules 1..tFin autour de l'émetteur
      let ends = 0;
      let deb = tFin + 1; // milieu du trajet : cellules deb..fin
      let fin = j - 1;
      if (cls0 && tFin >= j && cl[j]) {
        ends = sat(C[cls0].am + C[cl[j]].am, G[j]); // même massif d'un bout à l'autre
        fin = 0;
      } else {
        if (cls0) ends += sat(C[cls0].am, G[Math.min(tFin, j)]);
        if (cl[j]) {
          const s = j - run[j] + 1;
          ends += sat(C[cl[j]].am, G[j] - G[s - 1]);
          fin = s - 1;
        }
      }
      // Milieu : traverser (dB/m) ou passer par-dessus les cimes / toits (diffraction), le meilleur des deux
      const diffSol = bull((i) => z[i], j, D, hR);
      let milieu = diffSol;
      const gMid = fin >= deb ? G[fin] - G[deb - 1] : 0;
      if (gMid > 0) {
        const dessus = bull((i) => (i >= deb && i <= fin ? z[i] + hc[i] : z[i]), j, D, hR);
        milieu = Math.min(diffSol + gMid, dessus);
      }
      // Hauteurs effectives : avantage de relief sur le terrain moyen du trajet, et onde de sol (h0)
      const moy = sum / (j + 1);
      const he1 = Math.hypot(ht + Math.max(0, z0 - moy), h0);
      const he2 = Math.hypot(hr + Math.max(0, z[j] - moy), h0);
      const fspl = 32.45 + 20 * Math.log10(mhz) + 20 * Math.log10(D / 1000);
      const plan = 40 * Math.log10(D) - 20 * Math.log10(he1 * he2);
      loss[a * n + j - 1] = Math.max(fspl, plan) + milieu + ends + Math.max(pen0, penalty(x, y) + bruit[cl[j]]);
    }
  }
  return { az, pas, n, loss };
}

// ---------------------------------------------------------------- données de terrain

const M_PAR_DEG = 111320;

/** Conversion locale mètres ↔ degrés autour de l'origine. */
export function projector(lat0, lon0) {
  const kx = M_PAR_DEG * Math.cos((lat0 * Math.PI) / 180);
  return {
    toLatLon: (x, y) => [lat0 + y / M_PAR_DEG, lon0 + x / kx],
    toXY: (lat, lon) => [(lon - lon0) * kx, (lat - lat0) * M_PAR_DEG],
  };
}

const tileXY = (lat, lon, z) => {
  const n = 2 ** z;
  const r = (lat * Math.PI) / 180;
  return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n];
};

function loadImage(url) {
  return new Promise((ok, ko) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => ok(img);
    img.onerror = () => ko(new Error(url));
    img.src = url;
  });
}

/** Altitudes : tuiles « Terrarium » (AWS Open Data, ~30 m), interpolation bilinéaire. */
export async function loadElevation(lat0, lon0, rayon) {
  const z = rayon > 9000 ? 12 : 13;
  const p = projector(lat0, lon0);
  const [la1, lo1] = p.toLatLon(-rayon, rayon);
  const [la2, lo2] = p.toLatLon(rayon, -rayon);
  const [x1, y1] = tileXY(la1, lo1, z).map(Math.floor);
  const [x2, y2] = tileXY(la2, lo2, z).map(Math.floor);
  const w = (x2 - x1 + 1) * 256;
  const h = (y2 - y1 + 1) * 256;
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const jobs = [];
  for (let x = x1; x <= x2; x++) {
    for (let y = y1; y <= y2; y++) {
      jobs.push(loadImage(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`)
        .then((img) => ctx.drawImage(img, (x - x1) * 256, (y - y1) * 256)));
    }
  }
  await Promise.all(jobs);
  const px = ctx.getImageData(0, 0, w, h).data;
  const alt = new Float32Array(w * h);
  for (let i = 0; i < alt.length; i++) alt[i] = px[i * 4] * 256 + px[i * 4 + 1] + px[i * 4 + 2] / 256 - 32768;
  const at = (i, j) => alt[Math.min(h - 1, Math.max(0, j)) * w + Math.min(w - 1, Math.max(0, i))];
  return (x, y) => {
    const [lat, lon] = p.toLatLon(x, y);
    const [tx, ty] = tileXY(lat, lon, z);
    const fx = (tx - x1) * 256 - 0.5;
    const fy = (ty - y1) * 256 - 0.5;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const u = fx - i;
    const v = fy - j;
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

/**
 * Grille IGN (Géoplateforme, WMS raster, flottants 32 bits), en degrés WGS84.
 * Valeurs absentes (hors France, bord de zone) → NaN.
 */
async function grilleIgn(couche, lat0, lon0, rayon, n) {
  const p = projector(lat0, lon0);
  const [la1, lo1] = p.toLatLon(-rayon, -rayon);
  const [la2, lo2] = p.toLatLon(rayon, rayon);
  // Tuiles de 400 px demandées en parallèle (le service peut être lent sur une grande image) ;
  // une tuile qui échoue ou dépasse 25 s reste vide (NaN) et sera remplacée par le relief de secours.
  const v = new Float32Array(n * n).fill(NaN);
  const TS = 400;
  const dLat = (la2 - la1) / n;
  const dLon = (lo2 - lo1) / n;
  const tuile = async (i0, j0) => {
    const tw = Math.min(TS, n - i0);
    const th = Math.min(TS, n - j0);
    const bbox = [la2 - (j0 + th) * dLat, lo1 + i0 * dLon, la2 - j0 * dLat, lo1 + (i0 + tw) * dLon].join(',');
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 25000);
    try {
      const res = await fetch(`https://data.geopf.fr/wms-r?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=${couche}&STYLES=&CRS=EPSG:4326`
        + `&BBOX=${bbox}&WIDTH=${tw}&HEIGHT=${th}&FORMAT=image/x-bil;bits=32`, { signal: stop.signal });
      if (!res.ok || !res.headers.get('content-type')?.includes('bil')) return;
      const t = new Float32Array(await res.arrayBuffer());
      if (t.length !== tw * th) return;
      for (let j = 0; j < th; j++) v.set(t.subarray(j * tw, (j + 1) * tw), (j0 + j) * n + i0);
    } catch { /* tuile manquante */ } finally {
      clearTimeout(timer);
    }
  };
  const jobs = [];
  for (let j0 = 0; j0 < n; j0 += TS) for (let i0 = 0; i0 < n; i0 += TS) jobs.push(tuile(i0, j0));
  await Promise.all(jobs);
  let ok = 0;
  for (let i = 0; i < v.length; i++) {
    if (!(v[i] > -500) || v[i] > 9000) v[i] = NaN; else ok++;
  }
  const at = (i, j) => v[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
  const get = (x, y) => {
    const [lat, lon] = p.toLatLon(x, y);
    const fx = ((lon - lo1) / (lo2 - lo1)) * n - 0.5;
    const fy = ((la2 - lat) / (la2 - la1)) * n - 0.5;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const u = fx - i;
    const w = fy - j;
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w;
  };
  return { get, couverture: ok / v.length };
}

/**
 * Relief et hauteur des obstacles. En France : sol nu RGE ALTI / LiDAR HD (IGN, 1-5 m, rééchantillonné à
 * 10-25 m) et hauteur des arbres et bâtiments LiDAR HD (MNH). Ailleurs ou si l'IGN ne répond pas : tuiles
 * Terrarium (~30 m, modèle de surface : cimes partiellement incluses) et forêts / villes OpenStreetMap.
 * @returns {{ elev:(x,y)=>number, mnh:((x,y)=>number)|null, source:string, res:number }}
 */
export async function loadTerrain(lat0, lon0, rayon) {
  const res = Math.min(25, Math.max(10, (2 * rayon) / 1200));
  const n = Math.ceil((2 * rayon) / res);
  const [terra, mnt, mnh] = await Promise.allSettled([
    loadElevation(lat0, lon0, rayon),
    grilleIgn('ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES', lat0, lon0, rayon, n),
    grilleIgn('IGNF_LIDAR-HD_MNH_ELEVATION.ELEVATIONGRIDCOVERAGE.WGS84G', lat0, lon0, rayon, n),
  ]);
  const ign = mnt.status === 'fulfilled' && mnt.value.couverture > 0.05 ? mnt.value : null;
  const lidar = mnh.status === 'fulfilled' && mnh.value.couverture > 0.05 ? mnh.value : null;
  if (!ign && terra.status !== 'fulfilled') throw terra.reason;
  const t = terra.status === 'fulfilled' ? terra.value : null;
  const elev = ign ? (x, y) => { const v = ign.get(x, y); return Number.isFinite(v) ? v : (t ? t(x, y) : 0); } : t;
  const mnhGet = lidar ? (x, y) => { const v = lidar.get(x, y); return Number.isFinite(v) ? Math.max(0, v) : NaN; } : null;
  const source = ign ? `relief IGN ${Math.round(res)} m${lidar ? ` + hauteur des arbres et bâtiments LiDAR HD (${Math.round(lidar.couverture * 100)} % de la zone)` : ''}`
    : 'relief ~30 m (hors couverture IGN)';
  return { elev, mnh: mnhGet, source, res };
}

/** Assemble les chemins « outer » d'une relation en anneaux fermés. */
function rings(ways) {
  const out = [];
  const rest = ways.map((w) => w.slice());
  while (rest.length) {
    let ring = rest.shift();
    let grew = true;
    while (grew && (ring[0].lat !== ring.at(-1).lat || ring[0].lon !== ring.at(-1).lon)) {
      grew = false;
      const end = ring.at(-1);
      const k = rest.findIndex((w) => (w[0].lat === end.lat && w[0].lon === end.lon)
        || (w.at(-1).lat === end.lat && w.at(-1).lon === end.lon));
      if (k >= 0) {
        const w = rest.splice(k, 1)[0];
        ring = ring.concat(w[0].lat === end.lat && w[0].lon === end.lon ? w.slice(1) : w.reverse().slice(1));
        grew = true;
      }
    }
    out.push(ring);
  }
  return out;
}

const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

/**
 * Brouillage (dB ajoutés à l'affaiblissement) selon la distance à une source, [rayon m, dB] du plus large au plus serré.
 * - Lignes haute / très haute tension : elles ne bloquent pas l'onde (câbles fins) mais l'effet couronne et les
 *   petits arcs des isolateurs produisent un bruit radio qui « remonte le souffle » près de la ligne (plus fort en VHF).
 * - Antennes relais (4G / 5G, TV, radio, faisceaux) : leur émission très puissante sature le récepteur des radios
 *   d'entrée de gamme (désensibilisation) dans un rayon de quelques centaines de mètres.
 * Ordres de grandeur prudents (CISPR 18 pour le bruit des lignes ; retours d'utilisateurs de Baofeng près des sites).
 */
export const BROUILLAGE = {
  tht: [[300, 1], [150, 3], [50, 6]], // ≥ 300 kV (400 kV en France)
  ht: [[150, 1], [50, 3]], // 150-299 kV (225 kV)
  mt: [[50, 1.5]], // 63-149 kV (63 / 90 kV)
  mat: [[1000, 1], [600, 3], [300, 6], [100, 12]], // antenne relais
};
const VHF_LIGNE = 1.5; // le bruit des lignes est plus fort en VHF qu'en UHF

/** Tension maximale d'une ligne (kV) depuis le tag OSM « voltage » (« 400000;225000 »). */
export function kv(tags = {}) {
  const v = String(tags.voltage ?? '').split(/[;,]/).map(Number).filter((n) => n > 0);
  return v.length ? Math.max(...v) / 1000 : 0;
}
export const classeLigne = (k) => (k >= 300 ? 'tht' : k >= 150 ? 'ht' : k >= 63 ? 'mt' : null);

/**
 * Forêts, zones bâties, lignes HT et antennes relais : OpenStreetMap (Overpass), grille de 25 m.
 * @returns {{ clutter:(x,y)=>number, penalty:(x,y)=>number, lignes:Array, mats:Array }}
 */
export async function loadClutter(lat0, lon0, rayon, mhz = 446) {
  const p = projector(lat0, lon0);
  const [s, w] = p.toLatLon(-rayon, -rayon);
  const [n, e] = p.toLatLon(rayon, rayon);
  const bb = `${s.toFixed(5)},${w.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)}`;
  const q = `[out:json][timeout:90];(
    way["landuse"="forest"](${bb});way["natural"="wood"](${bb});
    relation["landuse"="forest"](${bb});relation["natural"="wood"](${bb});
    way["landuse"~"^(residential|commercial|industrial|retail)$"](${bb});
    relation["landuse"~"^(residential|commercial|industrial|retail)$"](${bb});
    way["power"="line"](${bb});
    node["man_made"~"^(mast|tower)$"]["tower:type"~"communication|broadcast"](${bb});
    way["man_made"~"^(mast|tower)$"]["tower:type"~"communication|broadcast"](${bb});
    node["communication:mobile_phone"="yes"](${bb});
  );out geom qt;`;
  // Serveurs publics souvent saturés : plusieurs miroirs en parallèle, première réponse valide
  const stop = new AbortController();
  const ask = async (url) => {
    const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: q }), signal: stop.signal });
    if (!res.ok) throw new Error(`Overpass ${res.status}`);
    const json = await res.json(); // une page d'erreur HTML échoue ici
    if (!Array.isArray(json.elements)) throw new Error('Overpass vide');
    return json;
  };
  const timer = setTimeout(() => stop.abort(), 60000);
  let elements;
  try {
    ({ elements } = await Promise.any(OVERPASS.map(ask)));
  } finally {
    clearTimeout(timer);
    stop.abort();
  }
  const RES = 25;
  const size = Math.ceil((2 * rayon) / RES);
  const cv = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const draw = (ringList, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const r of ringList) {
      r.forEach((pt, i) => {
        const [x, y] = p.toXY(pt.lat, pt.lon);
        const cx = (x + rayon) / RES;
        const cy = (rayon - y) / RES;
        if (i) ctx.lineTo(cx, cy); else ctx.moveTo(cx, cy);
      });
      ctx.closePath();
    }
    ctx.fill('evenodd');
  };
  // Forêts d'abord, villes par-dessus
  for (const urbain of [false, true]) {
    for (const el of elements) {
      if (el.tags?.power || el.tags?.man_made || el.tags?.['communication:mobile_phone']) continue;
      const isUrb = Boolean(el.tags?.landuse && el.tags.landuse !== 'forest');
      if (isUrb !== urbain) continue;
      const color = urbain ? '#f00' : '#0f0';
      if (el.type === 'way' && el.geometry) draw([el.geometry], color);
      else if (el.type === 'relation') {
        const outer = el.members.filter((m) => m.role !== 'inner' && m.geometry).map((m) => m.geometry);
        const inner = el.members.filter((m) => m.role === 'inner' && m.geometry).map((m) => m.geometry);
        draw(rings(outer).concat(rings(inner)), color);
      }
    }
  }
  const px = ctx.getImageData(0, 0, size, size).data;
  const cell = (x, y) => {
    const i = Math.floor((x + rayon) / RES);
    const j = Math.floor((rayon - y) / RES);
    return i < 0 || j < 0 || i >= size || j >= size ? -1 : (j * size + i) * 4;
  };
  const clutter = (x, y) => {
    const k = cell(x, y);
    return k < 0 ? 0 : px[k] > 128 ? 2 : px[k + 1] > 128 ? 1 : 0;
  };

  // ---- Brouillage : carte des dB (canal rouge = dB × 20), le maximum l'emporte
  const lignes = [];
  const mats = [];
  for (const el of elements) {
    if (el.tags?.power === 'line' && el.geometry) {
      const c = classeLigne(kv(el.tags));
      if (c) lignes.push({ classe: c, kv: kv(el.tags), pts: el.geometry.map((g) => [g.lat, g.lon]) });
    } else if (el.tags?.man_made || el.tags?.['communication:mobile_phone']) {
      const g = el.type === 'node' ? el : el.geometry?.[0];
      if (g) mats.push({ lat: g.lat, lon: g.lon, nom: el.tags.operator ?? el.tags.name ?? '' });
    }
  }
  const pv = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pc = pv.getContext('2d', { willReadFrequently: true });
  pc.globalCompositeOperation = 'lighten';
  const toPx = (lat, lon) => { const [x, y] = p.toXY(lat, lon); return [(x + rayon) / RES, (rayon - y) / RES]; };
  const shade = (db) => `rgb(${Math.min(255, Math.round(db * 20))},0,0)`;
  const fact = mhz < 300 ? VHF_LIGNE : 1;
  for (const l of lignes) {
    for (const [r, db] of BROUILLAGE[l.classe]) {
      pc.strokeStyle = shade(db * fact);
      pc.lineWidth = Math.max(1, (2 * r) / RES);
      pc.lineCap = 'round';
      pc.lineJoin = 'round';
      pc.beginPath();
      l.pts.forEach(([la, lo], i) => { const [cx, cy] = toPx(la, lo); if (i) pc.lineTo(cx, cy); else pc.moveTo(cx, cy); });
      pc.stroke();
    }
  }
  for (const m of mats) {
    const [cx, cy] = toPx(m.lat, m.lon);
    for (const [r, db] of BROUILLAGE.mat) {
      pc.fillStyle = shade(db);
      pc.beginPath();
      pc.arc(cx, cy, Math.max(1, r / RES), 0, 2 * Math.PI);
      pc.fill();
    }
  }
  const pp = pc.getImageData(0, 0, size, size).data;
  const penalty = (x, y) => {
    const k = cell(x, y);
    return k < 0 ? 0 : pp[k] / 20;
  };
  return { clutter, penalty, lignes, mats };
}
