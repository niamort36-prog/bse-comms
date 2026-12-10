// FAQ par modèle de radio : [question, réponse]. Affichée sous la liste des procédures.
// Réponses tirées des notices utilisées pour chaque modèle (voir l'en-tête de src/radio/models/*.js)
// et de règles générales valables pour toutes les radios.

// Questions communes, reprises dans plusieurs radios analogiques
const ENTENDS_RIEN = ['Je n\'entends pas les autres (ou eux ne m\'entendent pas) : que vérifier ?',
  'Dans l\'ordre : même fréquence, même sous-ton CTCSS / DCS (ou aucun des deux côtés), même bande étroite / large, '
  + 'squelch pas trop haut, clavier ou canal pas en émission bloquée, volume monté. Un sous-ton différent coupe le son sans autre signe.'];
const CTCSS = ['À quoi sert le CTCSS (sous-ton) ?',
  'C\'est une tonalité inaudible envoyée avec la voix. La radio ne s\'ouvre que si elle reçoit le bon sous-ton : '
  + 'cela filtre les autres équipes sur la même fréquence, mais ne rend pas la conversation privée (tout le monde peut écouter sans sous-ton).'];
const PORTEE = ['Quelle portée en airsoft ?',
  'Elle dépend surtout du terrain et de l\'antenne, bien plus que de la puissance : de quelques centaines de mètres en forêt ou en bâtiment '
  + 'à plusieurs kilomètres à vue. L\'outil « Portée » de l\'app permet de l\'estimer pour ce modèle.'];
const PMR = ['Puis-je l\'utiliser sur les fréquences PMR446 ?',
  'Techniquement oui (446,00625 à 446,19375 MHz, bande étroite, puissance basse). Légalement, en Europe, seuls les postes PMR446 homologués '
  + '(0,5 W, antenne fixe) y sont autorisés sans licence : renseignez-vous auprès de l\'organisateur et de la réglementation (ANFR).'];
const NARROW = ['Bande étroite ou large : laquelle choisir ?',
  'Étroite (N, 12,5 kHz) pour le PMR446 et la plupart des réseaux airsoft ; large (W, 25 kHz) seulement si les autres radios sont en large. '
  + 'Un écart donne un son faible ou saturé.'];
const DMR_ANALOG = ['Puis-je parler avec une radio analogique (Baofeng UV-5R, PMR…) ?',
  'Oui, mais uniquement sur un canal analogique (FM). En numérique (DMR), une radio analogique n\'entend qu\'un grésillement. '
  + 'Pour un réseau mixte, utilisez un canal analogique commun.'];
const DMR_RULE = ['Pourquoi je n\'entends pas les autres en DMR ?',
  'En DMR il faut quatre réglages identiques : fréquence, code couleur (CC), slot (1 ou 2) et groupe d\'appel (n° de groupe). '
  + 'Un seul écart suffit pour ne rien entendre. Voir la procédure « Créer un groupe d\'appel ».'];

export const FAQ = {
  uv5r: [
    ['Comment passer du mode canal au mode fréquence ?', 'Touche VFO/MR (orange). Les réglages de fréquence, sous-ton et mémoire se font en mode Fréquence, sur la ligne A.'],
    ['Pourquoi la fréquence tapée change toute seule ?', 'L\'UV-5R arrondit au pas réglé (menu 1 STEP). Pour le PMR446 (pas de 6,25 kHz), réglez STEP sur 6.25K avant de taper la fréquence.'],
    ['Le clavier ne répond plus : que faire ?', 'Il est verrouillé : appui long sur # jusqu\'à la disparition de la clé à l\'écran.'],
    ['Comment changer la puissance rapidement ?', 'En mode canal, appui court sur # bascule entre High et Low ; sinon menu 2 TXP.'],
    ['À quoi servent les touches latérales ?', 'CALL (orange) : radio FM ; MONI : lampe torche (appui court) et ouverture du squelch (appui long) ; PTT : émettre.'],
    ['Comment la programmer plus vite ?', 'Avec un câble USB de programmation et le logiciel gratuit CHIRP : on prépare tous les canaux sur ordinateur puis on les envoie à la radio.'],
    ENTENDS_RIEN, CTCSS, NARROW, PMR, PORTEE,
  ],
  uv82: [
    ['À quoi servent les deux PTT ?', 'PTT-A émet sur la ligne du haut, PTT-B sur la ligne choisie (en double veille). Pratique pour deux réseaux : équipe et commandement.'],
    ['Où est la touche VFO/MR ?', 'Il n\'y en a pas : maintenez MENU en allumant la radio pour passer d\'un mode à l\'autre.'],
    ['Comment changer de ligne A / B ?', 'Touche EXIT/AB (appui court). Il n\'y a pas de touche BAND : la fréquence VHF ou UHF se tape directement.'],
    ['À quoi servent F et M sur le côté ?', 'F (CALL) : radio FM, alarme en appui long. M (MONI) : lampe torche et ouverture du squelch.'],
    ['Les menus sont-ils les mêmes que l\'UV-5R ?', 'Oui, même logiciel (menus 0 à 41) : les habitudes et le logiciel CHIRP se transposent.'],
    ENTENDS_RIEN, CTCSS, NARROW, PMR, PORTEE,
  ],
  uv25: [
    ['Comment la recharger ?', 'Par le socle chargeur ou directement par la prise USB-C de la batterie.'],
    ['Comment passer en mode Fréquence / Canal ?', 'Appui long sur MENU (MENU/VFO-MR). En mode canal, tapez le n° sur 3 chiffres (0 1 2 → canal 12).'],
    ['Combien de chiffres pour une fréquence ?', '8 chiffres : 436.61250 → 4 3 6 6 1 2 5 0.'],
    ['Pourquoi je ne peux pas émettre sur certaines fréquences ?', 'La version européenne n\'émet qu\'en 144-146 MHz et 430-440 MHz ; elle reçoit plus large. Le PMR446 (446 MHz) est hors bande d\'émission sur cette version.'],
    ['À quoi servent SK1, SK2, SK3 ?', 'SK1 : recherche de fréquence ; SK2 : radio FM / moniteur ; SK3 : lampe / alarme.'],
    ['Comment verrouiller le clavier ?', 'Appui long sur ✱.'],
    ENTENDS_RIEN, CTCSS, NARROW, PORTEE,
  ],
  dm32: [
    ['Fait-elle du numérique ?', 'Oui : DMR (Tier II) et analogique FM. Le type de chaque canal (analogique, numérique ou mixte) se règle dans Channel Set → Channel Type.'],
    DMR_RULE, DMR_ANALOG,
    ['Que sont les zones ?', 'Des dossiers de canaux (ex. AIRSOFT, PMR446, RELAIS). On change de zone par le menu Zone, puis de canal avec le sélecteur du dessus.'],
    ['Comment programmer beaucoup de canaux ?', 'Par le logiciel de programmation (CPS) et un câble : canaux, zones, contacts et listes de groupes se préparent sur ordinateur.'],
    ['À quoi servent P1 et P2 ?', 'Ce sont les deux côtés de la grande bascule : des touches de fonction dont le rôle dépend de la programmation (voir les procédures et le CPS).'],
    CTCSS, PORTEE,
  ],
  ar152: [
    ['Fait-elle du numérique ?', 'Non : l\'AR-152 est analogique (FM). Elle reprend seulement le format d\'une PRC-152.'],
    ['Comment changer de banque ?', 'Les 1000 canaux sont rangés en 10 banques : procédure « Changer de banque (BANK) ».'],
    ['Combien de chiffres pour une fréquence ?', '8 chiffres (MHz + 5 décimales).'],
    ['Le numéro de menu ne correspond pas à la notice ?', 'Le manuel numérote différemment certains menus selon les pages : fiez-vous au nom affiché à l\'écran avant de valider.'],
    ['À quoi sert le petit bouton orange du dessus ?', 'C\'est la touche TK (programmable), voir « Lampe, moniteur, radio FM, recherche, alarme ».'],
    ENTENDS_RIEN, CTCSS, NARROW, PMR, PORTEE,
  ],
  prc152: [
    ['Est-ce une vraie PRC-152 ?', 'Non : la TCA PRC-152A est une réplique analogique VHF / UHF. Elle n\'a ni chiffrement ni modes militaires.'],
    ['Comment entrer dans le menu ?', 'ENT, puis PRE + / − pour choisir, ENT pour valider (guide TCA p. 18-19).'],
    ['Comment fonctionnent les raccourcis ?', 'Appui long (~2 s) sur une touche du clavier : la fonction écrite dessous (CALL, LT, MODE, ZERO, OPT, PGM…).'],
    ['Que veut dire le sélecteur PT / LD / CT ?', 'Il reproduit celui de la vraie radio (texte clair, chargement, chiffré). Sur la réplique, utilisez PT pour un usage normal.'],
    ['Combien de canaux ?', '128 canaux en 8 zones (A à H).'],
    ['À quoi sert le KDU ?', 'C\'est un panneau déporté (option) : il reproduit exactement l\'écran et le clavier de la radio, avec les mêmes menus et raccourcis. La radio peut rester dans le dos, on la règle depuis la poitrine.'],
    ['Comment brancher le KDU ?', 'Sur le port de données du flanc droit de la radio, capot retiré. Il n\'a pas de batterie : il s\'allume avec la radio.'],
    ['Que reste-t-il sur la radio avec le KDU ?', 'Le bouton marche / volume, le sélecteur PT / LD / CT, le PTT et les touches latérales ▲ ▼.'],
    ENTENDS_RIEN, CTCSS, NARROW, PORTEE,
  ],
  fcs152: [
    ['Qu\'est-ce que le KDU ?', 'Le panneau de commande déporté (Keypad Display Unit) : il se branche à la radio et permet de la régler sans la sortir de la poche. Pour chaque procédure possible des deux façons, l\'app propose « Radio » ou « KDU ».'],
    ['Est-ce une vraie PRC-152 ?', 'Non : c\'est une réplique FCS analogique VHF / UHF (FM). Elle ne fait ni chiffrement ni DMR.'],
    ['Comment entrer une fréquence rapidement ?', 'Tapez 7 chiffres puis ENT (ex. 4380000 ENT pour 438.0000 MHz).'],
    ['Comment accéder aux réglages ?', 'Menu PGM : squelch, pas, TOT, éclairage, puissance, tonalité PTT…'],
    ['Combien de canaux ?', 'Jusqu\'à 99 canaux.'],
    ENTENDS_RIEN, CTCSS, NARROW, PORTEE,
  ],
  prc148: [
    ['Il n\'y a pas de clavier : comment taper une fréquence ?', 'Avec ▲ ▼ : on règle d\'abord les 5 premiers chiffres, puis les 3 derniers (procédure « Saisir une fréquence »).'],
    ['À quoi servent A et B sur le côté ?', 'A et B choisissent la voie principale (double réception). PTT émet, MONI ouvre le squelch.'],
    ['Comment entrer dans le menu ?', 'MODE, puis ▼ ▲ pour choisir et ENT pour valider ; ESC pour sortir.'],
    ['Comment régler une voie (fréquences, CTCSS, puissance) ?', 'Appui long sur ENT : menu de la voie (RX, TX, CTCSS, SQL, puissance de 0,1 à 5 W).'],
    ['Comment sont rangées les mémoires ?', '8 zones de 16 canaux, affichées G0X-00X.'],
    ENTENDS_RIEN, CTCSS, NARROW, PORTEE,
  ],
  prc152tri: [
    ['Est-ce une vraie PRC-152 ?', 'Non : la TRI PRC-152 « Falcon III » est une réplique analogique VHF / UHF (152A), ou HF 25-30 MHz en plus (152H). Elle n\'a pas de modes militaires.'],
    ['Comment entrer dans le menu ?', 'ENT : « ---MENU--- » s\'affiche, ◄ ► pour choisir le réglage (33 au total), puis ENT, PRE + / − et ENT. CLR pour sortir.'],
    ['À quoi servent les raccourcis ENT + chiffre ?', 'ENT puis 1 = fréquence / canal / nom, 2 = éclairage, 3 = FM / AM, 4 = radio FM, 5 = balayage, 7 = puissance, 8 = pas, 9 = inversion, 0 = squelch.'],
    ['À quoi sert MONI A/B ?', 'Appui court : change la voie de travail (A en haut, B en bas). Appui long (3 s) : ouvre le squelch pour écouter un signal faible.'],
    ['Que veut dire le sélecteur LD / CT / PT ?', 'LD = normal, CT = brouillage vocal (option), PT = compression vocale. Utilisez LD pour jouer avec d\'autres radios.'],
    ['Pourquoi le volume ne change pas avec VOL+ / VOL− ?', 'Par défaut, le volume se règle au bouton (« VULOS »). Menu 30 VOL-SW sur ELECT pour utiliser VOL+ / VOL−.'],
    ENTENDS_RIEN, CTCSS, NARROW, PORTEE,
  ],
  prc148tri: [
    ['Quelle différence avec la PRC-148 TCA ?', 'Même boîtier, mais la TRI règle la fréquence au bouton rotatif (« band knob »), a VOL+ / VOL− sur le côté, 3 puissances (10 / 5 / 1 W) et reçoit l\'AM aviation.'],
    ['Comment régler une fréquence ?', 'Au bouton rotatif, chiffre par chiffre (procédure « Saisir une fréquence »).'],
    ['À quoi sert ALT ?', 'C\'est une touche de seconde fonction : ALT + une autre touche donne une fonction supplémentaire (combinaisons p. 3 de la notice et dans les procédures).'],
    ['Combien de réglages dans le menu ?', '33 réglages (squelch, VOX, CTCSS / DCS, puissance, éclairage…).'],
    ['Le bouton marche ne tourne pas ?', 'Le bouton marche / volume a un verrou : déverrouillez-le avant de le tourner (voir la notice TRI).'],
    ENTENDS_RIEN, CTCSS, NARROW, PORTEE,
  ],
  prc117: [
    ['Est-ce une vraie PRC-117G ?', 'Non : la FCS PRC-117G est une réplique « manpack » analogique VHF 136-174 / UHF 400-480 MHz, 99 canaux, 5 à 20 W.'],
    ['Comment l\'allumer ?', 'Appui long (environ 3 s) sur le bouton multifonction.'],
    ['À quoi sert le bouton multifonction ?', 'Clic = OK, double-clic = retour, rotation = réglage, appui long = marche / arrêt.'],
    ['Comment changer de canal ?', 'PRE + / − (canaux 1 à 99).'],
    ['Quels raccourcis au clavier ?', '0 : affichage ; 2 : écran ; 3 : radio FM ; 5 : remise à zéro ; 7 : verrouillage (OPT) ; 8 : menu PGM.'],
    ['Pourquoi une si grosse batterie ?', 'Elle permet d\'émettre jusqu\'à 20 W : en airsoft, préférez la puissance basse sauf longue distance (et vérifiez la réglementation).'],
    ENTENDS_RIEN, CTCSS, NARROW, PORTEE,
  ],
  hd1: [
    ['Fait-elle du numérique ?', 'Oui : DMR (Tier II) et analogique FM. « A » ou « D » en haut à gauche indique le mode. Voir « Le numérique (DMR) : comment ça marche ».'],
    DMR_RULE, DMR_ANALOG,
    ['Comment passer en analogique / numérique ?', 'En mode fréquence : appui long sur EXIT. En mode canal, le type est fixé par la programmation du canal.'],
    ['Comment changer de zone ?', 'Menu → Zone (jusqu\'à 256 zones de 64 canaux).'],
    ['Comment programmer contacts et canaux ?', 'Le plus simple est le logiciel de programmation (CPS) avec un câble.'],
    ['Est-elle étanche ?', 'Elle est annoncée IP67 (poussière et immersion temporaire), avec les caches de prises bien fermés.'],
    CTCSS, PORTEE,
  ],
  hd2: [
    ['Fait-elle du numérique ?', 'Oui : DMR (Tier II) et analogique FM. « FM » ou « DMR » s\'affiche sur chaque bande. Voir « Le numérique (DMR) : comment ça marche ».'],
    DMR_RULE, DMR_ANALOG,
    ['Comment passer en mode fréquence / canal ?', 'EXIT (appui court). En mode fréquence, appui long sur EXIT : analogique ↔ numérique.'],
    ['Comment la recharger ?', 'Sur le socle chargeur, ou directement par la prise USB-C de la batterie (voyant rouge en charge, vert quand c\'est plein). N\'émettez pas pendant la charge.'],
    ['Comment connecter une oreillette Bluetooth ?', 'Main Set → Bluetooth ON, oreillette en appairage (bouton marche 5 s), puis BTRebind. Voir la procédure « Oreillette Bluetooth ».'],
    ['À quoi sert le bouton orange ?', 'Alerte d\'urgence : l\'alarme part selon le mode réglé dans le menu Emergency Alarm.'],
    CTCSS, PORTEE,
  ],
};
