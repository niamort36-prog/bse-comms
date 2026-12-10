// Check-list radio (Docu → Guide radio → Check-list) : quoi préparer avant, le jour J, pendant et après une partie.
// Items généraux + items propres au modèle choisi, et estimation de l'autonomie de la batterie.
import { SPECS } from './portee.js';

/**
 * Batterie et équipement d'origine par radio (recherche web, déc. 2026) : mah = capacité annoncée, v = tension (V),
 * prog = moyen de programmation, ptt = prise accessoires, ant = connecteur d'antenne SUR LA RADIO.
 * Baofeng / Abbree / Ailunce : radio SMA mâle, antennes SMA femelle (vendues « SMA-F pour Baofeng »).
 * Répliques PRC (TCA, FCS) : boîtier de 4 accus 18650 (8,4 V) → capacité selon les accus utilisés (≈ 5000 mAh).
 * L'utilisateur peut corriger la capacité dans la check-list.
 */
const SMA_M = 'SMA mâle (antenne SMA femelle)';
export const EQUIPEMENT = {
  // Batterie BL-5 1800 mAh 7,4 V
  uv5r: { mah: 1800, v: 7.4, charge: 'socle chargeur', prog: 'CHIRP', ptt: 'Kenwood 2 broches (K1)', ant: SMA_M },
  // Batterie BL-8 1800 mAh (2800 mAh en option)
  uv82: { mah: 1800, v: 7.4, charge: 'socle chargeur', prog: 'CHIRP', ptt: 'Kenwood 2 broches (K1)', ant: SMA_M },
  // Batterie BL-25UV 5200 mAh 7,4 V, prise USB-C (baofengradio.com)
  uv25: { mah: 5200, v: 7.4, charge: 'socle chargeur ou USB-C de la batterie', prog: 'CHIRP / logiciel Baofeng', ptt: 'Kenwood 2 broches (K1)', ant: SMA_M, bandeEu: true },
  // Batterie BC-32UV 2500 mAh 7,4 V, USB-C ; SMA mâle sur la radio (miklor)
  dm32: { mah: 2500, v: 7.4, charge: 'socle chargeur ou USB-C de la batterie', prog: 'CPS (logiciel de programmation)', ptt: 'Kenwood 2 broches (K1)', ant: SMA_M, dmr: true },
  // Annoncée 12 000 mAh en 3,7 V (une cellule) ; prise K1, adaptateurs U94 « K1 »
  ar152: { mah: 12000, v: 3.7, charge: 'chargeur fourni', prog: 'CHIRP / logiciel Abbree', ptt: 'Kenwood 2 broches (K1)', ant: SMA_M, fort: true },
  // Réplique : boîtier 4 × 18650 (8,4 V), antenne TNC comme l'original
  prc152: { mah: 5000, v: 7.4, charge: 'chargeur d’accus 18650', prog: 'logiciel TCA', ptt: '6 broches (NATO / U-229)', ant: 'TNC', accus: true },
  // Notice TRI : 12,6 V ou 8,4 V ; boîtier 6 × 18650 (3S), ≈ 60-70 Wh estimés (longview.be), capacité non publiée
  prc152tri: { mah: 5000, v: 11.1, charge: 'chargeur fourni', prog: 'logiciel TRI (port de données)', ptt: '6 broches (NATO / U-229)', ant: 'TNC' },
  // Livrée avec station d'accueil, boîtier batterie et 4 accus 18650
  fcs152: { mah: 5000, v: 7.4, charge: 'station d’accueil fournie', prog: 'KDU ou logiciel FCS', ptt: '6 broches (NATO / U-229)', ant: 'TNC', accus: true },
  prc148: { mah: 5000, v: 7.4, charge: 'chargeur d’accus 18650', prog: 'logiciel TCA', ptt: '6 broches (NATO / U-229)', ant: 'TNC', accus: true },
  // Batterie 12 V 4800 mAh (test haho.online)
  prc148tri: { mah: 4800, v: 11.1, charge: 'chargeur fourni', prog: 'logiciel TRI', ptt: '6 broches (NATO / U-229)', ant: 'TNC' },
  // Réplique sac à dos, aucune capacité publiée : estimation
  prc117: { mah: 10000, v: 7.4, charge: 'chargeur fourni', prog: 'KDU ou logiciel TCA', ptt: '6 broches (NATO / U-229)', ant: 'TNC', fort: true },
  // Batterie d'origine 3200 mAh 7,4 V, commune HD1 / HD2
  hd1: { mah: 3200, v: 7.4, charge: 'socle chargeur', prog: 'CPS (logiciel de programmation)', ptt: 'Kenwood 2 broches (K1)', ant: SMA_M, dmr: true },
  hd2: { mah: 3200, v: 7.4, charge: 'socle chargeur ou USB-C de la batterie', prog: 'CPS (logiciel de programmation)', ptt: 'Kenwood 2 broches (K1)', ant: SMA_M, dmr: true },
};

/** Durées de partie proposées (h). */
export const DUREES = [[4, 'Demi-journée (4 h)'], [8, 'Journée (8 h)'], [24, 'Op 24 h'], [48, 'Op 48 h']];

const RENDEMENT = 0.4; // ampli d'émission d'un portatif
const I_RX = 0.35; // A, réception avec haut-parleur
const I_VEILLE = 0.07; // A, veille (économiseur actif)
const UTILE = 0.85; // capacité réellement utilisable (vieillissement, froid)
/** Profils de trafic : part du temps en émission / réception / veille. */
export const PROFILS = { calme: [0.05, 0.15, 0.8], intense: [0.1, 0.3, 0.6] };

/** Autonomie estimée (h) pour une puissance réelle w (W), une capacité mah et un profil. */
export function autonomie(w, mah, profil = PROFILS.calme, v = 7.4) {
  const [tx, rx, veille] = profil;
  // Courants de réception / veille donnés pour 7,4 V : à puissance consommée égale, ils varient comme 1 / tension
  const k = 7.4 / v;
  const iTx = w / (v * RENDEMENT) + 0.15 * k;
  return ((mah / 1000) * UTILE) / (tx * iTx + k * (rx * I_RX + veille * I_VEILLE));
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
  const v = EQUIPEMENT[id]?.v ?? 7.4;
  const pire = autonomie(p.haute, mah, PROFILS.intense, v);
  const mieux = autonomie(p.basse, mah, PROFILS.calme, v);
  const moyen = autonomie(p.basse, mah, PROFILS.intense, v);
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
        ...L('accus', 'Accus 18650 de bonne qualité et appairés (même modèle, même charge), polarité vérifiée dans le boîtier', !!e?.accus),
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
