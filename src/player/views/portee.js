// Docu → CARTE DE PORTÉE : position (GPS ou point touché sur la carte), radio, puissance, fréquence,
// puis zone de portée théorique dessinée sur la carte (relief + forêts / villes OpenStreetMap).
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { $, $$, esc } from '../../lib/dom.js';
import { RADIOS } from '../../radio/models/index.js';
import { SPECS, ANTENNES, antenne, niveaux, watts, budgetLiaison, computeLoss, loadTerrain, loadClutter, projector, POSITIONS,
  SAISONS, HUMIDITES, HUMIDITE_SAISON, saisonDuJour, facteurVegetation, combineObstacles, bruitAmbiant, SOLS } from '../../radio/portee.js';

const BANDES = [['VHF 145', 145], ['UHF 446', 446]];
let state = { radio: 'uv5r', niveau: null, mhz: 446, antenne: 'origine', contrepoids: false,
  saison: saisonDuJour(), humidite: HUMIDITE_SAISON[saisonDuJour()], posTx: 'debout', posRx: 'debout',
  rx: { meme: true, radio: 'uv5r', antenne: 'origine', contrepoids: false, niveau: null } };
const dbi = (v) => `${v > 0 ? '+' : ''}${String(v).replace('.', ',')} dBi`;

/**
 * Menu déroulant maison : le libellé choisi et les options passent à la ligne au lieu d'être coupés
 * (le <select> natif tronque les noms longs sur téléphone).
 */
function dropdownHtml(id, items) {
  return `<div class="pt-dd" id="${id}">
    <button type="button" class="pt-dd-btn" aria-haspopup="listbox" aria-expanded="false"><span class="pt-dd-val"></span><span class="pt-dd-caret">▾</span></button>
    <div class="pt-dd-list" role="listbox" hidden>${items.map((it) => `<button type="button" role="option" class="pt-dd-opt" data-v="${esc(it.value)}">${esc(it.label)}</button>`).join('')}</div>
  </div>`;
}

function bindDropdown(root, onPick) {
  const btn = $('.pt-dd-btn', root);
  const list = $('.pt-dd-list', root);
  const open = (on) => { list.hidden = !on; btn.setAttribute('aria-expanded', String(on)); root.classList.toggle('open', on); };
  btn.addEventListener('click', () => {
    const on = list.hidden;
    $$('.pt-dd.open').forEach((d) => d !== root && $('.pt-dd-btn', d).click()); // un seul ouvert
    open(on);
    if (on) $('.pt-dd-opt.selected', list)?.scrollIntoView({ block: 'nearest' });
  });
  list.addEventListener('click', (e) => {
    const o = e.target.closest('.pt-dd-opt');
    if (!o) return;
    navigator.vibrate?.(10);
    open(false);
    onPick(o.dataset.v);
  });
  return {
    set(v) {
      $$('.pt-dd-opt', list).forEach((o) => o.classList.toggle('selected', o.dataset.v === v));
      $('.pt-dd-val', root).textContent = $(`.pt-dd-opt[data-v="${v}"]`, list)?.textContent ?? '';
    },
  };
}

export function renderPortee(main) {
  const radios = RADIOS.filter((r) => SPECS[r.id]);
  main.innerHTML = `
    <div class="pt-wrap">
      <div class="pt-map" id="pt-map"></div>
      <div class="pt-side">
        <h1 class="screen-title">Portée radio</h1>
        <button class="btn-choice pt-gps" id="pt-gps">📍 ME LOCALISER</button>
        <p class="hint" id="pt-pos">…ou touchez la carte pour placer l'émetteur.</p>
        <div class="pt-tabs" role="tablist">
          <button class="pt-tab selected" data-tab="radio" role="tab">📻 Émission</button>
          <button class="pt-tab" data-tab="rx" role="tab">📡 Réception</button>
          <button class="pt-tab" data-tab="saison" role="tab">🍂 Saison</button>
        </div>
        <div class="pt-pane" data-pane="radio">
        <div class="pt-label">Radio</div>
        ${dropdownHtml('pt-radio', radios.map((r) => ({ value: r.id, label: `${r.marque} ${r.nom}` })))}
        <div class="pt-label">Antenne (sur les deux postes)</div>
        ${dropdownHtml('pt-ant', ANTENNES.map((a) => ({ value: a.id, label: a.nom })))}
        <p class="hint pt-antinfo" id="pt-antinfo"></p>
        <label class="pt-check"><input type="checkbox" id="pt-cp"> Contrepoids (« tiger tail »)</label>
        <div class="pt-label">Puissance</div>
        <div class="pt-row" id="pt-pw"></div>
        <div class="pt-label">Fréquence</div>
        <div class="pt-row" id="pt-band">${BANDES.map(([l, f]) => `<button class="btn-choice" data-mhz="${f}">${l}</button>`).join('')}</div>
        <div class="pt-label">Position de l’émetteur</div>
        <div class="pt-row pt-wrap2" data-pos="posTx">${posBtns()}</div>
        </div>
        <div class="pt-pane" data-pane="rx" hidden>
          <label class="pt-check"><input type="checkbox" id="pt-meme"> Même poste qu’en émission</label>
          <div class="pt-rxbox" id="pt-rxbox">
            <div class="pt-label">Radio en réception</div>
            ${dropdownHtml('pt-rxradio', radios.map((r) => ({ value: r.id, label: `${r.marque} ${r.nom}` })))}
            <div class="pt-label">Antenne en réception</div>
            ${dropdownHtml('pt-rxant', ANTENNES.map((a) => ({ value: a.id, label: a.nom })))}
            <p class="hint pt-antinfo" id="pt-rxantinfo"></p>
            <label class="pt-check"><input type="checkbox" id="pt-rxcp"> Contrepoids (« tiger tail »)</label>
            <div class="pt-label">Puissance pour répondre</div>
            <div class="pt-row" id="pt-rxpw"></div>
          </div>
          <div class="pt-label">Position du récepteur</div>
          <div class="pt-row pt-wrap2" data-pos="posRx">${posBtns()}</div>
          <p class="hint pt-note">La carte montre où ce poste reçoit l’émetteur placé. Avec deux radios différentes, la portée du retour
            (le récepteur qui répond) n’est pas la même : elle est indiquée dans le résultat.</p>
        </div>
        <div class="pt-pane" data-pane="saison" hidden>
          <div class="pt-label">Saison</div>
          <div class="pt-row pt-wrap2" id="pt-saison">${Object.entries(SAISONS).map(([k, s]) => `<button class="btn-choice" data-saison="${k}">${s.nom}</button>`).join('')}</div>
          <div class="pt-label">Humidité du feuillage</div>
          <div class="pt-row" id="pt-hum">${Object.entries(HUMIDITES).map(([k, h]) => `<button class="btn-choice" data-hum="${k}">${h.nom}</button>`).join('')}</div>
          <p class="hint pt-antinfo" id="pt-veginfo"></p>
          <p class="hint pt-note">Les feuilles absorbent les ondes, surtout en UHF : en hiver les feuillus sont nus et la forêt gêne moins
            (les résineux gardent leurs aiguilles). L’eau sur les feuilles (rosée, brouillard, pluie) absorbe davantage : jusqu’à +30 % de pertes en forêt UHF.
            La pluie elle-même ne gêne pas la VHF / UHF. Sans forêt sur le trajet, la saison ne change rien.</p>
        </div>
        <button class="btn-choice pt-go" id="pt-go" disabled>CALCULER LA PORTÉE</button>
        <p class="hint" id="pt-msg"></p>
        <div class="pt-legend"><span class="pt-ok"></span>Fiable, même en marchant <span class="pt-lim"></span>Limite, immobile</div>
        <div class="pt-legend pt-legrx" id="pt-legrx" hidden><span class="pt-sourd"></span>Entend, ne peut pas répondre <span class="pt-muet"></span>Répond, n’entend pas</div>
        <div class="pt-legend"><span class="pt-ht"></span>Ligne HT / THT <span class="pt-mat"></span>Antenne relais</div>
        <p class="hint pt-note">Théorique : postes portés sur le gilet, puissances réelles mesurées ou estimées. En France : relief IGN et hauteur réelle
          des arbres et bâtiments (LiDAR HD) ; ailleurs : relief ~30 m et forêts / villes OpenStreetMap. Un bois au milieu du trajet est traversé ou survolé
          (le plus favorable) ; un joueur dans le bois perd jusqu’à 12 dB (VHF) / 16 dB (UHF). Bruit radio ambiant (plus fort en ville, surtout en VHF),
          lignes HT et antennes relais. « Fiable » = parole comprise sans effort en se déplaçant ; « limite » = audible avec effort, immobile (normes TIA TSB-88).
          Gains d’antenne réels estimés sur portatif ; vérifiez le connecteur SMA mâle / femelle de votre radio.</p>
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
  let sources = null;
  let busy = false;
  const msg = $('#pt-msg', main);
  const go = $('#pt-go', main);
  const radioDd = bindDropdown($('#pt-radio', main), (v) => { state.radio = v; drawPower(); });
  const antDd = bindDropdown($('#pt-ant', main), (v) => { state.antenne = v; drawPower(); });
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
    radioDd.set(state.radio);
    antDd.set(state.antenne);
    const a = antenne(state.radio, state.antenne);
    $('#pt-antinfo', main).textContent = `Gain réel estimé : VHF ${dbi(a.vhf)} · UHF ${dbi(a.uhf)} · ${a.cm} cm`
      + (a.annonce ? ` (annoncé ${a.annonce})` : '');
  };
  const rxRadioDd = bindDropdown($('#pt-rxradio', main), (v) => { state.rx.radio = v; drawRx(); });
  const rxAntDd = bindDropdown($('#pt-rxant', main), (v) => { state.rx.antenne = v; drawRx(); });
  const drawRx = () => {
    const rx = state.rx;
    $('#pt-meme', main).checked = rx.meme;
    $('#pt-rxcp', main).checked = rx.contrepoids;
    $('#pt-rxbox', main).hidden = rx.meme;
    const nv = niveaux(rx.radio);
    if (!nv.includes(rx.niveau)) rx.niveau = nv[0];
    $('#pt-rxpw', main).innerHTML = nv.map((n) => `<button class="btn-choice ${n === rx.niveau ? 'selected' : ''}" data-rxpw="${n}">
      ${n}<small>${String(watts(rx.radio, n, state.mhz)).replace('.', ',')} W</small></button>`).join('');
    rxRadioDd.set(rx.radio);
    rxAntDd.set(rx.antenne);
    const a = antenne(rx.radio, rx.antenne);
    $('#pt-rxantinfo', main).textContent = `Gain réel estimé : VHF ${dbi(a.vhf)} · UHF ${dbi(a.uhf)} · ${a.cm} cm · sensibilité ${SPECS[rx.radio].sens} dBm`
      + (a.annonce ? ` (annoncé ${a.annonce})` : '');
  };
  $('#pt-meme', main).addEventListener('change', (e) => { state.rx.meme = e.target.checked; drawRx(); });
  $('#pt-rxcp', main).addEventListener('change', (e) => { state.rx.contrepoids = e.target.checked; });
  $('#pt-rxpw', main).addEventListener('click', (e) => {
    const b = e.target.closest('[data-rxpw]');
    if (b) { state.rx.niveau = b.dataset.rxpw; drawRx(); }
  });
  drawRx();
  const drawSaison = () => {
    $$('[data-saison]', main).forEach((b) => b.classList.toggle('selected', b.dataset.saison === state.saison));
    $$('[data-hum]', main).forEach((b) => b.classList.toggle('selected', b.dataset.hum === state.humidite));
    const pct = (f) => `${f.g >= 1 ? '+' : '−'}${Math.round(Math.abs(f.g - 1) * 100)} %`;
    $('#pt-veginfo', main).textContent = `${SAISONS[state.saison].txt}, ${HUMIDITES[state.humidite].txt} · pertes en forêt vs été sec : `
      + `VHF ${pct(facteurVegetation(state.saison, state.humidite, 145))} · UHF ${pct(facteurVegetation(state.saison, state.humidite, 446))}`;
  };
  $('.pt-tabs', main).addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    $$('[data-tab]', main).forEach((x) => x.classList.toggle('selected', x === b));
    $$('[data-pane]', main).forEach((p) => { p.hidden = p.dataset.pane !== b.dataset.tab; });
  });
  $('#pt-saison', main).addEventListener('click', (e) => {
    const b = e.target.closest('[data-saison]');
    if (b) { state.saison = b.dataset.saison; state.humidite = HUMIDITE_SAISON[state.saison]; drawSaison(); }
  });
  $('#pt-hum', main).addEventListener('click', (e) => {
    const b = e.target.closest('[data-hum]');
    if (b) { state.humidite = b.dataset.hum; drawSaison(); }
  });
  drawSaison();
  $('#pt-cp', main).addEventListener('change', (e) => { state.contrepoids = e.target.checked; });
  const drawPos = () => $$('[data-pos]', main).forEach((row) => $$('[data-p]', row)
    .forEach((b) => b.classList.toggle('selected', b.dataset.p === state[row.dataset.pos])));
  $$('[data-pos]', main).forEach((row) => row.addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]');
    if (b) { state[row.dataset.pos] = b.dataset.p; drawPos(); }
  }));
  drawPos();
  $('#pt-pw', main).addEventListener('click', (e) => {
    const b = e.target.closest('[data-pw]');
    if (b) { state.niveau = b.dataset.pw; drawPower(); }
  });
  $('#pt-band', main).addEventListener('click', (e) => {
    const b = e.target.closest('[data-mhz]');
    if (b) { state.mhz = Number(b.dataset.mhz); drawPower(); drawRx(); }
  });
  drawPower();

  go.addEventListener('click', async () => {
    if (!point || busy) return;
    busy = true;
    go.disabled = true;
    navigator.vibrate?.(15);
    const [lat, lon] = point;
    const w = watts(state.radio, state.niveau, state.mhz);
    const tx = { ant: antenne(state.radio, state.antenne), contrepoids: state.contrepoids, sens: SPECS[state.radio].sens };
    const r = state.rx.meme ? { radio: state.radio, antenne: state.antenne, contrepoids: state.contrepoids } : state.rx;
    const rx = { ant: antenne(r.radio, r.antenne), contrepoids: r.contrepoids, sens: SPECS[r.radio].sens };
    const [fiable, limite] = budgetLiaison(w, state.mhz, tx, rx);
    // Retour : le poste en réception répond à l'émetteur (affaiblissement de trajet identique, bilan différent)
    const wRetour = state.rx.meme ? w : watts(r.radio, state.rx.niveau, state.mhz);
    const retourB = budgetLiaison(wRetour, state.mhz, rx, tx);
    const retour = retourB[1];
    const ht = POSITIONS[state.posTx].h;
    const hr = POSITIONS[state.posRx].h;
    // Rayon d'étude : 1,5 × la portée en terrain plat dégagé, entre 3 et 15 km
    const rayon = Math.round(Math.min(15000, Math.max(3000, 1.5 * 10 ** ((Math.max(limite, retour) + 20 * Math.log10(Math.max(1, ht) * Math.max(1, hr))) / 40))));
    try {
      msg.textContent = 'Téléchargement du relief et de la hauteur des arbres (IGN)…';
      const osmP = loadClutter(lat, lon, rayon, state.mhz); // en parallèle du relief
      osmP.catch(() => {});
      const terrain = await loadTerrain(lat, lon, rayon);
      msg.textContent = 'Téléchargement des forêts, villes, lignes HT et antennes relais (jusqu’à 1 mn)…';
      let osm = { clutter: () => 0, penalty: () => 0, lignes: [], mats: [] };
      let sansVeg = false;
      try { osm = await osmP; } catch { sansVeg = true; }
      msg.textContent = 'Calcul…';
      await new Promise((r) => setTimeout(r, 30));
      const obs = combineObstacles(sansVeg ? undefined : osm.clutter, terrain.mnh);
      const sens = SPECS[r.radio].sens;
      const bruit = [bruitAmbiant(state.mhz, sens, 'rural'), bruitAmbiant(state.mhz, sens, 'calme'), bruitAmbiant(state.mhz, sens, 'residentiel')];
      const res = computeLoss({ elev: terrain.elev, clutter: obs.clutter, hauteur: obs.hauteur, penalty: osm.penalty, bruit, mhz: state.mhz, rayon,
        pas: Math.max(15, Math.min(40, Math.round(rayon / 250))), ht, hr,
        sol: state.humidite === 'sec' ? SOLS.sec : SOLS.humide,
        veg: facteurVegetation(state.saison, state.humidite, state.mhz) });
      overlay?.remove();
      sources?.remove();
      sources = drawSources(osm).addTo(map);
      overlay = drawCoverage(res, rayon, lat, lon, fiable, limite, state.rx.meme ? null : retourB).addTo(map);
      $('#pt-legrx', main).hidden = state.rx.meme;
      map.fitBounds(overlay.getBounds());
      marker.bringToFront();
      const { typique, max } = ranges(res, limite);
      const km = (v) => v.toFixed(1).replace('.', ',');
      const nomRadio = (id) => { const m = RADIOS.find((x) => x.id === id); return `${m.marque} ${m.nom}`; };
      let txtRetour = '';
      if (!state.rx.meme) {
        const rt = ranges(res, retour);
        const db = ranges(res, Math.min(limite, retour));
        txtRetour = ` Réception : ${nomRadio(r.radio)}. Zone verte / orange = le poste récepteur entend ET peut répondre : ≈ ${km(db.typique)} km, jusqu’à ${km(db.max)} km.`
          + `${retour < limite ? ' Zone rouge hachurée = il entend mais sa réponse n’arrive pas.' : retour > limite ? ' Zone bleue = sa réponse arriverait mais il n’entend pas l’émetteur.' : ''}`
          + ` Retour (${nomRadio(r.radio)} → émetteur, ${String(wRetour).replace('.', ',')} W) ≈ ${km(rt.typique)} km, jusqu’à ${km(rt.max)} km.`
          + (rt.typique < typique * 0.9 ? ' ⚠ Le retour porte moins loin : la liaison dans les deux sens est limitée par lui.'
            : rt.typique > typique * 1.1 ? ' Le retour porte plus loin que l’aller.' : '');
      }
      msg.textContent = `Portée typique ≈ ${km(typique)} km, jusqu’à ${km(max)} km selon la direction (${String(w).replace('.', ',')} W, ${state.mhz} MHz, ${SAISONS[state.saison].nom.toLowerCase()}, feuillage ${HUMIDITES[state.humidite].nom.toLowerCase()}).`
        + txtRetour
        + ` Données : ${terrain.source}.`
        + (bruit[2] >= 1 ? ` Bruit radio ambiant : +${Math.round(bruit[0])} dB en campagne, +${Math.round(bruit[2])} dB en ville.` : '')
        + (sansVeg ? (terrain.mnh ? ' Villes, lignes et antennes OSM indisponibles.' : ' Forêts, villes, lignes et antennes indisponibles : relief seul.')
          : ` Brouillage pris en compte : ${osm.lignes.length} ligne(s) HT/THT, ${osm.mats.length} antenne(s) relais.`)
        + (osm.penalty(0, 0) >= 3 ? ` ⚠ Émetteur près d'une source de brouillage (−${Math.round(osm.penalty(0, 0))} dB) : éloignez-vous de quelques centaines de mètres.` : '');
    } catch (err) {
      console.error(err);
      msg.textContent = 'Données de terrain indisponibles (réseau ?). Réessayez.';
    } finally {
      busy = false;
      go.disabled = false;
    }
  });
}

function posBtns() {
  return Object.entries(POSITIONS).map(([k, p]) => `<button class="btn-choice" data-p="${k}">${p.nom}<small>${String(p.h).replace('.', ',')} m</small></button>`).join('');
}

/** Lignes HT / THT et antennes relais trouvées, affichées sur la carte. */
function drawSources({ lignes, mats }) {
  const g = L.layerGroup();
  for (const l of lignes) {
    L.polyline(l.pts, { color: '#c050ff', weight: l.classe === 'tht' ? 3 : 2, dashArray: '6 5', interactive: true })
      .bindTooltip(`Ligne ${Math.round(l.kv)} kV : bruit radio près de la ligne`).addTo(g);
  }
  for (const m of mats) {
    L.circleMarker([m.lat, m.lon], { radius: 6, color: '#fff', weight: 1.5, fillColor: '#ff3b6b', fillOpacity: 1 })
      .bindTooltip(`Antenne relais${m.nom ? ` (${m.nom})` : ''} : sature les radios à moins de 300 m`).addTo(g);
  }
  return g;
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

/**
 * Image de couverture superposée à la carte. Postes identiques : vert = fiable, orange = limite.
 * Postes différents (retour = [fiable, limite] du sens récepteur → émetteur) : vert / orange = liaison dans
 * les deux sens, rouge hachuré = le récepteur entend mais ne peut pas répondre, bleu = l'inverse.
 */
function drawCoverage({ az, n, pas, loss }, rayon, lat, lon, fiable, limite, retour = null) {
  const S = 600;
  const cv = Object.assign(document.createElement('canvas'), { width: S, height: S });
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S);
  const m = (2 * rayon) / S;
  const [fR, lR] = retour ?? [fiable, limite];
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
      const entend = l <= limite;
      const repond = l <= lR;
      if (entend && repond) {
        if (l <= fiable && l <= fR) img.data.set([40, 200, 70, 120], k); else img.data.set([255, 150, 0, 110], k);
      } else if (entend) {
        img.data.set((px + py) % 10 < 4 ? [225, 30, 40, 200] : [225, 30, 40, 70], k);
      } else if (repond) {
        img.data.set([40, 120, 255, 110], k);
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  const p = projector(lat, lon);
  return L.imageOverlay(cv.toDataURL(), [p.toLatLon(-rayon, -rayon), p.toLatLon(rayon, rayon)], { opacity: 1, interactive: false });
}
