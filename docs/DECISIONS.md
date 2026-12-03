# Décisions de conception

Choix faits lorsque la spec laisse une marge. À contester si besoin.

## Validées avec le commanditaire
- **Barre d'action du composeur**, de gauche à droite : 9 Saisie manuelle (bleu) · 0 Ignorer (gris) · Retour (jaune) · Annuler (orange) · Valider (vert). Tranche la contradiction entre les maquettes 07 et 09.
- **Comptes organisateurs** créés à la main dans le tableau de bord Supabase ; l'inscription publique est désactivée.
- **Logo** : `public/logo.svg` est un emplacement temporaire, à remplacer par le vrai fichier (même nom).

## Données / sécurité
- **Codes de connexion dans une table séparée `join_codes`** (lisible par l'admin seulement) : si les codes étaient sur `factions`, un joueur pourrait lire le code d'une autre faction et la rejoindre. Le QR ORGA est un `join_codes` avec `faction_id = null`.
- **Accès implicites aux canaux** : le Canal Faction et le canal de son escouade sont accessibles sans ligne dans `channel_members`. Cette table ne sert qu'aux accès *supplémentaires* (joueur ou escouade entière → canal d'une autre escouade ou canal « extra »). Moins de données à maintenir, aucune désynchronisation si un joueur change d'escouade.
- **Messages directs** : pas de ligne `channels` de type `direct` ; un message direct porte `recipient_player_id` au lieu de `channel_id` (exactement l'un des deux).
- **URGENCE → ORGA** : seule exception au cloisonnement, la RLS autorise un message de catégorie 5 vers le canal ORGA. Un trigger force `priority = 'urgent'` pour la catégorie 5.
- **Heure serveur** : un trigger impose `created_at = now()` ; l'heure de composition (file hors ligne) est conservée dans `client_created_at`. Un message envoyé n'est plus modifiable, sauf son acquittement.
- **Identifiant de message généré côté client** (uuid) : permet l'envoi idempotent depuis la file hors ligne et la synchronisation LoRa sans doublon.
- **Organisateur vs joueur** : un utilisateur anonyme (`is_anonymous` dans le JWT) ne peut pas créer de partie.
- **Expulsion** : `players.kicked = true` coupe immédiatement tous les accès (les fonctions d'aide ignorent les joueurs expulsés) et empêche de revenir avec le même appareil.

## Front
- **Base Vite** : `VITE_BASE` est fourni par la GitHub Action (`/<nom-du-depot>/`) ; en local, le site est servi à la racine.
- **Thèmes** : attribut `data-theme` sur `<html>` (`dark` défaut, `light`, `night`), toutes les couleurs en variables CSS dans `src/styles/theme.css`.

## Phase 1 — Admin
- **Navigation admin** : `Canaux` → onglet Factions & canaux de la dernière partie ouverte ; `Custom` → vocabulaire ; `Urgence` → supervision (phase 5). Une partie s'ouvre en onglets : Partie · Factions & canaux · Custom · QR codes.
- **Création d'une partie** : crée automatiquement le canal ORGA et le QR ORGA. **Création d'une faction** : crée son QR (avec la clé LoRa de phase 6).
- **« Générer les canaux »** : crée le Canal Faction s'il manque, puis N escouades (noms OTAN suivants), chacune avec son canal. Renommer une escouade renomme son canal.
- **Régénérer un QR** remplace le code (l'ancien est invalide immédiatement) ; **Révoquer** le bloque sans le changer. Les joueurs déjà connectés restent connectés.
- **Duplication** : copie factions, escouades, canaux, accès par escouade et vocabulaire Custom ; pas les joueurs ni les messages ; nouveaux QR.
- **Branches Custom** : `LIEU`, `VIP`, `OBJET` = noms des listes « dynamiques » de `arbo.json` (phase 4). `branches = null` signifie « défaut du type ».
- **Code Custom** : `n` = max + 1 du type au moment de la création. Si on supprime la dernière entrée d'un type, son numéro peut être réattribué ; les anciens messages restent lisibles car leur texte est stocké.
- **URL du QR** : calculée depuis l'adresse de la page admin (`…/bse-comms/#/join?code=…`). En local, ouvrir l'admin via l'adresse réseau (pas `localhost`) pour que les QR soient scannables.

## Phase 2 — Joueur
- **Sessions séparées admin / joueur** (`storageKey` distinct) : un organisateur connecté sur son téléphone n'est pas inscrit comme joueur par erreur.
- **Ouverture via l'URL du QR** : `#/join?code=…` affiche directement l'inscription, même si une session existe (permet de changer de partie en rescannant).
- **Vérification au lancement** : si le joueur a été expulsé ou si la partie a été supprimée, la session locale est effacée. Hors ligne, la session locale est conservée.
- **Synthèse vocale iOS** débloquée par l'appui sur « Rejoindre la partie ».
- **LoRa** affiché « bientôt » et grisé ; sur iPhone, une explication indique que Safari ne gère pas Web Bluetooth.
- **Indicateur de liaison** en bas de la barre latérale (vert / orange / rouge). En portrait sur téléphone, la barre latérale passe en bas de l'écran.
- **PWA** : `manifest.webmanifest` (plein écran, paysage) + `sw.js` écrit à la main (réseau d'abord pour les pages, cache pour les fichiers ; Supabase jamais en cache). Service worker actif uniquement en production. Icône provisoire `icon.svg` à remplacer avec le vrai logo.
- **Réglages en phase 2** : thème, transmission, code des messages, écran allumé, session. Canaux affichés, alertes et lecture vocale viendront en phase 5 avec les messages.

## Phase 3 — Canaux
- **Couche de transport dès maintenant** : `src/transport/supabase.js` expose `send / onMessage / onStatus / start / stop`. Le store joueur ne parle qu'à cette interface (LoRa viendra s'y brancher en phase 6).
- **Temps réel** : un abonnement `postgres_changes` par partie ; la RLS filtre côté serveur ce que chaque joueur reçoit. Au (ré)abonnement, au retour du réseau et au retour au premier plan, rattrapage des messages postérieurs au dernier horodatage reçu.
- **Statut d'envoi** : ⏳ en attente → ✓ envoyé ; ✗ « Renvoyer » en cas d'échec (même id, donc pas de doublon). « ✓✓ reçu » et la vraie file hors ligne : phase 5.
- **Destinataire affiché** : nom du canal en majuscules (ALPHA), « FACTION » pour le Canal Faction, indicatif pour un direct.
- **Non-lus** : horodatage « lu jusqu'à » par conversation, en localStorage (par joueur).
- **« Message… » en phase 3** = saisie libre (catégorie 9 CUSTOM, code `9`). Il ouvrira le composeur en phase 4.

## Phase 4 — Composeur
- **Texte de référence** : la spec donne deux variantes de l'exemple 1 (§5 « opérationnel 100 % », §8.4 « unité opérationnelle 100 % ») ; les tests suivent §8.4.
- **Règles de rendu dans les données** : `prefixe`, `jonction` (séparateur) et `gabarit` (molette) par liste, surchargeables dans chaque `suite`. Permet « 7 adversaires en déplacement, B3, azimut 045° (NE) » sans code spécifique.
- **`remplace: true`** sur un choix de liste : sa `suite` remplace les étapes restantes. Ajouté car ORDRE → DÉPLACEMENT → « Par l'itinéraire… » dépassait 8 touches avec deux grilles.
- **Codes ajoutés** : `U<n>` (escouade, rang dans la faction), `NX` (nombre inconnu), et la grille de l'écran de validation ajoutée en fin de code.
- **Boussole de repli** : les 8 boutons produisent le même code `A<degrés>` (N = A000, NE = A045…).
- **Plus de 8 choix** (vocabulaire Custom) : 7 par page + bouton « SUITE ».
- **URGENCE** : envoyée sur le Canal Faction (ou le canal choisi) ; le rôle ORGA et l'admin lisent tous les canaux de la partie, donc aucune copie en double n'est créée. La RLS autorise aussi l'envoi direct au canal ORGA. Épinglage, son et acquittement : phase 5.
- **Retour depuis la validation** : si le message était complet, Retour revient sur la dernière étape (son choix est retiré) ; s'il a été validé tôt, on reprend là où on s'était arrêté.
- **Clavier physique** (tests sur PC) : 1-8 choix, 9 saisie, 0 ignorer, ⌫ retour, Échap annuler, Entrée valider / envoyer.

## Phase 5 — Terrain
- **URGENCES épinglées** en haut de l'écran Canaux tant qu'elles ne sont pas acquittées. Bouton ACQUITTER pour le rôle ORGA (joueur entré avec le QR ORGA) et dans la supervision admin ; la RLS refuse l'acquittement aux joueurs.
- **Alertes** : son synthétisé (Web Audio, pas de fichier) + vibration. Réglage par canal (son + vibration / vibration / silencieux) ; **ping** (direct ou indicatif cité dans le texte) avec réglage et son distincts, prioritaire. Les URGENCES sonnent et vibrent toujours, y compris une urgence non acquittée de moins de 2 min arrivée avec l'historique à l'ouverture de l'app.
- **Lecture vocale** : `speechSynthesis` en français, file avec URGENCES en tête, bouton STOP flottant, appui court sur un message = relecture. Texte oral reconstruit depuis les segments avec les champs `oral` / `oral_prefixe` de arbo.json, puis développement des abréviations (`src/lib/oral.js`). Le code n'est jamais lu.
- **Réponses rapides** (appui long sur un message reçu) : catégorie **6 RÉPONSE**, code `6-<catégorie d'origine>-<choix>`, `reply_to` = message d'origine. Les jeux de réponses sont des données (`reponses` dans arbo.json). Envoyée en direct à l'émetteur ; si l'émetteur n'est pas de ma faction (ORGA), sur le canal d'origine.
- **File hors ligne** : chaque message passe par une file persistée (`localStorage`), renvoyée au retour du réseau, toutes les 15 s et au redémarrage ; même id → aucun doublon. Seules les erreurs réseau gardent le message en file ; un refus du serveur affiche « ✗ Renvoyer ». Indicateur orange « n en attente ».
- **✓✓ reçu** : non implémenté (demanderait une table d'accusés de réception) ; ✓ = enregistré par le serveur.
- **Canaux affichés** : ordre et masquage par joueur (localStorage) ; un canal masqué reçoit toujours ses messages.
- **Supervision admin** : onglet « ⚠ Supervision » d'une partie (bouton latéral Urgence) : flux temps réel filtrable (faction / canal / catégorie), urgences avec alarme et acquittement, joueurs (🟢 < 3 min d'activité), Expulser / Réintégrer, export CSV (séparateur `;`, BOM UTF-8 pour Excel) et JSON.

## Docu → Réglages radio
- **Données, pas de code par écran** : chaque modèle est un fichier `src/radio/models/<modele>.js` (touches + menus + procédures) déclaré dans `src/radio/models/index.js`. Les procédures sont écrites avec un petit simulateur (`src/radio/builder.js`) qui calcule l'écran exact après chaque appui ; `tests/radio.test.js` vérifie touches, longueur d'affichage et résultats.
- **Écran fidèle** : UV-5R = afficheur matriciel 2 lignes × 7 caractères (points 5×7, points éteints visibles), petits chiffres 7 segments (décimales « 25 / 75 », n° de canal ou de menu), rangée d'icônes (+, -, R, CT, DCS, N, L, S, VOX, verrou, batterie). Radio dessinée en SVG schématique (disposition réelle des touches).
- **Sources UV-5R** : documentation communautaire « The (Chinese) Radio Documentation Project » et liste des menus (miklor.com). Points sensibles respectés : saisie 6 chiffres arrondie au pas inférieur (446.007 → 446.00625 au pas 6.25K), tonalités / mémoire seulement en mode Fréquence ligne A, canal occupé à supprimer avant réenregistrement.
- **Avertissement réglementaire** affiché : l'UV-5R n'est pas homologué PMR446.
- **Schéma UV-5R redessiné d'après une photo de face** (écran orange en haut, grille du haut-parleur avec VFO/MR orange, A/B bleu, BAND, rangée MENU ▲ ▼ EXIT, clavier 4 colonnes avec ✱ SCAN, 0 SQL et # à droite, fonctions en petit bleu).
- **Actions paramétrables** : fréquence libre ou canal PMR 1-8, numéro de canal, CTCSS (liste des 50 tonalités), niveau / pas, nom du canal. Calculs dans `src/radio/freq.js` (testés) : chiffres à taper, pas nécessaire (6.25K / 5K / 2.5K, réglé automatiquement), bande VHF/UHF (BAND si besoin).
- **Canal relais** : à partir des fréquences RX et TX, sens (SFT-D + / -) et valeur (OFFSET, pas de 10 kHz) calculés automatiquement ; si le décalage n'est pas un multiple de 10 kHz, méthode « split » (RX puis TX enregistrés dans le même canal).
- **Nom de canal** : non programmable au clavier sur l'UV-5R (CHIRP uniquement) ; l'animation l'explique puis montre l'affichage du nom via MDF-A = NAME.
- **Non documenté, reconstitué** : affichage pendant la saisie (« 446.0-- »), valeur de MEM-CH / DEL-CH (« CH-001 »), affichage progressif d'OFFSET, petits chiffres « 50 » pour un reste de 500 Hz.

## Retours terrain (v1.1)
- **Écran de lecture en cartes** : catégorie en couleur, « émetteur → destinataire », heure, code discret, texte en gros ; mes messages à droite ; urgences en rouge. Remplace la ligne radio « > 14h12 / ALPHA de ZULU-2 … », jugée illisible.
- **Barre du canal** avec boutons permanents : 🔊 voix on/off du canal (passe la lecture vocale en mode « canaux choisis »), 🔔/📳/🔕 notification du canal (ou des pings dans Directs), ⧉ vue combinée (directs affichés à côté du canal, empilés en portrait).
- **Barre du haut du composeur** : le message se construit en direct, avec l'étape suivante en pointillés (« vers LIEU… ») et le destinataire.
- **9. Saisie manuelle à toutes les étapes** : étape 1 = message CUSTOM ; sujet = texte libre qui termine le message (code `1-9`) ; molette = texte à la place du nombre. (Point « à étudier ensemble » : comportement proposé, à valider.)
- **Messages liés** : bouton « 🔗 + Lié » sur l'écran de validation ; le second message porte `reply_to` = id du premier. Convention : `reply_to` + catégorie 6 = réponse rapide (↩) ; `reply_to` + autre catégorie = suite liée (🔗). Pas de migration SQL nécessaire. Chaque message reste autonome (lisible et décodable seul) ; la voix annonce « Suite. ».
- **Écrans nombre / direction / grille** repensés pour un téléphone en paysage (~370 px de haut) : raccourcis (double appui = valider), OK qui rappelle la valeur ; pavé de 8 directions disposé en boussole avec le verrouillage au centre ; mini-carte du terrain cliquable en plus de lettre → chiffre.
- **Mode « très bas » (≤ 360 px de haut)** : téléphone en paysage dans un navigateur (ex. Samsung A52 + barre Brave ≈ 270 px utiles). Barre latérale fine, barre du message sur une ligne (fil d'Ariane masqué), choix sur 4 colonnes qui remplissent la hauteur, barre d'action réduite, bouton « Message… » flottant. Vérifié à 780 × 280 : aucun écran du composeur ne défile. Conseil terrain : installer l'app sur l'écran d'accueil (plein écran, sans barre d'adresse).

## Réglages radio : Baofeng DM-32 (DMR + analogique)
- **Source** : manuel utilisateur DM-32UV (Baofeng, 57 p.) : touches et illustration, icônes (DIG/ANA/A+D/D+A, H/M/L, DW, CT, DCS, V…), arborescence des menus (Talk Group, Scan, Zone, SMS, Call Log, Settings > Radio Set / Channel Set / Device Info) et procédures (zone, canal, VFO, nouveau canal, appel manuel, Color Code, Time Slot, TX Contact, CTCSS, squelch…).
- **Plusieurs modèles** : chaque modèle fournit son dessin (`figure`), son écran (`nested`) et ses procédures ; le lecteur d'animation est commun. Un appui répété est animé une seule fois avec « × n ».
- **Écran couleur reconstitué** (`src/radio/tft.js`) : le manuel ne montre pas l'écran d'accueil ; disposition déduite de ses indicateurs (bande A/B, zone, CH xx, nom, fréquence, CC/TS, contact, ▶ rouge = bande principale). À corriger avec une photo de l'écran réel. Les menus suivent l'ordre du manuel (peut varier selon le firmware).
- **Saisie de texte** en multi-appui (2 = ABC… ; # change de mode ABC / 123).

## Écran de lecture épuré
- **Plus de barre de boutons** au-dessus du fil (jugée trop chargée). Réglages d'un canal par **appui long sur son onglet** (notification, voix, position, masquer, directs à côté), et regroupés dans **Réglages › Mes canaux** (ordre, affiché / masqué, notification, voix ; nombre d'onglets visibles 2 / 3 / 4 / tous, les autres dans un onglet « ⋯ »).
- **Barre latérale** : « Canaux » ramène toujours à l'écran de lecture (même si on y est déjà, ex. dans une conversation directe), ferme les fenêtres ouvertes et arrête la boussole.

## Réglages radio : Baofeng AR-152
- **Source** : manuel utilisateur AR-152 (44 p.) fourni par l'utilisateur + photo de face. Touches : MENU (appui long = VFO ↔ canal), ▲ ▼, EXIT (bande A/B), ✱ SCAN, # verrou, TK (recherche / alarme), SK1 (radio FM / puissance), SK2 (lampe / moniteur). Fréquence saisie en 8 chiffres. Menus par raccourci [MENU] + numéro : 1 Bank, 2 Scan, 3 Bluetooth, 4 Radio Setting, 5 Position, 6 Fall Down, 7 canal, 8 Radio Info.
- **Incohérence du manuel** : le sous-menu « canal » (7) est numéroté différemment dans les exemples (§6.3 : 4 RX CTCSS, 6 TX CTCSS, 13 OffSet, 14 Direction, 15 CH_Memory, 16 CH_Delete) et dans l'annexe C. Les exemples, plus explicites, sont suivis ; l'avertissement de la page invite à vérifier le nom affiché.
- **Écran** (160 × 128) reconstitué d'après la photo : deux bandes avec étiquette VFO / CH-xxx, fréquence, petites décimales, SQL, lettre A / B ; bande secondaire atténuée.
- **Réponses rapides (correctif)** : l'appui long ne sélectionne plus de texte (user-select / touch-callout désactivés sur le fil) et le relâchement du doigt ne déclenche plus une réponse dans la fenêtre qui vient de s'ouvrir (clics ignorés 450 ms). La réponse, envoyée en direct à l'émetteur, s'affiche aussi dans le canal du message d'origine (« ↩ réponse à … »).

- **Urgence générale** (03/12/2026) : le bouton Urgence diffuse la catégorie 5 à toute la partie (toutes factions + ORGA), sans choix de destinataire. Message sans canal ni destinataire (`channel_id` et `recipient_player_id` nuls, réservé à la catégorie 5) ; visible dans chaque canal et épinglé jusqu'à l'acquittement ORGA. Migration `20261203000000_urgence_generale.sql`.
- **Distance à la jauge** (03/12/2026) : la liste DISTANCE devient une jauge horizontale (type `jauge`, 0-1000 m, crans 5/10/25/50 m) ; code `D<mètres>` (ex. D150), texte « à 150 m », oral « 150 mètres ». Les anciennes tranches (codes 1-6) restent dans arbo.json pour les messages déjà envoyés.
- **Bouton Message** (03/12/2026) : placé en haut à gauche, sur la ligne des onglets, pour laisser toute la hauteur au fil.
- **Barre latérale réductible** (03/12/2026) : bouton « / » en haut de la barre ; réduite (34 px), elle ne garde que Urgence et le voyant de liaison. Choix mémorisé sur l'appareil (`bse.settings.sideMini`).
- **Sonneries et vibrations par canal** (03/12/2026) : chaque canal et les directs/pings ont une sonnerie (10 sons Web Audio, dont « Aucune ») et un motif de vibration (7, dont « Aucune ») ; réglables par appui long sur l'onglet ou dans Réglages › Mes canaux. Les anciens réglages (son / vibration / silence) sont convertis automatiquement. Les URGENCES gardent leur alarme et leur vibration longue.
- **Notifications Web Push** (03/12/2026) : alertes écran éteint / app fermée. Table `push_subscriptions` (abonnement + réglages d'alerte du téléphone), fonction SQL `message_recipients` (mêmes règles que la lecture, service_role seulement), fonction serveur `notify` appelée par l'app de l'émetteur après l'envoi (vérifie que l'appelant est l'émetteur). Vibration du canal transmise ; le son est celui des notifications du téléphone. Pas de notification si l'app est visible (sauf URGENCE). Clé privée VAPID uniquement dans les secrets Supabase.
- **Bouton Message par fenêtre** (03/12/2026) : en haut à droite de chaque fenêtre de dialogue (canal, et panneau Directs en vue combinée, qui demande le destinataire).
- **Charte visuelle BSE MEDICAL** (03/12/2026) : le thème sombre (défaut) reprend la charte de l'app tactical-medic (fond #070707 + halo doré, panneaux #151515 à bordure #3c3c3a, or #c49708, angles 3 px, titres Bahnschrift/Eurostile en capitales espacées, carte topographique en fond). Fichier `src/styles/medic.css`, chargé après les autres styles ; thèmes clair et nuit inchangés.
