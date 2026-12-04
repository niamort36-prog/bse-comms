// npm run guide — génère le guide utilisateur PDF (public/BSE_COMMS_Guide.pdf).
//
// L'arborescence des messages est lue directement dans src/data/arbo.json :
// après toute modification du vocabulaire, relancer `npm run guide` pour que
// le PDF reste fidèle à l'application.
//
// Rendu : HTML + CSS (A4) imprimé en PDF par Microsoft Edge ou Chrome en mode
// « headless ». Chemin du navigateur modifiable via la variable BROWSER_PATH.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { validateArbo } from '../src/engine/validate.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arbo = JSON.parse(readFileSync(join(root, 'src/data/arbo.json'), 'utf8'));
const outPdf = join(root, 'public', 'BSE_COMMS_Guide.pdf');
const buildDir = join(root, '.guide-build');
const outHtml = join(buildDir, 'guide.html');

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const today = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const { maxTouches } = validateArbo(arbo);

// ------------------------------------------------------------------ arborescence

/** Libellé d'une entrée de « suite » : « LIEU (« à ») ». */
function suiteLabel(entry) {
  const e = typeof entry === 'string' ? { liste: entry } : entry;
  if (e.liste.startsWith('OPT_')) return '<span class="step">options ↓</span>';
  const def = arbo.listes[e.liste];
  const titre = def?.titre ?? e.liste;
  const prefixe = e.prefixe ?? def?.prefixe;
  const extra = [];
  if (def?.type === 'molette') extra.push('molette');
  if (def?.type === 'boussole') extra.push('boussole');
  if (def?.type === 'jauge') extra.push('jauge');
  if (def?.type === 'grille') extra.push('grille');
  if (def?.type === 'direction') extra.push('cadrans');
  if (def?.type === 'heure') extra.push('cadrans');
  if (prefixe) extra.push(`« ${prefixe} »`);
  return `<span class="step">${esc(titre)}${extra.length ? ` <small>${esc(extra.join(' · '))}</small>` : ''}</span>`;
}

function suiteChain(suite) {
  if (!suite) return '';
  if (!suite.length) return '<span class="end">fin du message</span>';
  return suite.map(suiteLabel).join('<span class="arrow">→</span>');
}

const DYN = {
  LIEU: 'lieux et objectifs Custom de la partie',
  VIP: 'VIP / personnages Custom de la partie',
  OBJET: 'objets Custom de la partie',
  UNITE: 'escouades de votre faction',
};

/** Tableau des choix d'une étape. */
function choicesTable(choix, { showSuite = false } = {}) {
  if (!choix?.length) return '';
  return `<table class="choices">
    <tr><th>Code</th><th>Bouton</th><th>Phrase du message</th>${showSuite ? '<th>Suite propre</th>' : ''}</tr>
    ${choix.map((c) => `<tr>
      <td class="code">${c.code}</td>
      <td class="btn">${esc(c.bouton)}</td>
      <td>${c.grille ? '<em>saisie de grille : lettre puis chiffre (ex. B3)</em>' : esc(c.phrase ?? c.texte ?? c.bouton)}</td>
      ${showSuite ? `<td class="suite">${c.suite ? suiteChain(c.suite) : ''}${c.remplace ? ' <small>(remplace la suite)</small>' : ''}</td>` : ''}
    </tr>${(c.suite ?? []).filter((e) => typeof e === 'string' && e.startsWith('OPT_')).map((id) => `
    <tr class="sub"><td></td><td colspan="${showSuite ? 3 : 2}">${choicesTable(arbo.listes[id].choix, { showSuite: true })}</td></tr>`).join('')}`).join('')}
  </table>`;
}

function subjectBlock(cat, s) {
  const anySuite = s.choix?.some((c) => c.suite);
  return `<div class="subject">
    <h4><span class="num">${cat.code}.${s.code}</span> ${esc(s.bouton)}</h4>
    ${s.dynamique ? `<p class="dyn">★ En tête : ${esc(DYN[s.dynamique] ?? s.dynamique)}${s.prefixe_dynamique ? ` (précédés de « ${esc(s.prefixe_dynamique)} »)` : ''}.</p>` : ''}
    ${choicesTable(s.choix, { showSuite: anySuite })}
    <p class="chain"><strong>Puis :</strong> ${suiteChain(s.suite)}</p>
  </div>`;
}

function categoryBlock(cat) {
  let inner = '';
  if (cat.libre) {
    inner = '<p>Message entièrement libre : un champ texte, puis les destinataires sont choisis normalement. Code : <code>9-9</code>.</p>';
  } else if (cat.sujets) {
    inner = cat.sujets.map((s) => subjectBlock(cat, s)).join('');
  } else {
    inner = `<div class="subject">${choicesTable(cat.choix)}<p class="chain"><strong>Puis :</strong> ${suiteChain(cat.suite)}</p></div>`;
  }
  return `<section class="cat cat-${cat.code}">
    <h3><span class="catnum">${cat.code}</span> ${esc(cat.bouton)} <small>— ${esc(cat.aide ?? '')}</small></h3>
    ${cat.urgence ? '<p class="warn">HRP — sécurité réelle uniquement. Priorité « Urgent » forcée, alarme chez tous les destinataires, bandeau rouge jusqu\'à l\'acquittement par l\'ORGA.</p>' : ''}
    ${cat.certitude ? '<p class="note">Certitude (Vu · Entendu · Supposé · Rapporté) choisie sur l\'écran de validation, « Vu » par défaut.</p>' : ''}
    ${inner}
  </section>`;
}

function listBlock(id, l) {
  const type = l.type ?? 'choix';
  let detail = '';
  if (type === 'molette') {
    detail = `<p>Molette : de <strong>${l.min}</strong> à <strong>${l.max}</strong>${l.unite ? ` ${esc(l.unite)}` : ''}, valeur par défaut ${l.defaut}, raccourcis ${(l.raccourcis ?? []).join(' · ')}${l.inconnu ? ', bouton « Inconnu »' : ''}. Code <code>N&lt;nombre&gt;</code> (<code>NX</code> = inconnu).</p>`;
  } else if (type === 'jauge') {
    detail = `<p>Jauge : glisser de gauche à droite, de <strong>${l.min}</strong> à <strong>${l.max}</strong> ${esc(l.unite ?? 'm')} (défaut ${l.defaut}). Code <code>D&lt;mètres&gt;</code>, ex. <code>D150</code>.</p>`;
  } else if (type === 'grille') {
    detail = '<p>Grille du terrain : lettre puis chiffre, ou case touchée sur la mini-carte. Code <code>G&lt;case&gt;</code>, ex. <code>GB3</code>.</p>';
  } else if (type === 'direction') {
    detail = '<p>Deux cadrans : secteur horaire (1 à 12 H) ou point cardinal (N · NNE · ENE · E · ESE · SSE · S · SSO · OSO · O · ONO · NNO). Code <code>H03</code> ou <code>CNNE</code>.</p>';
  } else if (type === 'heure') {
    detail = '<p>Deux cadrans : heures (0 à 23) et minutes (0 à 59). Code <code>T&lt;hhmm&gt;</code>, ex. <code>T1430</code>.</p>';
  } else if (type === 'boussole') {
    detail = '<p>Boussole : pointez le téléphone puis « Verrouiller ». Repli : 8 boutons N · NE · E · SE · S · SO · O · NO. Code <code>A&lt;degrés&gt;</code>, ex. <code>A045</code>.</p>';
  }
  return `<div class="list">
    <h4>${esc(l.titre)} <small class="muted">${esc(id)}${l.prefixe ? ` · préfixe « ${esc(l.prefixe)} »` : ''}</small></h4>
    ${l.dynamique ? `<p class="dyn">★ En tête : ${esc(DYN[l.dynamique] ?? l.dynamique)}.</p>` : ''}
    ${detail}
    ${choicesTable(l.choix, { showSuite: l.choix?.some((c) => c.suite) })}
  </div>`;
}

const repliesBlock = Object.entries(arbo.reponses?.jeux ?? {}).map(([id, j]) => `
  <div class="list">
    <h4>Réponses à un message ${({ situation: 'de situation / renseignement', ordre: "d'ordre", requete: 'de requête' })[id] ?? id}
      <small class="muted">catégories ${j.pour.join(', ')}</small></h4>
    ${choicesTable(j.choix)}
  </div>`).join('');

// ------------------------------------------------------------------ page HTML
const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<title>BSE COMMS — Guide d'utilisation</title>
<link href="https://fonts.googleapis.com/css2?family=Rajdhani:wght@500;600;700&display=swap" rel="stylesheet">
<style>
  @page { size: A4; margin: 14mm 13mm 16mm; }
  @page :first { margin: 0; }
  * { box-sizing: border-box; }
  body { font-family: 'Rajdhani', 'Arial Narrow', sans-serif; font-size: 11.5pt; color: #1d1d1d; line-height: 1.35; margin: 0; }
  h1, h2, h3, h4 { font-weight: 700; margin: 0; }
  h2 { font-size: 21pt; text-transform: uppercase; border-bottom: 3px solid #bf9000; padding-bottom: 2mm; margin: 0 0 4mm; break-after: avoid; }
  h3 { font-size: 15pt; margin: 5mm 0 2mm; break-after: avoid; }
  h4 { font-size: 12.5pt; margin: 3mm 0 1.5mm; break-after: avoid; }
  p { margin: 0 0 2.2mm; }
  ul, ol { margin: 0 0 3mm; padding-left: 6mm; }
  li { margin-bottom: 1mm; }
  code { font-family: Consolas, monospace; font-size: 9.5pt; background: #eee; padding: 0 1mm; border-radius: 1mm; }
  small { font-weight: 500; }
  .muted { color: #777; font-weight: 500; }
  .chapter { break-before: page; }

  /* Couverture */
  .cover { height: 296mm; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center;
           background: #3d3d3d; color: #fff; padding: 20mm; break-after: page;
           -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .cover img { width: 62mm; margin-bottom: 10mm; }
  .cover h1 { font-size: 46pt; letter-spacing: .05em; }
  .cover .sub { font-size: 17pt; color: #f0d27a; margin-top: 3mm; text-transform: uppercase; letter-spacing: .1em; }
  .cover .meta { margin-top: 18mm; font-size: 11pt; color: #ccc; }

  /* Sommaire */
  .toc ol { font-size: 13.5pt; line-height: 1.7; }

  /* Encadrés */
  .box { border: 2px solid #3d3d3d; border-radius: 3mm; padding: 3mm 4mm; margin: 3mm 0; break-inside: avoid; }
  .tip { border-color: #38761d; background: #f1f8ec; }
  .warn { border: 2px solid #cc1f1f; background: #fdeeee; border-radius: 3mm; padding: 2mm 3mm; color: #8a1010; font-weight: 600; }
  .note { color: #555; font-style: italic; }

  /* Schéma du modèle générique */
  .flow { display: flex; align-items: center; flex-wrap: wrap; gap: 1.5mm; margin: 3mm 0 4mm; }
  .flow span { background: #3d3d3d; color: #fff; padding: 2mm 3mm; border-radius: 2mm; font-weight: 700; font-size: 10.5pt; }
  .flow b { color: #bf9000; font-size: 14pt; }

  /* Maquette d'écran (dessinée en CSS) */
  .screen { display: flex; gap: 2mm; background: #3d3d3d; border-radius: 4mm; padding: 3mm; margin: 3mm 0; break-inside: avoid; }
  .screen .side { width: 15mm; background: #eee; border-radius: 2mm; font-size: 7.5pt; text-align: center; color: #444; padding: 2mm 0;
                  display: flex; flex-direction: column; gap: 3mm; }
  .screen .side .u { color: #cc1f1f; font-weight: 700; }
  .screen .body { flex: 1; display: flex; flex-direction: column; gap: 2mm; }
  .screen .zone { background: #9a9a9a; border-radius: 2mm; padding: 2mm 3mm; font-size: 10pt; }
  .screen .crumb { color: #ddd; font-size: 9pt; }
  .screen .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2mm; }
  .screen .grid div { border: 1.5px solid #eee; border-radius: 2.5mm; color: #fff; text-align: center; padding: 2.5mm; font-size: 12pt; font-weight: 600; }
  .screen .bar { display: grid; grid-template-columns: repeat(5, 1fr); gap: 1.5mm; }
  .screen .bar div { border-radius: 1.5mm; color: #fff; text-align: center; padding: 1.5mm; font-size: 8.5pt; font-weight: 700; }
  .a9 { background: #0b5394; } .a0 { background: #6b6b6b; } .ar { background: #bf9000; } .ax { background: #b45f06; } .av { background: #38761d; }
  .legend td:first-child div { width: 30mm; padding: 1.5mm; border-radius: 1.5mm; color: #fff; text-align: center; font-weight: 700; }

  /* Tableaux */
  table { width: 100%; border-collapse: collapse; margin: 1.5mm 0 2.5mm; font-size: 10pt; break-inside: auto; }
  tr { break-inside: avoid; }
  th { background: #3d3d3d; color: #fff; text-align: left; padding: 1.2mm 2mm; font-size: 9pt; text-transform: uppercase; }
  td { border-bottom: 1px solid #ddd; padding: 1.1mm 2mm; vertical-align: top; }
  td.code { width: 11mm; font-weight: 700; text-align: center; }
  td.btn { width: 52mm; font-weight: 700; }
  td.suite { font-size: 9pt; }

  /* Arborescence */
  .cat { margin-bottom: 5mm; }
  .cat h3 { background: #3d3d3d; color: #fff; padding: 2mm 3mm; border-radius: 2mm; }
  .cat-5 h3 { background: #cc1f1f; }
  .catnum { display: inline-block; background: #bf9000; color: #222; border-radius: 1.5mm; padding: 0 2.5mm; margin-right: 2mm; }
  .subject, .list { border-left: 3px solid #bf9000; padding-left: 3mm; margin: 2mm 0 4mm; break-inside: avoid; }
  .num { color: #bf9000; margin-right: 1mm; }
  .chain { font-size: 10pt; }
  .step { display: inline-block; background: #eee; border: 1px solid #bbb; border-radius: 1.5mm; padding: 0 1.5mm; margin: .5mm 0; }
  .step small { color: #666; }
  .arrow { margin: 0 1.2mm; color: #bf9000; font-weight: 700; }
  .end { font-weight: 700; color: #38761d; }
  .dyn { font-size: 10pt; color: #6b4f00; }

  /* FAQ */
  .faq dt { font-weight: 700; font-size: 12pt; margin-top: 3mm; break-after: avoid; }
  .faq dt::before { content: 'Q. '; color: #bf9000; }
  .faq dd { margin: 1mm 0 0 6mm; break-inside: avoid; }

  .msgline { font-family: Consolas, monospace; font-size: 9.5pt; background: #9a9a9a; color: #222; padding: 2mm 3mm; border-radius: 2mm; margin: 2mm 0; }
</style></head><body>

<!-- ============================== COUVERTURE -->
<div class="cover">
  <img src="${pathToFileURL(join(root, 'public', existsSync(join(root, 'public/logo.png')) ? 'logo.png' : 'logo.svg')).href}" alt="">
  <h1>BSE COMMS</h1>
  <div class="sub">Guide d'utilisation</div>
  <p style="margin-top:8mm;font-size:13pt;max-width:140mm">Communication tactique par messages pré-construits,<br>en parallèle de votre application de géolocalisation.</p>
  <div class="meta">Arborescence v${esc(arbo.version)} · ${today}<br>Battle Squad Events / Bravo Sierra Events</div>
</div>

<!-- ============================== SOMMAIRE -->
<section class="toc">
  <h2>Sommaire</h2>
  <ol>
    <li>Le principe de BSE COMMS</li>
    <li>Rejoindre une partie</li>
    <li>L'écran Canaux : lire les messages</li>
    <li>Composer un message</li>
    <li>Urgences</li>
    <li>Réglages</li>
    <li>Codes des messages</li>
    <li>Arborescence complète des messages radio</li>
    <li>Listes de précision et réponses rapides</li>
    <li>Pour les organisateurs</li>
    <li>FAQ</li>
  </ol>
  <div class="box tip"><strong>En 30 secondes :</strong> scannez le QR code de votre faction, entrez votre indicatif, choisissez votre escouade.
    Pour écrire : onglet du canal → bouton jaune <strong>« Message… »</strong> → touchez les gros boutons de gauche à droite et de haut en bas →
    <strong>ENVOYER</strong>. Problème réel (blessé, danger) : triangle rouge <strong>Urgence</strong>.</div>
</section>

<!-- ============================== 1 -->
<section class="chapter">
  <h2>1. Le principe</h2>
  <p>Sur le terrain, la radio PMR446 est souvent saturée, brouillée ou inaudible. <strong>BSE COMMS</strong> transmet les informations essentielles
    <strong>par écrit</strong>, via le réseau mobile (4G / 5G), avec un langage tactique simplifié.</p>
  <p>Vous ne tapez (presque) jamais de texte : vous composez le message en touchant de <strong>gros boutons</strong>, étape par étape, utilisables avec des gants.
    Objectif : <strong>6 à 9 touches</strong> pour un message complet. Le parcours le plus long de l'arborescence actuelle compte ${maxTouches} touches.</p>
  <h3>Le modèle de tous les messages</h3>
  <div class="flow"><span>DESTINATAIRE</span><b>→</b><span>CATÉGORIE</span><b>→</b><span>SUJET</span><b>→</b><span>INFORMATION</span><b>→</b><span>PRÉCISIONS (0 à n)</span><b>→</b><span>VALIDATION</span></div>
  <ul>
    <li><strong>Destinataire</strong> : le canal affiché est pré-sélectionné ; modifiable sur l'écran de validation.</li>
    <li><strong>Catégorie</strong> : 1 SITREP (je suis) · 2 RENS (je vois) · 3 ORDRE (fais ceci) · 4 REQUÊTE (je demande). Message entièrement libre : bouton <strong>Saisie</strong> à cette étape. Urgence réelle : triangle rouge <strong>Urgence</strong> uniquement.</li>
    <li><strong>Sujet</strong> et <strong>Information</strong> : ce dont vous parlez.</li>
    <li><strong>Précisions</strong> : lieu, délai, nombre, direction, distance… Chacune peut être ignorée.</li>
  </ul>
  <div class="box"><strong>Un message = une information.</strong> Un SITREP suivi d'un RENS = deux messages distincts. On ne fusionne jamais.</div>
  <h3>Ce que l'application ne fait pas</h3>
  <p>Les positions des joueurs restent dans votre application de géolocalisation (ATAK, ARES ALPHA). BSE COMMS se limite aux messages,
    avec des <strong>références de grille</strong> (ex. B3) quand une localisation est utile.</p>
  <p>Chaque faction est <strong>cloisonnée</strong> : vous ne lisez et n'écrivez que dans les canaux de votre faction auxquels vous avez accès.
    Seule exception : les URGENCES, toujours visibles par l'organisation.</p>
</section>

<!-- ============================== 2 -->
<section class="chapter">
  <h2>2. Rejoindre une partie</h2>
  <ol>
    <li>Ouvrez l'application (adresse fournie par l'organisation) ou <strong>scannez directement le QR code</strong> de votre faction avec l'appareil photo du téléphone.</li>
    <li>Dans l'application : écran <strong>« Scanner le QR code de connexion »</strong> → visez le QR. Si la caméra ne marche pas, saisissez le <strong>code de 8 caractères</strong> imprimé sous le QR.</li>
    <li>Votre <strong>faction</strong> est déterminée par le QR : vous ne la choisissez jamais.</li>
    <li>Saisissez votre <strong>indicatif</strong> (ex. ZULU-2) et touchez votre <strong>escouade</strong>.</li>
    <li>Touchez <strong>« Rejoindre la partie »</strong>. C'est fini : en rouvrant l'app, vous revenez directement dans votre partie.</li>
  </ol>
  <h3>Installer l'application sur l'écran d'accueil (recommandé)</h3>
  <table>
    <tr><th>Téléphone</th><th>Marche à suivre</th></tr>
    <tr><td><strong>Android (Chrome)</strong></td><td>Menu ⋮ → « Ajouter à l'écran d'accueil » / « Installer l'application ».</td></tr>
    <tr><td><strong>iPhone (Safari)</strong></td><td>Bouton Partager □↑ → « Sur l'écran d'accueil ».</td></tr>
  </table>
  <p>L'application s'ouvre alors en plein écran, comme une application classique. Tenez le téléphone <strong>à l'horizontale</strong> (paysage).</p>
  <div class="box tip"><strong>Avant la partie :</strong> Réglages → <strong>Écran toujours allumé : Oui</strong>, testez le son (boutons ♪) et la voix
    (« Tester la voix »). Sur iPhone, la voix et le son ne marchent qu'après un premier appui dans l'app : c'est fait automatiquement en touchant « Rejoindre la partie ».</div>
  <h3>La barre latérale</h3>
  <table>
    <tr><th>Bouton</th><th>Rôle</th></tr>
    <tr><td><strong>Canaux</strong></td><td>Lire les messages et en écrire (écran principal).</td></tr>
    <tr><td><strong>Réglages</strong></td><td>Thème, alertes, lecture vocale, canaux affichés, session.</td></tr>
    <tr><td><strong>Docu</strong></td><td>Aide rapide et ce guide.</td></tr>
    <tr><td><strong style="color:#cc1f1f">Urgence</strong></td><td>Raccourci direct vers un message d'URGENCE (toujours visible).</td></tr>
    <tr><td><strong>Voyant de liaison</strong></td><td>🟢 connecté · 🟠 messages en attente d'envoi · 🔴 aucune liaison.</td></tr>
  </table>
</section>

<!-- ============================== 3 -->
<section class="chapter">
  <h2>3. L'écran Canaux</h2>
  <ul>
    <li>En haut : les <strong>onglets</strong> de vos canaux (Canal Faction, canal de votre escouade, canaux supplémentaires éventuels) et <strong>Directs</strong> (messages personnels avec des joueurs de votre faction). Une pastille rouge indique les non-lus.</li>
    <li><strong>Appui long sur un onglet</strong> : réglages de ce canal — sonnerie (Bip, Double bip, Ping, Carillon, Radio, Morse R, Sonar, Grave, Trille ou Aucune) et vibration (Courte, Double, Longue, Triple, Morse R, Pulsation ou Aucune), chacune jouée à l'appui pour essai, lecture vocale 🔊 ON / 🔇 OFF,
      position de l'onglet, masquer, et « ⧉ Directs à côté du canal ». Les onglets rappellent ces réglages par de petites icônes.
      Tous les réglages des canaux sont aussi regroupés dans <strong>Réglages › Mes canaux</strong> (ordre, nombre d'onglets visibles, au-delà regroupés dans « ⋯ »).</li>
    <li>Le bouton <strong>Canaux</strong> de la barre latérale ramène toujours à cet écran, d'où que vous soyez.</li>
    <li>Au centre : le <strong>fil</strong> des messages, du plus ancien au plus récent, sous forme de cartes.</li>
    <li>En bas à droite : le bouton jaune <strong>« ✎ Message… »</strong> ouvre le composeur, avec le canal affiché comme destinataire.</li>
  </ul>
  <h3>Lire une carte de message</h3>
  <div class="msgline"><b>[SITREP]</b> ZULU-2 → ALPHA · 14h12 · 1-2-1-1-4-1 ✓<br><span style="font-size:12pt">En mouvement vers Objectif, ETA 10 mn, unité opérationnelle 100 %.</span></div>
  <table>
    <tr><th>Élément</th><th>Signification</th></tr>
    <tr><td><code>[SITREP]</code></td><td>Catégorie, en couleur : SITREP vert, RENS bleu, ORDRE jaune, REQUÊTE violet, URGENCE rouge, RÉPONSE gris.</td></tr>
    <tr><td><code>ZULU-2 → ALPHA</code></td><td>Émetteur → destinataire. « FACTION » = Canal Faction. Vos propres messages sont à droite, sur fond bleuté.</td></tr>
    <tr><td><code>14h12</code></td><td>Heure d'envoi (heure du serveur, affichée à l'heure locale).</td></tr>
    <tr><td><code>1-2-1-1-4-1</code></td><td>Code du message (masquable dans Réglages), voir chapitre 7.</td></tr>
    <tr><td>Texte</td><td>Message composé, en gros. Pour un RENS, la certitude suit entre parenthèses : « (vu) ».</td></tr>
    <tr><td><code>🔗 suite de…</code> / <code>↩ réponse à…</code></td><td>Message lié à un précédent (voir chapitre 4) ou réponse rapide.</td></tr>
    <tr><td><code>⏳ ✓ ✗</code></td><td>Vos messages : ⏳ en attente de réseau · ✓ enregistré par le serveur · ✗ refusé (bouton « Renvoyer »).</td></tr>
  </table>
  <h3>Gestes sur un message</h3>
  <ul>
    <li><strong>Appui court</strong> : relit le message à voix haute.</li>
    <li><strong>Appui long</strong> sur un message reçu : <strong>réponses rapides</strong> (Reçu, Compris j'exécute, Accordée…). La réponse est un nouveau message court, envoyé à l'émetteur (voir chapitre 9).</li>
  </ul>
  <h3>Messages directs</h3>
  <p>Onglet <strong>Directs</strong> → touchez un joueur (classés par escouade) → « Message… ». Les directs ne sont possibles qu'avec des joueurs de votre faction.</p>
</section>

<!-- ============================== 4 -->
<section class="chapter">
  <h2>4. Composer un message</h2>
  <p>Chaque écran est une <strong>étape</strong>. Le haut de l'écran montre le <strong>message en cours</strong> et le <strong>fil d'Ariane</strong> (le chemin parcouru).</p>
  <div class="screen">
    <div class="side"><span>LOGO</span><span>Canaux</span><span>Réglages</span><span>Docu</span><span class="u">⚠<br>Urgence</span></div>
    <div class="body">
      <div class="zone"><strong>SITREP</strong> : Mon unité est statique</div>
      <div class="crumb">→ CANAL ALPHA · … / SITREP / POSITION / DETECTION / EN POSITION</div>
      <div class="grid"><div>1. POSITION ACTUELLE</div><div>2. GRILLE</div><div>3. POI OP</div><div>4. QG / BASE</div></div>
      <div class="bar"><div class="a9">⌨ Saisie</div><div class="a0">⏭ Ignorer</div><div class="ar">← Retour</div><div class="ax">✖ Annuler</div><div class="av">✓ Valider</div></div>
    </div>
  </div>
  <h3>La barre d'action (couleurs fixes)</h3>
  <table class="legend">
    <tr><td><div class="a9">⌨ Saisie manuelle</div></td><td>Écrire un mot absent de la liste (texte libre pour cette étape).</td></tr>
    <tr><td><div class="a0">⏭ Ignorer</div></td><td>Passer cette étape (l'information n'est pas utile).</td></tr>
    <tr><td><div class="ar">← Retour</div></td><td>Revenir à l'étape précédente sans perdre les choix déjà faits.</td></tr>
    <tr><td><div class="ax">✖ Annuler</div></td><td>Abandonner le message.</td></tr>
    <tr><td><div class="av">✓ Valider</div></td><td>Terminer tout de suite : les étapes restantes sont ignorées, on passe à l'écran de validation.</td></tr>
  </table>
  <div class="box tip"><strong>Astuce :</strong> touchez <strong>✓ Valider</strong> dès que l'information utile est donnée. Pas besoin de remplir toutes les étapes.</div>
  <h3>Les écrans spéciaux</h3>
  <ul>
    <li><strong>Nombre</strong> (0 à 50), <strong>Pourcentage</strong> (0 à 100 %), <strong>Durée</strong> (0 à 120 mn) : touchez un raccourci, ou faites glisser la molette / − +, puis le bouton vert <strong>OK</strong> qui rappelle la valeur.</li>
    <li><strong>Distance</strong> : faites glisser le doigt de gauche à droite sur la jauge (0 à 500 m), ajustez avec − / +, puis le bouton vert <strong>OK</strong>. Résultat : « à 150 m ».</li>
    <li><strong>Direction</strong> : deux cadrans. Touchez ou faites glisser le doigt sur le cadran <strong>secteur horaire</strong> (1 à 12 H) <em>ou</em> sur le cadran <strong>points cardinaux</strong> (N, NNE, ENE, E, ESE, SSE, S, SSO, OSO, O, ONO, NNO), puis le bouton vert <strong>OK</strong>. Résultat : « direction 2H » ou « direction NNE ».</li>
    <li><strong>Heure</strong> : cadran des heures (0 à 23) et cadran des minutes (0 à 59), puis <strong>OK</strong>. Résultat : « à 14h30 ».</li>
    <li><strong>Grille</strong> : deux touches, la lettre (colonne) puis le chiffre (ligne), ex. B puis 3 → « B3 » ; ou touchez directement la case sur la mini-carte du terrain.</li>
    <li><strong>Liste POI</strong> et <strong>liste des unités</strong> (★ boutons en pointillés) : points d'intérêt créés par l'organisation (onglet Custom) et escouades de votre faction. S'il y en a plus de 8, le bouton <strong>SUITE ▸</strong> affiche la page suivante.</li>
  </ul>
  <h3>L'écran de validation</h3>
  <p>Il apparaît à la fin d'une branche (ou après ✓ Valider) et affiche : le message complet, le <strong>destinataire</strong> (bouton « Modifier »), l'émetteur, l'heure et le code. Selon le cas :</p>
  <ul>
    <li><strong>RENS</strong> : certitude <strong>Vu</strong> · Entendu · Supposé · Rapporté ;</li>
    <li><strong>Priorité</strong> : Normal · Urgent ;</li>
    <li><strong>Grille</strong> : ajout d'une référence de grille si le message n'a encore aucun lieu.</li>
  </ul>
  <p>Touchez le grand bouton vert <strong>ENVOYER</strong>.</p>
  <h3>Messages liés</h3>
  <p>Sur l'écran de validation, <strong>🔗 + Lié</strong> envoie le message puis ouvre aussitôt un nouveau message, au même destinataire,
    rattaché au premier. Exemples : « SITREP : Incapable de poursuivre » 🔗 « REQUÊTE : Demande relève » ;
    « SITREP : Radio HS » 🔗 « REQUÊTE : changement de fréquence ». Chaque message reste complet et lisible seul ; le lien apparaît sous la forme « 🔗 suite de… ».</p>
  <h3>Saisie manuelle à toutes les étapes</h3>
  <p><strong>Saisie manuelle</strong> fonctionne à chaque étape : à l'étape 1 elle crée un message entièrement libre, au sujet elle remplace tout le reste du message, ailleurs elle remplace le choix de l'étape (y compris le nombre, la direction ou la grille).</p>
  <h3>Exemples</h3>
  <table>
    <tr><th>Touches</th><th>Message obtenu</th></tr>
    <tr><td>SITREP → POSITION / DETECTION → EN POSITION → GRILLE → B3 <small>(6 touches)</small></td><td>SITREP : Mon unité est statique sur la position B3.</td></tr>
    <tr><td>SITREP → MISSION → ACCOMPLIE <small>(3 touches)</small></td><td>SITREP : La mission de mon unité est accomplie.</td></tr>
    <tr><td>ORDRE → COORDINATION → PASSER À L'ACTION → À UNE HEURE PRÉCISE → 14h30</td><td>ORDRE : Votre unité doit passer à l'action à 14h30.</td></tr>
    <tr><td>RENS → UNITÉS → HOSTILE → EN MOUVEMENT → nombre 3 → grille C4 → direction 2H → 150 m <small>(9 touches)</small></td><td>RENS : Je détecte une unité hostile en mouvement, nombre : 3, en C4, direction 2H, à 150 m. (vu)</td></tr>
    <tr><td>REQUÊTE → COMBAT / APPUI → MORTIER → ALPHA → grille D5</td><td>REQUÊTE : Je demande à l'unité Alpha d'employer un mortier, en D5.</td></tr>
  </table>
</section>

<!-- ============================== 5 -->
<section class="chapter">
  <h2>5. Urgences</h2>
  <div class="warn">La catégorie URGENCE est réservée à la <strong>sécurité réelle</strong> (hors jeu) : blessé réel, malaise, danger, joueur perdu, besoin d'un marshal, arrêt de jeu.</div>
  <ol style="margin-top:3mm">
    <li>Touchez le triangle rouge <strong>Urgence</strong> (barre latérale, toujours visible). Le destinataire est pré-rempli (Canal Faction).</li>
    <li>Choisissez la nature de l'urgence, puis le lieu (de préférence une <strong>grille</strong>).</li>
    <li><strong>ENVOYER</strong>. La priorité « Urgent » est forcée.</li>
  </ol>
  <p>À la réception, l'urgence <strong>sonne et vibre toujours</strong>, quel que soit le réglage, et s'affiche en <strong>bandeau rouge épinglé</strong> en haut de l'écran Canaux
    jusqu'à ce que l'organisation l'<strong>acquitte</strong>. L'organisation (rôle ORGA et page de supervision) voit toutes les urgences de toutes les factions.</p>
  <div class="box"><strong>Ne remplace pas les consignes de sécurité.</strong> En cas de danger grave, appelez les secours (112) et prévenez un marshal de vive voix.</div>
</section>

<!-- ============================== 6 -->
<section class="chapter">
  <h2>6. Réglages</h2>
  <table>
    <tr><th>Réglage</th><th>Effet</th></tr>
    <tr><td><strong>Affichage</strong></td><td>Sombre (défaut) · Clair (plein soleil, fort contraste) · Nuit (rouge, faible luminosité).</td></tr>
    <tr><td><strong>Mode de transmission</strong></td><td>Réseau mobile 4G/5G (le téléphone choisit lui-même). LoRa (boîtier Meshtastic) : prochaine version, indisponible sur iPhone.</td></tr>
    <tr><td><strong>Code des messages</strong></td><td>Afficher ou masquer le code entre crochets.</td></tr>
    <tr><td><strong>Mes canaux</strong></td><td>Pour chaque canal : ordre (▲ ▼), affiché / masqué (il continue de recevoir), sonnerie et vibration au choix (essai immédiat ; l'onglet affiche 📳 si vibration seule, 🔕 si muet) et voix 🔊.
      Nombre d'onglets visibles (2, 3, 4 ou tous ; les autres dans « ⋯ »), directs à côté du canal.<br>
      <strong>Directs et pings</strong> : message qui vous vise (direct, ou votre indicatif dans le texte), réglage séparé, prioritaire, son distinct. Les urgences sonnent toujours.</td></tr>
    <tr><td><strong>Lecture vocale</strong></td><td>Désactivée · Pings + urgences · Canaux choisis · Tout ; vitesse ; « Tester la voix ». Bouton <strong>■ STOP VOIX</strong> pendant la lecture. Le code n'est jamais lu.</td></tr>
    <tr><td><strong>Écran toujours allumé</strong></td><td>Empêche la mise en veille : indispensable pour recevoir alertes et voix.</td></tr>
    <tr><td><strong>Ma session</strong></td><td>Indicatif, faction, escouade, partie ; bouton <strong>Quitter la partie</strong> (il faudra rescanner le QR).</td></tr>
  </table>
</section>

<!-- ============================== 7 -->
<section class="chapter">
  <h2>7. Codes des messages</h2>
  <p>Chaque bouton correspond à un chiffre ; la suite des chiffres forme le <strong>code</strong> du message. Il permet de reconstruire le texte à partir de très peu de données (futur mode radio LoRa, plugin ATAK).</p>
  <div class="msgline">1-2-1-L03-4-1 = SITREP (1) · MOUVEMENT (2) · EN MOUVEMENT (1) · lieu Custom n°3 (L03) · ETA 10 mn (4) · 100 % (1)</div>
  <table>
    <tr><th>Code</th><th>Signification</th></tr>
    <tr><td>1 … 8</td><td>Bouton de la liste</td></tr>
    <tr><td>9</td><td>Saisie manuelle (texte libre)</td></tr>
    <tr><td>0</td><td>Étape ignorée</td></tr>
    <tr><td>L·· B·· V·· O··</td><td>Vocabulaire de la partie : Lieu, oBjectif, VIP, Objet (ex. L03)</td></tr>
    <tr><td>U·</td><td>Escouade de votre faction (ex. U2)</td></tr>
    <tr><td>N·· / NX</td><td>Nombre à la molette (ex. N7) / inconnu</td></tr>
    <tr><td>D···</td><td>Distance à la jauge, en mètres (ex. D150)</td></tr>
    <tr><td>A···</td><td>Azimut en degrés (ex. A045)</td></tr>
    <tr><td>G··</td><td>Référence de grille (ex. GB3)</td></tr>
  </table>
  <p>Premier chiffre = catégorie : 1 SITREP · 2 RENS · 3 ORDRE · 4 REQUÊTE · 5 URGENCE · 6 RÉPONSE RAPIDE · 9 CUSTOM.</p>
</section>

<!-- ============================== 8 -->
<section class="chapter">
  <h2>8. Arborescence complète</h2>
  <p>Pour chaque catégorie : les sujets (2<sup>e</sup> étape), les informations possibles (3<sup>e</sup> étape, avec le texte inséré) et les précisions qui suivent.
    « Suite propre » : enchaînement particulier à ce choix. Toute étape accepte aussi <strong>9</strong> (saisie manuelle) et <strong>0</strong> (ignorer), et ✓ Valider permet de s'arrêter à tout moment.
    Le détail des précisions (ETA, LIEU…) est au chapitre 9.</p>
  ${arbo.categories.map(categoryBlock).join('')}
</section>

<!-- ============================== 9 -->
<section class="chapter">
  <h2>9. Listes de précision</h2>
  <p>Ces étapes se réutilisent dans plusieurs branches. Le <strong>préfixe</strong> est le mot ajouté devant le choix dans le message (« vers », « ETA »…) ; il peut varier selon la branche (indiqué dans l'arborescence).</p>
  ${Object.entries(arbo.listes).filter(([id]) => !id.startsWith('OPT_')).map(([id, l]) => listBlock(id, l)).join('')}
  <h3>Réponses rapides (appui long sur un message reçu)</h3>
  <p>Code <code>6-&lt;catégorie d'origine&gt;-&lt;choix&gt;</code>. La réponse part en direct à l'émetteur du message.</p>
  ${repliesBlock}
</section>

<!-- ============================== 10 -->
<section class="chapter">
  <h2>10. Pour les organisateurs</h2>
  <p>Page <strong>admin.html</strong> (même adresse que l'application, suivie de <code>/admin.html</code>), avec un compte organisateur.</p>
  <ol>
    <li><strong>Parties</strong> : créer la partie (nom, date, statut), régler la <strong>grille du terrain</strong> (colonnes A→…, lignes 1→…). Une partie peut être dupliquée ou archivée.</li>
    <li><strong>Factions &amp; canaux</strong> : nom, couleur, indicatif de commandement. « Générer les canaux » crée le Canal Faction et les escouades (Alpha, Bravo…), chacune avec son canal. Ajoutez des canaux supplémentaires (Commandement, Logistique…) et leurs <strong>accès</strong> (escouades entières ou joueurs).</li>
    <li><strong>Custom</strong> : lieux, objectifs, VIP, objets propres à la partie, avec grille, factions qui les voient (un objectif secret peut être réservé à une faction) et branches où ils apparaissent.</li>
    <li><strong>QR codes</strong> : un QR par faction + un QR <strong>ORGA</strong> (marshals : voient tous les canaux et acquittent les urgences). Plein écran, <strong>planche A4</strong> imprimable, Régénérer (l'ancien code cesse de fonctionner) ou Révoquer.</li>
    <li><strong>⚠ Supervision</strong> (bouton Urgence de l'admin) : flux en direct de tous les messages, filtrable ; urgences avec alarme et bouton Acquitter ; joueurs connectés ; <strong>Expulser</strong> / Réintégrer ; <strong>export CSV et JSON</strong> pour le débrief.</li>
  </ol>
  <div class="box tip"><strong>Checklist jour J :</strong> QR imprimés · marshals connectés avec le QR ORGA · supervision ouverte · consigne aux joueurs : écran toujours allumé, téléphone chargé (batterie externe recommandée).</div>
</section>

<!-- ============================== 11 -->
<section class="chapter faq">
  <h2>11. FAQ</h2>
  <dl>
    <dt>Faut-il du réseau pour utiliser l'application ?</dt>
    <dd>Oui, la 4G/5G (ou le Wi-Fi) est nécessaire pour envoyer et recevoir. Sans réseau, vos messages partent en <strong>file d'attente</strong> (⏳, voyant orange) et sont envoyés automatiquement au retour du réseau, même si l'app a été fermée entre-temps. Un mode radio LoRa (Meshtastic) est prévu.</dd>
    <dt>Je ne reçois pas d'alerte quand l'écran est éteint. Est-ce normal ?</dt>
    <dd>Oui : une application web ne fonctionne pas écran éteint. Activez <strong>Réglages → Écran toujours allumé</strong> et baissez la luminosité (ou thème Nuit) pour économiser la batterie.</dd>
    <dt>Le QR code ne se scanne pas.</dt>
    <dd>Vérifiez que l'application a le droit d'utiliser la caméra, nettoyez l'objectif, éloignez un peu le téléphone. Sinon : scannez avec l'appareil photo du téléphone, ou saisissez le <strong>code de 8 caractères</strong> imprimé sous le QR.</dd>
    <dt>« Code refusé » à l'inscription.</dt>
    <dd>Le QR a peut-être été régénéré ou révoqué par l'organisation : demandez le QR à jour.</dd>
    <dt>Je me suis trompé d'escouade ou d'indicatif.</dt>
    <dd>Rescannez le QR de votre faction : l'écran d'inscription s'ouvre avec vos informations, corrigez-les et touchez « Rejoindre la partie ».</dd>
    <dt>Puis-je écrire à l'autre faction ?</dt>
    <dd>Non, jamais : chaque faction est cloisonnée par le serveur. Seules les URGENCES sont visibles par l'organisation.</dd>
    <dt>Le mot que je cherche n'existe pas.</dt>
    <dd>Touchez <strong>Saisie manuelle</strong> : vous tapez le mot pour cette étape. Pour un message entièrement libre, touchez <strong>Saisie</strong> dès l'étape Catégorie.</dd>
    <dt>Dois-je remplir toutes les étapes ?</dt>
    <dd>Non. <strong>Ignorer</strong> passe une étape, <strong>✓ Valider</strong> termine tout de suite. Un message court et juste vaut mieux qu'un message complet et tardif.</dd>
    <dt>La boussole tourne n'importe comment.</dt>
    <dd>Éloignez le téléphone des objets métalliques (réplique, gilet, véhicule), tenez-le à plat ou pointez le haut du téléphone vers la cible, attendez une seconde que la valeur se stabilise. En cas de doute, utilisez les 8 boutons de direction approximative.</dd>
    <dt>Je n'entends pas la voix ou le son.</dt>
    <dd>Vérifiez le volume « média » du téléphone et le mode silencieux, puis Réglages → Lecture vocale → « Tester la voix » et les boutons ♪. Sur iPhone, touchez d'abord l'écran une fois après avoir ouvert l'app.</dd>
    <dt>Un de mes messages affiche ✗.</dt>
    <dd>Le serveur l'a refusé (par exemple après une expulsion ou un changement de canal). Touchez « ✗ Renvoyer » ; si le problème persiste, prévenez l'organisation.</dd>
    <dt>Comment répondre vite à un ordre ?</dt>
    <dd><strong>Appui long</strong> sur le message reçu → « Compris, j'exécute », « Impossible », « En cours »… La réponse part en direct à l'émetteur.</dd>
    <dt>Je ne vois plus un onglet de canal.</dt>
    <dd>Il est peut-être masqué : Réglages → Canaux affichés → « AFFICHÉ ». Si le canal n'apparaît pas du tout, l'organisation ne vous y a pas donné accès.</dd>
    <dt>Que signifie le voyant en bas de la barre latérale ?</dt>
    <dd>🟢 connecté (type de réseau affiché si disponible) · 🟠 messages en attente d'envoi · 🔴 aucune liaison.</dd>
    <dt>Est-ce que l'application consomme beaucoup ?</dt>
    <dd>Les messages sont de quelques centaines d'octets : la consommation de données est négligeable. L'écran allumé est la principale dépense de batterie.</dd>
    <dt>L'application ne s'est pas mise à jour.</dt>
    <dd>Fermez-la complètement (y compris en arrière-plan) puis rouvrez-la, éventuellement deux fois.</dd>
    <dt>Mes données sont-elles conservées ?</dt>
    <dd>Les messages de la partie sont enregistrés pour la supervision et le débrief (export par l'organisation). Aucun compte personnel n'est créé : vous êtes identifié par votre indicatif pour la durée de la partie. « Quitter la partie » efface la session sur le téléphone.</dd>
  </dl>
</section>
</body></html>`;

mkdirSync(buildDir, { recursive: true });
writeFileSync(outHtml, html, 'utf8');
console.log(`✓ HTML : ${outHtml}`);

// ------------------------------------------------------------------ impression PDF
const candidates = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const browser = candidates.find((p) => existsSync(p));
if (!browser) {
  console.error('✖ Aucun navigateur Edge / Chrome trouvé (variable BROWSER_PATH). Le HTML est généré, imprimez-le en PDF à la main.');
  process.exit(1);
}
execFileSync(browser, [
  '--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--run-all-compositor-stages-before-draw',
  '--virtual-time-budget=8000', `--user-data-dir=${join(buildDir, 'profile')}`,
  `--print-to-pdf=${outPdf}`, pathToFileURL(outHtml).href,
], { stdio: 'ignore' });
console.log(`✓ PDF : ${outPdf}`);
