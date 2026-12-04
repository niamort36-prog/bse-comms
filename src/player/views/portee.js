// Docu → CARTE DE PORTÉE : position (GPS ou point touché sur la carte), radio, puissance, fréquence,
// puis zone de portée théorique dessinée sur la carte (relief + forêts / villes OpenStreetMap).
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { $, $$, esc } from '../../lib/dom.js';
import { RADIOS } from '../../radio/models/index.js';
import { SPECS, ANTENNES, antenne, niveaux, watts, budget, computeLoss, loadElevation, loadClutter, projector, HAUTEUR } from '../../radio/portee.js';

const BANDES = [['VHF 145', 145], ['UHF 446', 446]];
let state = { radio: 'uv5r', niveau: null, mhz: 446, antenne: 'origine', contrepoids: false };
const dbi = (v) => `${v > 0 ? '+' : ''}${String(v).replace('.', ',')} dBi`;

export function renderPortee(main) {
  const radios = RADIOS.filter((r) => SPECS[r.id]);
  main.innerHTML = `
    <div class="pt-wrap">
      <div class="pt-map" id="pt-map"></div>
      <div class="pt-side">
        <h1 class="screen-title">Portée radio</h1>
        <button class="btn-choice pt-gps" id="pt-gps">📍 ME LOCALISER</button>
        <p class="hint" id="pt-pos">…ou touchez la carte pour placer l'émetteur.</p>
        <div class="pt-label">Radio</div>
        <div class="pt-radios" id="pt-radio">${radios.map((r) => `<button class="btn-choice" data-radio="${r.id}">
          <small>${esc(r.marque)}</small>${esc(r.nom)}</button>`).join('')}</div>
        <div class="pt-label">Antenne (sur les deux postes)</div>
        <select class="pt-select" id="pt-ant">${ANTENNES.map((a) => `<option value="${a.id}">${esc(a.nom)}</option>`).join('')}</select>
        <p class="hint pt-antinfo" id="pt-antinfo"></p>
        <label class="pt-check"><input type="checkbox" id="pt-cp"> Contrepoids (« tiger tail »)</label>
        <div class="pt-label">Puissance</div>
        <div class="pt-row" id="pt-pw"></div>
        <div class="pt-label">Fréquence</div>
        <div class="pt-row" id="pt-band">${BANDES.map(([l, f]) => `<button class="btn-choice" data-mhz="${f}">${l}</button>`).join('')}</div>
        <button class="btn-choice pt-go" id="pt-go" disabled>CALCULER LA PORTÉE</button>
        <p class="hint" id="pt-msg"></p>
        <div class="pt-legend"><span class="pt-ok"></span>Liaison fiable <span class="pt-lim"></span>Limite</div>
        <p class="hint pt-note">Théorique : postes identiques portés sur le gilet (même radio, même antenne, ${String(HAUTEUR).replace('.', ',')} m), puissances réelles mesurées,
          relief ~30 m, forêts et villes OpenStreetMap. Gains d’antenne réels estimés sur portatif (les gains annoncés supposent un plan de sol idéal) ; vérifiez le connecteur SMA mâle / femelle de votre radio.</p>
        <a class="act act-back pt-back" href="#/docu">← Docu</a>
      </div>
    </div>`;

  const map = L.map($('#pt-map', main), { zoomControl: true }).setView([46.6, 2.4], 6);
  const topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    maxZoom: 17, attribution: '© OpenStreetMap, SRTM · style © OpenTopoMap (CC-BY-SA)',
  }).addTo(map);
  const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, attribution: 'Imagerie © Esri',
  });
  L.control.layers({ Topo: topo, Satellite: sat }, {}, { position: 'topright' }).addTo(map);
  setTimeout(() => map.invalidateSize(), 50);

  let point = null;
  let marker = null;
  let overlay = null;
  let busy = false;
  const msg = $('#pt-msg', main);
  const go = $('#pt-go', main);
  const antSel = $('#pt-ant', main);
  antSel.value = state.antenne;
  $('#pt-cp', main).checked = state.contrepoids;

  const place = (lat, lon, zoom) => {
    point = [lat, lon];
    marker?.remove();
    marker = L.circleMarker(point, { radius: 9, color: '#000', weight: 2, fillColor: '#f2c230', fillOpacity: 1 }).addTo(map);
    $('#pt-pos', main).textContent = `Émetteur : ${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    if (zoom) map.setView(point, 14);
    go.disabled = busy;
  };
  map.on('click', (e) => { if (!busy) place(e.latlng.lat, e.latlng.lng); });

  $('#pt-gps', main).addEventListener('click', () => {
    navigator.vibrate?.(15);
    if (!navigator.geolocation) { msg.textContent = 'GPS indisponible : touchez la carte.'; return; }
    msg.textContent = 'Recherche de la position GPS…';
    navigator.geolocation.getCurrentPosition(
      (p) => { msg.textContent = `Position GPS (±${Math.round(p.coords.accuracy)} m).`; place(p.coords.latitude, p.coords.longitude, true); },
      () => { msg.textContent = 'Position refusée ou introuvable : touchez la carte.'; },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  });

  const drawPower = () => {
    const nv = niveaux(state.radio);
    if (!nv.includes(state.niveau)) state.niveau = nv[0];
    $('#pt-pw', main).innerHTML = nv.map((n) => `<button class="btn-choice ${n === state.niveau ? 'selected' : ''}" data-pw="${n}">
      ${n}<small>${String(watts(state.radio, n, state.mhz)).replace('.', ',')} W</small></button>`).join('');
    $$('[data-mhz]', main).forEach((b) => b.classList.toggle('selected', Number(b.dataset.mhz) === state.mhz));
    $$('[data-radio]', main).forEach((b) => b.classList.toggle('selected', b.dataset.radio === state.radio));
    const a = antenne(state.radio, state.antenne);
    $('#pt-antinfo', main).textContent = `Gain réel estimé : VHF ${dbi(a.vhf)} · UHF ${dbi(a.uhf)} · ${a.cm} cm`
      + (a.annonce ? ` (annoncé ${a.annonce})` : '');
  };
  $('#pt-radio', main).addEventListener('click', (e) => {
    const b = e.target.closest('[data-radio]');
    if (b) { state.radio = b.dataset.radio; drawPower(); }
  });
  antSel.addEventListener('change', () => { state.antenne = antSel.value; drawPower(); });
  $('#pt-cp', main).addEventListener('change', (e) => { state.contrepoids = e.target.checked; });
  $('#pt-pw', main).addEventListener('click', (e) => {
    const b = e.target.closest('[data-pw]');
    if (b) { state.niveau = b.dataset.pw; drawPower(); }
  });
  $('#pt-band', main).addEventListener('click', (e) => {
    const b = e.target.closest('[data-mhz]');
    if (b) { state.mhz = Number(b.dataset.mhz); drawPower(); }
  });
  drawPower();

  go.addEventListener('click', async () => {
    if (!point || busy) return;
    busy = true;
    go.disabled = true;
    navigator.vibrate?.(15);
    const [lat, lon] = point;
    const w = watts(state.radio, state.niveau, state.mhz);
    const [fiable, limite] = budget(w, state.mhz, SPECS[state.radio].sens, antenne(state.radio, state.antenne), state.contrepoids);
    // Rayon d'étude : 1,5 × la portée en terrain plat dégagé, entre 3 et 15 km
    const rayon = Math.round(Math.min(15000, Math.max(3000, 1.5 * 10 ** ((limite + 20 * Math.log10(HAUTEUR ** 2)) / 40))));
    try {
      msg.textContent = 'Téléchargement du relief…';
      const elev = await loadElevation(lat, lon, rayon);
      msg.textContent = 'Téléchargement des forêts et villes (jusqu’à 1 mn)…';
      let clutter = () => 0;
      let sansVeg = false;
      try { clutter = await loadClutter(lat, lon, rayon); } catch { sansVeg = true; }
      msg.textContent = 'Calcul…';
      await new Promise((r) => setTimeout(r, 30));
      const res = computeLoss({ elev, clutter, mhz: state.mhz, rayon });
      overlay?.remove();
      overlay = drawCoverage(res, rayon, lat, lon, fiable, limite).addTo(map);
      map.fitBounds(overlay.getBounds());
      marker.bringToFront();
      const { typique, max } = ranges(res, limite);
      const km = (v) => v.toFixed(1).replace('.', ',');
      msg.textContent = `Portée typique ≈ ${km(typique)} km, jusqu’à ${km(max)} km selon la direction (${String(w).replace('.', ',')} W, ${state.mhz} MHz).`
        + (sansVeg ? ' Forêts / villes indisponibles : relief seul.' : '');
    } catch (err) {
      console.error(err);
      msg.textContent = 'Données de terrain indisponibles (réseau ?). Réessayez.';
    } finally {
      busy = false;
      go.disabled = false;
    }
  });
}

/** Portée continue depuis l'émetteur par direction (km) : médiane et 90e centile (évite les îlots isolés). */
function ranges({ az, n, pas, loss }, limite) {
  const d = [];
  for (let a = 0; a < az; a++) {
    let j = 0;
    while (j < n && loss[a * n + j] <= limite) j++;
    d.push((j * pas) / 1000);
  }
  d.sort((x, y) => x - y);
  return { typique: d[Math.floor(az / 2)], max: d[Math.floor(az * 0.9)] };
}

/** Image de couverture (vert = fiable, orange = limite) superposée à la carte. */
function drawCoverage({ az, n, pas, loss }, rayon, lat, lon, fiable, limite) {
  const S = 600;
  const cv = Object.assign(document.createElement('canvas'), { width: S, height: S });
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S);
  const m = (2 * rayon) / S;
  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const x = (px + 0.5) * m - rayon;
      const y = rayon - (py + 0.5) * m;
      const d = Math.hypot(x, y);
      const j = Math.round(d / pas) - 1;
      if (j < 0 || j >= n) continue;
      const a = Math.round(((Math.atan2(x, y) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * az) % az;
      const l = loss[a * n + j];
      const k = (py * S + px) * 4;
      if (l <= fiable) { img.data.set([40, 200, 70, 120], k); } else if (l <= limite) { img.data.set([255, 150, 0, 110], k); }
    }
  }
  ctx.putImageData(img, 0, 0);
  const p = projector(lat, lon);
  return L.imageOverlay(cv.toDataURL(), [p.toLatLon(-rayon, -rayon), p.toLatLon(rayon, rayon)], { opacity: 1, interactive: false });
}
