// Portée théorique d'une radio portative (Docu → CARTE DE PORTÉE).
// Modèle simplifié, à titre indicatif :
//   - affaiblissement de base = max(espace libre, sol plan à 2 rayons) avec hauteurs effectives
//     (antenne 1,65 m + avantage de relief du point par rapport au terrain moyen du trajet) ;
//   - diffraction par le relief : méthode de Bullington (arête équivalente, J(ν) UIT-R P.526),
//     courbure terrestre k = 4/3 ;
//   - végétation / ville traversées : affaiblissement exponentiel saturant (inspiré UIT-R P.833).
// Bilan : P émise + gains d'antenne − pertes du corps − affaiblissement ≥ sensibilité utile (+ marge).
// Cas airsoft : deux postes identiques (même radio, même antenne) portés sur le gilet, antenne à 1,65 m.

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

export const HAUTEUR = 1.65; // m, hauteur d'antenne moyenne
const R_TERRE = 6371000;
const K = 4 / 3;
export const MARGE = 10; // dB au-dessus de la sensibilité = liaison fiable

/**
 * Antennes (gain RÉEL sur un portatif tenu / porté, en dBi). Les gains annoncés (2,15 à 5 dBi) supposent
 * un plan de sol idéal : sur un portatif, une antenne courte perd beaucoup, surtout en VHF.
 * Estimations d'après les comparatifs publiés (W9MDB / miklor, elektroda, eHam) et la longueur électrique.
 * cm = longueur ; au-delà de 70 cm l'antenne dépasse l'épaule, le corps la masque moins.
 */
export const ANTENNES = [
  { id: 'origine', nom: 'Antenne d’origine de la radio' },
  { id: 'rhd701', nom: 'Retevis RHD-701 (20 cm)', cm: 20, vhf: -6, uhf: -2.5, annonce: '2 dBi' },
  { id: 'na701', nom: 'Nagoya NA-701 (20 cm)', cm: 20, vhf: -6, uhf: -2.5, annonce: '2,15 dBi' },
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
  uv5r: { cm: 15, vhf: -8, uhf: -4 }, // « boudin » court
  uv82: { cm: 19, vhf: -7, uhf: -3.5 }, // antenne d'origine un peu plus longue que l'UV-5R
  uv25: { cm: 17, vhf: -7.5, uhf: -3.5 }, // antenne courte d'origine
  dm32: { cm: 17, vhf: -7, uhf: -3 },
  ar152: { cm: 48, vhf: -1.5, uhf: 0 }, // livrée avec l'antenne tactique repliable 48 cm
  prc152: { cm: 40, vhf: -2.5, uhf: -0.5 }, // fouet souple
  prc148: { cm: 40, vhf: -2.5, uhf: -0.5 }, // fouet souple TNC
  prc148tri: { cm: 40, vhf: -2.5, uhf: -0.5 }, // fouet souple TNC
  prc152tri: { cm: 40, vhf: -2.5, uhf: -0.5 }, // fouet souple TNC
  fcs152: { cm: 40, vhf: -2.5, uhf: -0.5 }, // fouet souple TNC
  prc117: { cm: 70, vhf: -0.5, uhf: 0.5 }, // fouet long
  hd1: { cm: 18, vhf: -7, uhf: -3 },
  hd2: { cm: 20, vhf: -6.5, uhf: -2.5 },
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

/** Végétation / bâti traversés (m) → dB, saturant à Am (l'onde passe au-dessus). */
export function clutterLoss(mForet, mVille, mhz, veg = { g: 1, a: 1 }) {
  const uhf = mhz >= 300;
  // Antennes à hauteur d'homme, sous la canopée / entre les murs : plafonds élevés
  const am = (uhf ? 32 : 24) * veg.a;
  const foret = am * (1 - Math.exp((-(uhf ? 0.12 : 0.06) * veg.g * mForet) / am));
  const ville = (uhf ? 35 : 28) * (1 - Math.exp((-(uhf ? 0.15 : 0.1) * mVille) / (uhf ? 35 : 28)));
  return foret + ville;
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
 * @param {{ant:object, contrepoids?:boolean, sens:number}} rx poste récepteur (sensibilité utile, dBm)
 */
export function budgetLiaison(w, mhz, tx, rx) {
  const max = 10 * Math.log10(w * 1000) + gainPoste(mhz, tx) + gainPoste(mhz, rx) - rx.sens;
  return [max - MARGE, max];
}

/**
 * Calcul sur des radiales autour de l'émetteur.
 * @param {object} o
 * @param {(x:number, y:number) => number} o.elev altitude (m) au point (x, y) en mètres depuis l'émetteur (x = est, y = nord)
 * @param {(x:number, y:number) => number} [o.clutter] 0 = dégagé, 1 = forêt, 2 = ville
 * @param {(x:number, y:number) => number} [o.penalty] brouillage (dB) : lignes HT, antennes relais
 * @param {{g:number, a:number}} [o.veg] facteurs saison / humidité de la forêt (facteurVegetation)
 * @returns {{ az:number, pas:number, n:number, loss:Float32Array }} loss[a * n + j] = affaiblissement (dB) au pas j+1 de la radiale a
 */
export function computeLoss({ elev, clutter = () => 0, penalty = () => 0, mhz, rayon, pas = 40, az = 180, veg = { g: 1, a: 1 } }) {
  const pen0 = penalty(0, 0); // brouillage subi à l'emplacement de l'émetteur (la liaison est dans les deux sens)
  const n = Math.floor(rayon / pas);
  const lambda = 300 / mhz;
  const loss = new Float32Array(az * n);
  const z = new Float32Array(n + 1);
  const forets = new Float32Array(n + 1);
  const villes = new Float32Array(n + 1);
  const z0 = elev(0, 0);
  for (let a = 0; a < az; a++) {
    const t = (a / az) * 2 * Math.PI;
    const sx = Math.sin(t);
    const sy = Math.cos(t);
    z[0] = z0;
    let sum = z0;
    for (let j = 1; j <= n; j++) {
      const d = j * pas;
      z[j] = elev(d * sx, d * sy);
      const c = clutter(d * sx, d * sy);
      forets[j] = forets[j - 1] + (c === 1 ? pas : 0);
      villes[j] = villes[j - 1] + (c === 2 ? pas : 0);
      sum += z[j];
      const D = d;
      const ht = z0 + HAUTEUR;
      const hr = z[j] + HAUTEUR;
      // Bullington : pente max vue de l'émetteur et du récepteur (terrain courbé k = 4/3)
      let st = -Infinity;
      let sr = -Infinity;
      for (let i = 1; i < j; i++) {
        const di = i * pas;
        const hi = z[i] + (di * (D - di)) / (2 * K * R_TERRE);
        const a1 = (hi - ht) / di;
        const a2 = (hi - hr) / (D - di);
        if (a1 > st) st = a1;
        if (a2 > sr) sr = a2;
      }
      let diff = 0;
      const sLos = (hr - ht) / D;
      if (j > 1 && st > sLos) {
        // Intersection des deux droites tangentes = arête équivalente
        const dx = (hr - ht + sr * D) / (st + sr);
        const h = ht + st * dx - (ht + sLos * dx);
        const v = h * Math.sqrt((2 * D) / (lambda * dx * (D - dx)));
        diff = knifeEdge(v);
      } else if (j > 1) {
        // Dégagement le plus faible (1re zone de Fresnel partiellement obstruée)
        let vmax = -Infinity;
        for (let i = 1; i < j; i++) {
          const di = i * pas;
          const hi = z[i] + (di * (D - di)) / (2 * K * R_TERRE);
          const h = hi - (ht + sLos * di);
          const v = h * Math.sqrt((2 * D) / (lambda * di * (D - di)));
          if (v > vmax) vmax = v;
        }
        diff = knifeEdge(vmax);
      }
      // Hauteurs effectives : avantage de relief sur le terrain moyen du trajet
      const moy = sum / (j + 1);
      const he1 = HAUTEUR + Math.max(0, z0 - moy);
      const he2 = HAUTEUR + Math.max(0, z[j] - moy);
      const fspl = 32.45 + 20 * Math.log10(mhz) + 20 * Math.log10(D / 1000);
      const plan = 40 * Math.log10(D) - 20 * Math.log10(he1 * he2);
      loss[a * n + j - 1] = Math.max(fspl, plan) + diff + clutterLoss(forets[j], villes[j], mhz, veg)
        + Math.max(pen0, penalty(d * sx, d * sy));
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
