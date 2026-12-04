// Portée théorique d'une radio portative (Docu → CARTE DE PORTÉE).
// Modèle simplifié, à titre indicatif :
//   - affaiblissement de base = max(espace libre, sol plan à 2 rayons) avec hauteurs effectives
//     (antenne 1,65 m + avantage de relief du point par rapport au terrain moyen du trajet) ;
//   - diffraction par le relief : méthode de Bullington (arête équivalente, J(ν) UIT-R P.526),
//     courbure terrestre k = 4/3 ;
//   - végétation / ville traversées : affaiblissement exponentiel saturant (inspiré UIT-R P.833).
// Bilan : P émise + gains d'antenne − pertes du corps − affaiblissement ≥ sensibilité utile (+ marge).
// Cas airsoft : deux postes identiques portés sur le gilet, antenne d'origine, antenne à 1,65 m.

/**
 * Caractéristiques des radios du Docu, par bande : puissance RÉELLE en W (mesures publiées quand elles
 * existent, sinon annonce constructeur réduite d'environ 1/3, les annonces chinoises étant optimistes)
 * et sensibilité UTILE en dBm (voix compréhensible ≈ 20 dB SINAD, environ 6 dB au-dessus des 12 dB SINAD
 * des fiches techniques).
 */
export const SPECS = {
  // ARRL / VA6LM : 4,3 / 1,6 W en VHF, 3,0 / 1,0 W en UHF ; 0,14 µV à 12 dB SINAD
  uv5r: { vhf: { High: 4.3, Low: 1.6 }, uhf: { High: 3, Low: 1 }, sens: -118 },
  // Annoncé 10 / 4 / 1 W ; mesuré (miklor) ≈ 7,6 / 4,7 / 3,1 W VHF, 7,1 / 4,5 / 3,0 W UHF
  dm32: { vhf: { High: 7.6, Middle: 4.7, Low: 3.1 }, uhf: { High: 7.1, Middle: 4.5, Low: 3 }, sens: -117 },
  // Annoncé 10-15 W ; mesuré 6 à 7 W en haute, 5 W moyenne (spartanat), 1 W basse
  ar152: { vhf: { High: 6.5, Middle: 5, Low: 1 }, uhf: { High: 6.5, Middle: 5, Low: 1 }, sens: -117 },
  // Annoncé 10 (« 15 ») / 5 / 1 W, aucune mesure publiée : ≈ 2/3 de l'annonce
  prc152: { vhf: { HIGH: 6.5, MID: 3.5, LOW: 1 }, uhf: { HIGH: 6.5, MID: 3.5, LOW: 1 }, sens: -117 },
  // Annoncé 5-20 W, aucune mesure publiée : ≈ 2/3 de l'annonce
  prc117: { vhf: { HIGH: 13, LOW: 3.5 }, uhf: { HIGH: 13, LOW: 3.5 }, sens: -117 },
  // Annoncé 10 / 5 / 1 W VHF, 8 / 4 / 1 W UHF ; mesuré ≈ 8,2 / 3,5 / 1 W ; −116 dBm à 20 dB SINAD
  hd1: { vhf: { High: 8.2, Middle: 3.5, Low: 1 }, uhf: { High: 8, Middle: 3.5, Low: 1 }, sens: -116 },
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

/** Antenne courte d'origine (dBi) : très médiocre en VHF (λ/4 raccourci), un peu moins en UHF. */
const gainAntenne = (mhz) => (mhz < 300 ? -8 : -4);
/** Radio sur le gilet : le corps absorbe et masque l'antenne (dB, de chaque côté). */
const perteCorps = (mhz) => (mhz < 300 ? 5 : 6);

/** Affaiblissement de diffraction d'une arête J(ν) (UIT-R P.526), dB. */
export function knifeEdge(v) {
  if (v <= -0.78) return 0;
  return 6.9 + 20 * Math.log10(Math.sqrt((v - 0.1) ** 2 + 1) + v - 0.1);
}

/** Végétation / bâti traversés (m) → dB, saturant à Am (l'onde passe au-dessus). */
function clutterLoss(mForet, mVille, mhz) {
  const uhf = mhz >= 300;
  // Antennes à hauteur d'homme, sous la canopée / entre les murs : plafonds élevés
  const foret = (uhf ? 32 : 24) * (1 - Math.exp((-(uhf ? 0.12 : 0.06) * mForet) / (uhf ? 32 : 24)));
  const ville = (uhf ? 35 : 28) * (1 - Math.exp((-(uhf ? 0.15 : 0.1) * mVille) / (uhf ? 35 : 28)));
  return foret + ville;
}

/** Affaiblissement maximal admissible (dB) : [fiable, limite]. */
export function budget(w, mhz, sens) {
  const pDbm = 10 * Math.log10(w * 1000);
  const max = pDbm + 2 * (gainAntenne(mhz) - perteCorps(mhz)) - sens;
  return [max - MARGE, max];
}

/**
 * Calcul sur des radiales autour de l'émetteur.
 * @param {object} o
 * @param {(x:number, y:number) => number} o.elev altitude (m) au point (x, y) en mètres depuis l'émetteur (x = est, y = nord)
 * @param {(x:number, y:number) => number} [o.clutter] 0 = dégagé, 1 = forêt, 2 = ville
 * @returns {{ az:number, pas:number, n:number, loss:Float32Array }} loss[a * n + j] = affaiblissement (dB) au pas j+1 de la radiale a
 */
export function computeLoss({ elev, clutter = () => 0, mhz, rayon, pas = 40, az = 180 }) {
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
      loss[a * n + j - 1] = Math.max(fspl, plan) + diff + clutterLoss(forets[j], villes[j], mhz);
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

/** Forêts et zones bâties : OpenStreetMap (Overpass), dessinées sur une grille de 25 m. */
export async function loadClutter(lat0, lon0, rayon) {
  const p = projector(lat0, lon0);
  const [s, w] = p.toLatLon(-rayon, -rayon);
  const [n, e] = p.toLatLon(rayon, rayon);
  const bb = `${s.toFixed(5)},${w.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)}`;
  const q = `[out:json][timeout:90];(
    way["landuse"="forest"](${bb});way["natural"="wood"](${bb});
    relation["landuse"="forest"](${bb});relation["natural"="wood"](${bb});
    way["landuse"~"^(residential|commercial|industrial|retail)$"](${bb});
    relation["landuse"~"^(residential|commercial|industrial|retail)$"](${bb});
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
  return (x, y) => {
    const i = Math.floor((x + rayon) / RES);
    const j = Math.floor((rayon - y) / RES);
    if (i < 0 || j < 0 || i >= size || j >= size) return 0;
    const k = (j * size + i) * 4;
    return px[k] > 128 ? 2 : px[k + 1] > 128 ? 1 : 0;
  };
}
