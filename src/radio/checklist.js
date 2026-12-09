// Check-list radio (Docu → Guide radio → Check-list) : quoi préparer avant, le jour J, pendant et après une partie.
// Items généraux + items propres au modèle choisi, et estimation de l'autonomie de la batterie.
import { SPECS } from './portee.js';

/**
 * Batterie et équipement d'origine par radio. mah = capacité annoncée d'origine (souvent optimiste : l'utilisateur
 * peut la corriger), prog = moyen de programmation, ptt = prise accessoires, ant = connecteur d'antenne.
 */
export const EQUIPEMENT = {
  uv5r: { mah: 1800, charge: 'socle chargeur', prog: 'CHIRP', ptt: 'Kenwood 2 broches', ant: 'SMA femelle (antenne SMA mâle)' },
  uv82: { mah: 1800, charge: 'socle chargeur', prog: 'CHIRP', ptt: 'Kenwood 2 broches', ant: 'SMA femelle (antenne SMA mâle)' },
  uv25: { mah: 2500, charge: 'socle chargeur ou USB-C', prog: 'CHIRP / logiciel Baofeng', ptt: 'Kenwood 2 broches', ant: 'SMA femelle (antenne SMA mâle)', bandeEu: true },
  dm32: { mah: 2200, charge: 'socle chargeur', prog: 'CPS (logiciel de programmation)', ptt: 'Kenwood 2 broches', ant: 'SMA femelle (antenne SMA mâle)', dmr: true },
  ar152: { mah: 12000, charge: 'chargeur fourni', prog: 'CHIRP / logiciel Abbree', ptt: '6 broches (NATO / U-229)', ant: 'SMA / TNC selon version', fort: true },
  prc152: { mah: 6000, charge: 'chargeur fourni', prog: 'logiciel TCA', ptt: '6 broches (NATO / U-229)', ant: 'TNC / SMA selon version' },
  fcs152: { mah: 3400, charge: 'chargeur fourni', prog: 'KDU ou logiciel FCS', ptt: '6 broches (NATO / U-229)', ant: 'TNC' },
  prc148: { mah: 5200, charge: 'chargeur 18650 / fourni', prog: 'logiciel TCA', ptt: '6 broches (NATO / U-229)', ant: 'TNC' },
  prc148tri: { mah: 5200, charge: 'chargeur fourni', prog: 'logiciel TRI', ptt: '6 broches (NATO / U-229)', ant: 'TNC' },
  prc117: { mah: 10000, charge: 'chargeur fourni', prog: 'KDU ou logiciel TCA', ptt: '6 broches (NATO / U-229)', ant: 'TNC / BNC selon version', fort: true },
  hd1: { mah: 3200, charge: 'socle chargeur', prog: 'CPS (logiciel de programmation)', ptt: 'Kenwood 2 broches', ant: 'SMA femelle (antenne SMA mâle)', dmr: true },
  hd2: { mah: 2600, charge: 'socle chargeur ou USB-C', prog: 'CPS (logiciel de programmation)', ptt: 'Kenwood 2 broches', ant: 'SMA femelle (antenne SMA mâle)', dmr: true },
};

/** Durées de partie proposées (h). */
export const DUREES = [[4, 'Demi-journée (4 h)'], [8, 'Journée (8 h)'], [24, 'Op 24 h'], [48, 'Op 48 h']];

const V = 7.4; // batterie 2 cellules Li-ion
const RENDEMENT = 0.4; // ampli d'émission d'un portatif
const I_RX = 0.35; // A, réception avec haut-parleur
const I_VEILLE = 0.07; // A, veille (économiseur actif)
const UTILE = 0.85; // capacité réellement utilisable (vieillissement, froid)
/** Profils de trafic : part du temps en émission / réception / veille. */
export const PROFILS = { calme: [0.05, 0.15, 0.8], intense: [0.1, 0.3, 0.6] };

/** Autonomie estimée (h) pour une puissance réelle w (W), une capacité mah et un profil. */
export function autonomie(w, mah, profil = PROFILS.calme) {
  const [tx, rx, veille] = profil;
  const iTx = w / (V * RENDEMENT) + 0.15;
  return ((mah / 1000) * UTILE) / (tx * iTx + rx * I_RX + veille * I_VEILLE);
}

/** Puissance réelle la plus haute / la plus basse d'une radio (UHF, cas airsoft). */
export function puissances(id) {
  const v = Object.values(SPECS[id]?.uhf ?? { a: 4, b: 1 });
  return { haute: Math.max(...v), basse: Math.min(...v) };
}

/**
 * Bilan batterie : autonomie en puissance haute (trafic intense, cas défavorable) et basse (trafic calme),
 * nombre de batteries de rechange conseillé pour la durée de partie (marge 20 %).
 */
export function bilanBatterie(id, mah, duree) {
  const p = puissances(id);
  const pire = autonomie(p.haute, mah, PROFILS.intense);
  const mieux = autonomie(p.basse, mah, PROFILS.calme);
  const moyen = autonomie(p.basse, mah, PROFILS.intense);
  return { pire, mieux, moyen, rechanges: Math.max(0, Math.ceil((duree * 1.2) / moyen) - 1) };
}

const h = (v) => (v >= 10 ? Math.round(v) : Math.round(v * 2) / 2).toString().replace('.', ',');
export const heures = h;

/**
 * Items de la check-list, par phase. id stable (pour mémoriser les cases cochées).
 * @param {string|null} radioId null = général
 */
export function items(radioId, duree, mah) {
  const e = radioId ? EQUIPEMENT[radioId] : null;
  const b = radioId ? bilanBatterie(radioId, mah, duree) : null;
  const L = (id, txt, cond = true) => (cond ? [{ id, txt }] : []);
  return [
    {
      id: 'avant', titre: 'Avant la partie (la veille)', items: [
        ...L('charge', 'Charger toutes les batteries à 100 %' + (e ? ` (${e.charge})` : '')),
        ...L('rechange', b ? (b.rechanges ? `Prévoir ${b.rechanges} batterie${b.rechanges > 1 ? 's' : ''} de rechange chargée${b.rechanges > 1 ? 's' : ''} (autonomie ≈ ${h(b.moyen)} h en puissance basse, trafic intense)`
          : `Batterie de rechange facultative (autonomie ≈ ${h(b.moyen)} h, suffisante pour ${duree} h)`) : 'Prévoir une batterie de rechange pour une journée entière ou plus'),
        ...L('prog', `Programmer les canaux de la partie (équipe, commandement, orga)${e ? ` : ${e.prog}` : ''}`),
        ...L('dmr', 'DMR : ID radio unique, contacts / groupes d\'appel, Color Code et Time Slot identiques à l\'équipe', !e || !!e.dmr),
        ...L('ctcss', 'Sous-tons CTCSS / DCS identiques à toute l\'équipe (ou aucun)'),
        ...L('narrow', 'Largeur de bande Narrow (12,5 kHz) sur les canaux PMR446'),
        ...L('bande', 'Vérifier que les fréquences de la partie sont dans la bande d\'émission de votre version (version européenne limitée)', !!e?.bandeEu),
        ...L('antenne', `Antenne vissée à fond, non pliée ni abîmée${e ? ` (connecteur ${e.ant})` : ' (connecteur SMA / TNC adapté)'}`),
        ...L('ptt', `Tester PTT déporté / casque / oreillette${e ? ` (prise ${e.ptt})` : ''} et leurs câbles`),
        ...L('essai', 'Faire un essai d\'émission / réception avec un coéquipier'),
        ...L('etiquette', 'Étiqueter la radio et la batterie (nom, équipe)'),
        ...L('sac', 'Chargeur, câbles' + (e?.charge.includes('USB') ? ', batterie externe USB' : '') + ' et accessoires dans le sac'),
      ],
    },
    {
      id: 'jourj', titre: 'Le jour J, avant le début', items: [
        ...L('batt', 'Allumer : batterie pleine affichée'),
        ...L('canal', 'Canal / fréquence de la partie sélectionné (vérifier au briefing, onglet Canaux de l\'app)'),
        ...L('check', 'Radio-check avec l\'équipe : « Radio check, comment me recevez-vous ? »'),
        ...L('volume', 'Volume et squelch réglés (souffle coupé, postes faibles encore audibles)'),
        ...L('puissance', 'Puissance basse par défaut, haute seulement si besoin' + (e?.fort ? ' (radio puissante : batterie et voisinage)' : '')),
        ...L('discret', 'Bips de touches, lampe et voyants coupés si besoin de discrétion'),
        ...L('verrou', 'Clavier verrouillé'),
        ...L('port', 'Radio en haut du gilet, antenne verticale, PTT accessible de la main faible'),
        ...L('urgence', 'Canal orga / urgence noté et connu de tous'),
      ],
    },
    {
      id: 'pendant', titre: 'Pendant la partie', items: [
        ...L('bref', 'Messages brefs : indicatif, message, « terminé »'),
        ...L('surv', 'Surveiller le niveau de batterie, changer à la pause'),
        ...L('hauteur', 'Liaison difficile : prendre de la hauteur, se tourner vers l\'autre poste'),
        ...L('antv', 'Garder l\'antenne verticale, ne pas la plier ni la coucher'),
        ...L('pluie', 'Pluie : caches des prises fermés, radio sous le gilet si possible'),
        ...L('reelle', 'Urgence réelle : dire « URGENCE RÉELLE » puis utiliser le triangle rouge de l\'app'),
      ],
    },
    {
      id: 'apres', titre: 'Après la partie', items: [
        ...L('off', 'Éteindre la radio'),
        ...L('sec', 'Nettoyer et sécher (boue, pluie) ; retirer la batterie si la radio est mouillée'),
        ...L('recharge', 'Recharger les batteries (ne pas les stocker vides)'),
        ...L('stock', 'Stockage long : batteries à environ 50-60 %, au sec et au frais'),
        ...L('materiel', 'Vérifier antenne, PTT et câbles, tout ranger ensemble'),
        ...L('notes', 'Noter les problèmes (canal brouillé, portée, réglages) pour la prochaine partie'),
      ],
    },
  ];
}
