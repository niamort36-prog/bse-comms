// Docu → GUIDE RADIO : fréquences UHF (PMR446, LPD433, sous-tons), réglages expliqués avec schémas,
// réglages recommandés pour l'airsoft, porter la radio, antenne, ligne de vue, procédure radio.
// Sources : tableaux PMR446 (Wikipedia, ETSI), définitions des menus UV-5R (miklor, manuels),
// guides airsoft (Redwolf, forums airsoft-forums.uk / airsoftcanada), notes techniques (VK4MSL, Urgent Comms).
import { $, $$ } from '../../lib/dom.js';

const mhz = (v, d) => v.toFixed(d).replace('.', ',');
const PMR = Array.from({ length: 16 }, (_, i) => 446.00625 + i * 0.0125);
const LPD = Array.from({ length: 69 }, (_, i) => 433.075 + i * 0.025);
const CTCSS = [67.0, 71.9, 74.4, 77.0, 79.7, 82.5, 85.4, 88.5, 91.5, 94.8, 97.4, 100.0, 103.5, 107.2, 110.9, 114.8, 118.8,
  123.0, 127.3, 131.8, 136.5, 141.3, 146.2, 151.4, 156.7, 162.2, 167.9, 173.8, 179.9, 186.2, 192.8, 203.5, 210.7, 218.1,
  225.7, 233.6, 241.8, 250.3];

// ------------------------------------------------------------------ schémas (SVG, animés en CSS)

/** Silhouette de joueur (pieds en x, y) avec sa radio. */
const man = (x, y) => `<g class="gr-man"><circle cx="${x}" cy="${y - 26}" r="5"/>
  <path d="M${x} ${y - 21} V${y - 9} M${x} ${y - 9} L${x - 5} ${y} M${x} ${y - 9} L${x + 5} ${y} M${x - 6} ${y - 17} H${x + 6}"/>
  <line x1="${x + 4}" y1="${y - 18}" x2="${x + 4}" y2="${y - 32}" class="gr-man-ant"/></g>`;

const SVG_PUISSANCE = `<svg viewBox="0 0 320 120" class="gr-svg">
  <circle cx="160" cy="60" r="22" class="gr-zone gr-zone-l"/><circle cx="160" cy="60" r="50" class="gr-zone gr-zone-h"/>
  <text x="160" y="64" class="gr-t">📻</text><text x="160" y="30" class="gr-s">LOW</text><text x="160" y="8" class="gr-s">HIGH</text>
  <text x="265" y="50" class="gr-s">×2 en W</text><text x="265" y="66" class="gr-s">≈ +20 à 40 %</text><text x="265" y="82" class="gr-s">de portée</text>
</svg>`;

const SVG_SQUELCH = `<svg viewBox="0 0 320 130" class="gr-svg">
  <line x1="10" y1="110" x2="310" y2="110" class="gr-axis"/>
  <path d="M10 92 l10 -6 l10 8 l10 -10 l10 7 l10 -5 l10 9 l10 -8 l10 6 l10 -7 l10 5 l10 -6 l10 8 l10 -9 l10 7 l10 -5 l10 6
    l10 -8 l10 9 l10 -7 l10 4 l10 -6 l10 7 l10 -5 l10 8 l10 -7 l10 6 l10 -6 l10 5 l10 -4" class="gr-noise"/>
  <rect x="150" y="34" width="70" height="76" class="gr-signal"/>
  <line x1="10" y1="72" x2="310" y2="72" class="gr-thr gr-anim-thr"/>
  <text x="300" y="66" class="gr-s" text-anchor="end">seuil SQL</text>
  <text x="185" y="28" class="gr-s">message</text><text x="60" y="124" class="gr-s">souffle (coupé)</text>
  <text x="185" y="124" class="gr-s">haut-parleur ouvert</text>
</svg>`;

const SVG_CTCSS = `<svg viewBox="0 0 320 120" class="gr-svg">
  <text x="40" y="40" class="gr-t">📻</text><text x="40" y="62" class="gr-s">émet 88,5 Hz</text>
  <path d="M70 34 q12 -14 24 0 t24 0 t24 0 t24 0 t24 0" class="gr-wave gr-anim-wave"/>
  <text x="260" y="30" class="gr-t">📻</text><text x="260" y="50" class="gr-s gr-ok">88,5 → ouvre ✓</text>
  <text x="260" y="88" class="gr-t">📻</text><text x="260" y="108" class="gr-s gr-ko">100,0 → muet ✗</text>
  <path d="M190 40 L230 30 M190 40 L230 82" class="gr-axis"/>
</svg>`;

const SVG_BANDE = `<svg viewBox="0 0 320 120" class="gr-svg">
  <line x1="10" y1="100" x2="310" y2="100" class="gr-axis"/>
  <path d="M40 100 Q80 20 120 100" class="gr-bell gr-bell-w"/>
  <path d="M110 100 Q140 30 170 100" class="gr-bell"/><path d="M160 100 Q190 30 220 100" class="gr-bell"/>
  <path d="M210 100 Q240 30 270 100" class="gr-bell"/>
  <text x="80" y="16" class="gr-s gr-ko">Large (25 kHz)</text><text x="80" y="30" class="gr-s gr-ko">déborde chez le voisin</text>
  <text x="215" y="22" class="gr-s gr-ok">Étroite (12,5 kHz)</text><text x="190" y="114" class="gr-s">canaux PMR446 voisins</text>
</svg>`;

const SVG_TDR = `<svg viewBox="0 0 320 90" class="gr-svg">
  <rect x="30" y="20" width="110" height="40" rx="6" class="gr-box gr-anim-a"/><text x="85" y="45" class="gr-t2">Canal A</text>
  <rect x="180" y="20" width="110" height="40" rx="6" class="gr-box gr-anim-b"/><text x="235" y="45" class="gr-t2">Canal B</text>
  <text x="160" y="82" class="gr-s">la radio écoute A, puis B, puis A… ; on émet sur la bande principale</text>
</svg>`;

const SVG_LOBE = `<svg viewBox="0 0 320 150" class="gr-svg">
  <line x1="160" y1="20" x2="160" y2="130" class="gr-ant"/>
  <ellipse cx="105" cy="75" rx="55" ry="30" class="gr-lobe"/><ellipse cx="215" cy="75" rx="55" ry="30" class="gr-lobe"/>
  <text x="70" y="80" class="gr-s gr-ok">fort ✓</text><text x="250" y="80" class="gr-s gr-ok">fort ✓</text>
  <text x="160" y="14" class="gr-s gr-ko">pointe = trou ✗</text><text x="160" y="146" class="gr-s">rayonne en « donut » autour de l'antenne</text>
</svg>`;

const SVG_PORT = `<svg viewBox="0 0 400 200" class="gr-svg">
  <!-- silhouette -->
  <circle cx="90" cy="35" r="16" class="gr-body"/><rect x="62" y="55" width="56" height="80" rx="12" class="gr-body"/>
  <rect x="66" y="135" width="20" height="55" class="gr-body"/><rect x="94" y="135" width="20" height="55" class="gr-body"/>
  <rect x="62" y="62" width="56" height="50" rx="6" class="gr-vest"/>
  <rect x="104" y="62" width="14" height="24" rx="3" class="gr-radio"/>
  <line x1="111" y1="62" x2="111" y2="14" class="gr-ant"/>
  <text x="140" y="20" class="gr-s gr-ok" text-anchor="start">✓ antenne verticale, au-dessus de l'épaule</text>
  <text x="140" y="70" class="gr-s gr-ok" text-anchor="start">✓ haut du gilet, côté main faible</text>
  <text x="140" y="90" class="gr-s gr-ok" text-anchor="start">✓ PTT déporté devant, main faible</text>
  <text x="140" y="125" class="gr-s gr-ko" text-anchor="start">✗ en bas du dos, dans une poche fermée</text>
  <text x="140" y="145" class="gr-s gr-ko" text-anchor="start">✗ antenne pliée / collée au corps</text>
  <text x="140" y="165" class="gr-s gr-ko" text-anchor="start">✗ corps entre vous et l'autre poste</text>
</svg>`;

const SVG_CORPS = `<svg viewBox="0 0 320 110" class="gr-svg">
  <circle cx="60" cy="55" r="20" class="gr-body"/><rect x="74" y="45" width="8" height="20" class="gr-radio"/>
  <text x="60" y="100" class="gr-s">vous (vue de dessus)</text>
  <path d="M90 55 q10 -12 20 0 t20 0 t20 0 t20 0 t20 0 t20 0" class="gr-wave gr-anim-wave"/>
  <text x="280" y="60" class="gr-t">📻</text><text x="270" y="100" class="gr-s gr-ok">tournez la radio vers lui</text>
  <path d="M40 55 q-6 -8 -12 0 t-12 0" class="gr-wave gr-weak"/>
  <text x="70" y="25" class="gr-s gr-ko">derrière : −10 à −20 dB</text>
</svg>`;

const SVG_LDV = `<svg viewBox="0 0 340 170" class="gr-svg">
  <path d="M0 150 L40 140 L90 140 L150 85 L190 85 L240 140 L340 140 L340 170 L0 170 Z" class="gr-ground"/>
  ${man(30, 140)}${man(300, 140)}
  <line x1="30" y1="118" x2="300" y2="118" class="gr-los gr-ko-line"/>
  <text x="170" y="112" class="gr-s gr-ko">ligne directe coupée par la colline</text>
  <g class="gr-anim-climb">${man(170, 85)}</g>
  <line x1="30" y1="118" x2="170" y2="66" class="gr-los gr-ok-line gr-anim-show"/>
  <line x1="170" y1="66" x2="300" y2="118" class="gr-los gr-ok-line gr-anim-show"/>
  <text x="170" y="40" class="gr-s gr-ok gr-anim-show">sur la crête : les deux le voient → relais</text>
</svg>`;

const SVG_FRESNEL = `<svg viewBox="0 0 340 150" class="gr-svg">
  <rect x="0" y="118" width="340" height="32" class="gr-ground"/>
  <ellipse cx="170" cy="80" rx="140" ry="34" class="gr-fresnel"/>
  <line x1="30" y1="80" x2="310" y2="80" class="gr-los"/>
  <text x="30" y="84" class="gr-t">📻</text><text x="310" y="84" class="gr-t">📻</text>
  <rect x="150" y="96" width="40" height="22" class="gr-bush"/><text x="170" y="112" class="gr-s">haie</text>
  <text x="170" y="40" class="gr-s">zone de Fresnel : à garder dégagée à 60 %</text>
  <text x="170" y="140" class="gr-s">446 MHz, 1 km : ≈ 13 m de rayon au milieu !</text>
</svg>`;

// ------------------------------------------------------------------ contenu

const SECTIONS = [
  {
    id: 'freq', titre: 'Fréquences',
    html: () => `
      <p>Le <strong>PMR446</strong> est la bande UHF libre d'usage en Europe : 16 canaux analogiques espacés de 12,5 kHz.
        Les talkies « grand public » utilisent ces numéros de canal ; sur une UV-5R / AR-152 / DM-32, on programme la fréquence complète.</p>
      <table class="gr-table">
        <thead><tr><th>Canal</th><th>Fréquence (MHz)</th><th>Canal</th><th>Fréquence (MHz)</th></tr></thead>
        <tbody>${PMR.slice(0, 8).map((f, i) => `<tr><td>PMR ${i + 1}</td><td>${mhz(f, 5)}</td><td>PMR ${i + 9}</td><td>${mhz(PMR[i + 8], 5)}</td></tr>`).join('')}</tbody>
      </table>
      <p class="hint">PMR 1 à 8 existent sur tous les postes ; 9 à 16 seulement sur les postes récents (depuis 2018).
        Le canal 8 avec le sous-ton 88,5 Hz sert souvent de canal d'appel : évitez-le pour la partie.</p>
      <div class="gr-warn">⚖️ <strong>Réglementation (ANFR / CEPT)</strong> : en PMR446, 0,5 W maximum, poste homologué PMR446 et antenne non démontable.
        Une UV-5R, une AR-152 ou un poste réglé en « High » n'est pas un poste PMR446 : renseignez-vous et respectez les règles du terrain.</div>
      <details class="gr-details"><summary>Sous-tons CTCSS (codes 1 à 38)</summary>
        <table class="gr-table gr-table-4"><tbody>${Array.from({ length: 10 }, (_, r) => `<tr>${[0, 10, 20, 30].map((c) => {
          const k = r + c;
          return k < 38 ? `<td><b>${k + 1}</b> · ${mhz(CTCSS[k], 1)} Hz</td>` : '<td></td>';
        }).join('')}</tr>`).join('')}</tbody></table>
        <p class="hint">Le « code » d'un talkie PMR (ex. canal 3 code 12) = canal + sous-ton : PMR 3 + 100,0 Hz.</p>
      </details>
      <details class="gr-details"><summary>LPD433 (69 canaux, 10 mW seulement)</summary>
        <table class="gr-table gr-table-4"><tbody>${Array.from({ length: 18 }, (_, r) => `<tr>${[0, 18, 36, 54].map((c) => {
          const k = r + c;
          return k < 69 ? `<td><b>${k + 1}</b> · ${mhz(LPD[k], 3)}</td>` : '<td></td>';
        }).join('')}</tr>`).join('')}</tbody></table>
        <p class="hint">Bande partagée avec les télécommandes et les radioamateurs (430-440 MHz) : portée très faible à 10 mW.</p>
      </details>`,
  },
  {
    id: 'reglages', titre: 'Réglages',
    html: () => `
      ${card('Puissance (POW / TXP : High / Low)', 'Plus de watts = un peu plus de portée, mais pas proportionnellement : doubler la puissance ne gagne que ~3 dB. La batterie se vide beaucoup plus vite en High. L\'antenne et la hauteur comptent bien plus.', SVG_PUISSANCE)}
      ${card('Squelch (SQL, 0 à 9)', 'Coupe le souffle quand personne ne parle. Trop bas : souffle permanent. Trop haut : les postes lointains ou faibles ne sont plus entendus. Le haut-parleur s\'ouvre seulement si le signal dépasse le seuil.', SVG_SQUELCH)}
      ${card('Sous-ton CTCSS / DCS (R-CTCS, T-CTCS, R-DCS, T-DCS)', 'Un son très grave (67 à 250 Hz) inaudible est ajouté à votre voix. Le poste qui a le même sous-ton s\'ouvre, les autres restent muets. Ce n\'est PAS un cryptage : tout le monde sur la fréquence sans sous-ton vous entend. Réglez le même en émission (T) et réception (R).', SVG_CTCSS)}
      ${card('Largeur de bande (W/N, WN, BW)', 'Wide = 25 kHz, Narrow = 12,5 kHz. Le PMR446 est en Narrow : en Wide vous débordez sur le canal voisin et votre voix sort trop fort / saturée chez les postes PMR.', SVG_BANDE)}
      ${card('Double veille (TDR, DW)', 'Écoute alternativement deux canaux (ex. escouade + commandement). Pratique, mais un message peut être manqué au moment où la radio est sur l\'autre canal.', SVG_TDR)}
      <div class="gr-grid">
        ${mini('Pas (STEP)', 'Incrément des flèches en mode fréquence. PMR446 : 6,25 ou 12,5 kHz.')}
        ${mini('VOX', 'Émission déclenchée par la voix, sans appuyer. Se déclenche au moindre bruit (tir, essoufflement) : à éviter en partie.')}
        ${mini('Économiseur (SAVE)', 'Coupe le récepteur par intervalles pour durer plus. Risque de perdre le début des messages : 1:1 ou OFF.')}
        ${mini('TOT (Time-out)', 'Coupe l\'émission après X secondes. Évite de bloquer le canal si le PTT reste coincé : 30 à 60 s.')}
        ${mini('Roger beep', 'Bip en fin de message. Signale la fin, mais trahit votre position et agace : OFF.')}
        ${mini('Bip touches (BEEP)', 'Son à chaque touche : OFF pour rester discret.')}
        ${mini('Annonce vocale (VOICE)', 'La radio annonce les menus à haute voix : OFF sur le terrain.')}
        ${mini('Rétroéclairage (ABR, LED)', 'Écran allumé X secondes : court (5 s) la nuit pour ne pas être repéré.')}
        ${mini('Verrouillage (LOCK, #)', 'Bloque le clavier : évite de changer de canal en rampant.')}
        ${mini('Scan', 'Balaye les canaux pour trouver une activité. Utile pour retrouver son équipe, pas pendant le jeu.')}
        ${mini('Décalage (OFFSET, SFT-D)', 'Émettre sur une autre fréquence que la réception (relais radioamateurs). En airsoft : OFF.')}
        ${mini('Canal / Fréquence (VFO / MR)', 'MR = canaux mémorisés (recommandé, on ne se trompe pas) ; VFO = saisie libre de fréquence.')}
      </div>
      <p class="hint">Le pas-à-pas de chaque réglage, touche par touche, est dans Docu → RÉGLAGES RADIO.</p>`,
  },
  {
    id: 'reco', titre: 'Recommandés',
    html: () => `
      <p>Réglages conseillés pour une partie (tous les postes de l'équipe réglés <strong>pareil</strong>) :</p>
      <table class="gr-table">
        <thead><tr><th>Réglage</th><th>Valeur</th><th>Pourquoi</th></tr></thead>
        <tbody>
          ${row('Fréquence', 'Un canal PMR par escouade, un pour le commandement', 'éviter que tout le monde parle sur le même canal')}
          ${row('Mode', 'Canaux mémorisés (MR), nommés', 'on change de canal sans se tromper')}
          ${row('Largeur', 'Narrow (N)', 'norme PMR446, pas de débordement')}
          ${row('Sous-ton', 'Le même CTCSS pour l\'équipe (ex. 88,5 Hz ou 100,0 Hz)', 'filtre les autres groupes du terrain')}
          ${row('Squelch', '3 à 4', 'assez bas pour entendre les postes lointains')}
          ${row('Puissance', 'Low par défaut (règles PMR / terrain)', 'batterie + réglementation ; High uniquement si autorisé')}
          ${row('VOX', 'OFF', 'déclenchements intempestifs')}
          ${row('Double veille', 'OFF (ON seulement pour les chefs)', 'ne pas rater de message')}
          ${row('Économiseur', '1:1 ou OFF', 'ne pas couper le début des messages')}
          ${row('Roger beep, bip touches, voix', 'OFF', 'discrétion')}
          ${row('TOT', '60 s', 'PTT coincé = canal bloqué')}
          ${row('Rétroéclairage', '5 s', 'discrétion de nuit')}
          ${row('Verrouillage', 'ON en jeu', 'pas de changement de canal accidentel')}
        </tbody>
      </table>
      <div class="gr-tip">🔋 Chargez la veille, emportez une batterie de rechange (une partie de 6 h en High vide une UV-5R).
        Faites un <strong>essai radio</strong> avec toute l'équipe avant le début : « Alpha 1, test radio, comment me recevez-vous ? »</div>`,
  },
  {
    id: 'port', titre: 'Porter la radio',
    html: () => `
      ${card('Où placer la radio sur le gilet', 'En haut du gilet (épaule, poche radio haute ou « wing » côté main faible), antenne verticale et qui dépasse de l\'épaule. Le PTT déporté se fixe devant, accessible de la main faible : la main forte reste sur la réplique. Les câbles passent dans le MOLLE sans gêner l\'épaulement, les chargeurs ni la sangle.', SVG_PORT)}
      ${card('Le corps bloque l\'onde', 'Le corps humain (surtout en UHF) absorbe le signal : quand l\'autre poste est derrière vous, vous perdez 10 à 20 dB, soit la moitié de la portée ou plus. Pour une liaison difficile, tournez-vous face à la direction de l\'autre poste, ou sortez la radio du gilet et tenez-la haute.', SVG_CORPS)}
      ${card('Comment rayonne l\'antenne', 'L\'antenne envoie l\'onde tout autour d\'elle, pas par sa pointe. Antenne verticale chez les deux joueurs = meilleure liaison. Pointer l\'antenne vers l\'autre poste est la PIRE position. Une antenne couchée à l\'horizontale perd beaucoup face à une antenne verticale.', SVG_LOBE)}
      <div class="gr-grid">
        ${mini('Distance au corps', 'Une antenne qui touche le corps se désaccorde : la portée peut s\'effondrer. Gardez quelques cm entre l\'antenne et vous.')}
        ${mini('Ne la tenez pas', 'Ne serrez pas l\'antenne dans la main pour émettre : tenez le boîtier.')}
        ${mini('Antenne plus longue', 'Une antenne de 40 à 50 cm (ex. NA-771, Abbree 48 cm) gagne beaucoup sur l\'antenne d\'origine, surtout en VHF. Voir Docu → CARTE DE PORTÉE.')}
        ${mini('Déport d\'antenne', 'Un câble de déport permet de mettre la radio dans le dos et l\'antenne en haut de l\'épaule : le meilleur des deux.')}
        ${mini('Contrepoids', 'Un fil d\'environ 50 cm (VHF) ou 17 cm (UHF) relié à la masse de l\'antenne (« tiger tail ») améliore nettement une antenne de portatif.')}
        ${mini('Micro', 'Parlez à 3-5 cm du micro, sur le côté, sans crier : une voix saturée est moins compréhensible.')}
        ${mini('Oreillette', 'Une oreillette évite que l\'adversaire entende votre radio et vous permet d\'entendre en plein échange de tirs.')}
        ${mini('Pluie, sueur', 'Fermez les caches des prises jack ; un connecteur humide crache et émet tout seul.')}
      </div>`,
  },
  {
    id: 'ldv', titre: 'Ligne de vue',
    html: () => `
      <p>En VHF et UHF, l'onde voyage presque en <strong>ligne droite</strong> : si vous ne « voyez » pas l'autre poste (colline, bâtiment, talus),
        le signal passe mal ou pas du tout. Elle contourne un peu les obstacles (diffraction) mais perd beaucoup à chaque fois.</p>
      ${card('Prendre de la hauteur', 'Une colline entre deux joueurs coupe la liaison. Monter sur la crête rétablit la vue des deux côtés : ce joueur peut relayer les messages. Même 1 à 2 m de plus (talus, rocher, étage) changent tout.', SVG_LDV)}
      ${card('La zone de Fresnel', 'Le signal n\'utilise pas qu\'un trait : il occupe un « fuseau » autour de la ligne directe. Si le sol, une haie ou des voitures entrent dans ce fuseau, le signal baisse même si vous voyez l\'autre joueur. À 446 MHz sur 1 km, le fuseau fait environ 13 m de rayon au milieu : avec des antennes à 1,65 m, le sol en mange une grande partie. C\'est pour cela que la hauteur de l\'antenne compte autant.', SVG_FRESNEL)}
      <div class="gr-grid">
        ${mini('Horizon radio', 'Deux joueurs debout sur un terrain parfaitement plat : environ 10 km au maximum, à cause de la courbure de la Terre. En pratique, bien moins.')}
        ${mini('Forêt', 'Le feuillage absorbe le signal, surtout mouillé. Placez-vous en lisière ou dans une clairière pour émettre. La VHF traverse mieux la végétation que l\'UHF.')}
        ${mini('Bâtiments', 'L\'UHF passe mieux par les portes et fenêtres (longueur d\'onde de 67 cm). Pour sortir d\'un bâtiment, approchez-vous d\'une ouverture ou montez d\'un étage.')}
        ${mini('Fossé, tranchée', 'Allongé ou dans un creux, vous perdez énormément : redressez-vous ou levez la radio quelques secondes pour émettre.')}
        ${mini('Relais humain', 'Un joueur placé en hauteur entre les deux groupes répète les messages : « Bravo, de Charlie, relayez à Alpha… ».')}
        ${mini('Si ça ne passe pas', '1) se tourner face à l\'autre, 2) se relever / monter, 3) se décaler de quelques mètres (zones mortes), 4) passer en High si autorisé, 5) relais.')}
      </div>
      <p class="hint">Pour une zone de portée calculée sur votre terrain (relief, forêts, villes) : Docu → CARTE DE PORTÉE.</p>`,
  },
  {
    id: 'proc', titre: 'Procédure',
    html: () => `
      <div class="gr-steps">
        ${step(1, 'Écouter', 'Vérifiez que personne ne parle avant d\'appuyer.')}
        ${step(2, 'Appuyer, attendre 1 s', 'Le sous-ton et la radio en face ont besoin d\'un instant : le premier mot est sinon coupé.')}
        ${step(3, 'Appeler', '« Alpha, de Bravo 2 » : qui vous appelez, puis qui vous êtes.')}
        ${step(4, 'Message court', 'Une idée par message. Lieu, quoi, combien. Épelez si besoin (Alpha, Bravo, Charlie…).')}
        ${step(5, 'Terminer', '« À vous » = j\'attends une réponse ; « Terminé » = fin de l\'échange. Relâchez le PTT.')}
      </div>
      <div class="gr-grid">
        ${mini('Collationner', 'Répétez l\'essentiel d\'un ordre reçu pour confirmer : « Compris, je me replie au POI 3 ».')}
        ${mini('Un seul à la fois', 'Si deux personnes émettent ensemble, personne n\'entend rien (ou un sifflement).')}
        ${mini('Chiffres', 'Dites les nombres chiffre par chiffre : « trois – cinq » pour 35.')}
        ${mini('Urgence réelle', 'Blessé, danger réel : dites « URGENCE RÉELLE » puis utilisez le triangle rouge de l\'app.')}
      </div>`,
  },
];

function card(titre, texte, svg) {
  return `<div class="gr-card"><div class="gr-card-txt"><h3>${titre}</h3><p>${texte}</p></div>${svg ? `<div class="gr-card-fig">${svg}</div>` : ''}</div>`;
}
const mini = (t, x) => `<div class="gr-mini"><h4>${t}</h4><p>${x}</p></div>`;
const row = (a, b, c) => `<tr><td><b>${a}</b></td><td>${b}</td><td>${c}</td></tr>`;
const step = (n, t, x) => `<div class="gr-step"><span>${n}</span><div><h4>${t}</h4><p>${x}</p></div></div>`;

let current = 'freq';

export function renderGuideRadio(main) {
  main.innerHTML = `
    <div class="gr-wrap">
      <div class="gr-head">
        <a class="act act-back gr-back" href="#/docu">←</a>
        <h1 class="screen-title">Guide radio</h1>
      </div>
      <div class="gr-tabs">${SECTIONS.map((s) => `<button class="btn-choice" data-sec="${s.id}">${s.titre}</button>`).join('')}</div>
      <div class="gr-body-wrap" id="gr-body"></div>
    </div>`;
  const draw = () => {
    $$('[data-sec]', main).forEach((b) => b.classList.toggle('selected', b.dataset.sec === current));
    const body = $('#gr-body', main);
    body.innerHTML = SECTIONS.find((s) => s.id === current).html();
    body.scrollTop = 0;
  };
  $('.gr-tabs', main).addEventListener('click', (e) => {
    const b = e.target.closest('[data-sec]');
    if (!b) return;
    navigator.vibrate?.(10);
    current = b.dataset.sec;
    draw();
  });
  draw();
}
