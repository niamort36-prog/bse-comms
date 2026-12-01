# PROMPT — Développement de la Web App « BSE COMMS »

> À coller comme premier message dans Claude Code (ou à placer dans le dépôt sous `docs/SPEC.md` et à référencer).
> Avant de lancer Claude, copie le dossier `maquettes/` dans le dépôt sous `docs/maquettes/`.
> Tout ce qui suit est la spécification. Lis-la entièrement avant d'écrire du code.

---

## 0. Ton rôle et ta façon de travailler

Tu es développeur full-stack senior. Tu vas construire **BSE COMMS**, une Web App de communication tactique par messages pré-construits, pour des parties d'airsoft (Battle Squad Events / Bravo Sierra Events).

Règles de travail :

1. **Avant de coder**, relis la spec, puis pose-moi en une seule fois les questions bloquantes (5 max). Pour le reste, fais un choix raisonnable et note-le dans `docs/DECISIONS.md`.
2. Travaille **phase par phase** (section 11). À la fin de chaque phase : résume ce qui est fait, comment le tester sur mon téléphone, et attends mon feu vert.
3. **Le vocabulaire (l'arborescence) est de la donnée, jamais du code.** Il vit dans `src/data/arbo.json`. Ajouter un mot ou une étape ne doit demander aucune modification de code.
4. Code lisible, commenté en français, sans sur-ingénierie. Pas de framework lourd.
5. Ne commite jamais de clé secrète (la clé `service_role` Supabase ne doit jamais apparaître dans le front ni dans le dépôt).

---

## 1. Contexte et intention

Sur le terrain, la radio PMR446 pose problème la plupart du temps. BSE COMMS est une alternative : transmettre les **informations essentielles par écrit**, via 4G/5G, avec un langage tactique simplifié.

Le joueur ne tape (presque) jamais de texte : il compose un message en touchant de **gros boutons**, étape par étape, en suivant une arborescence de mots prédéfinis.

**Priorité absolue : chaque message doit être simple et efficace.**
**Objectif : 6 à 8 touches maximum pour envoyer un message.**

L'outil est utilisé **en parallèle** d'une app de géolocalisation (ATAK, ARES ALPHA). Les positions sont visibles là-bas. À terme, l'arborescence servira à un **plugin ATAK** : le format des messages et des codes doit donc être documenté et indépendant de l'interface.

---

## 2. Stack technique imposée

- **Hébergement front : GitHub Pages** (site statique), déployé automatiquement par une GitHub Action à chaque push sur `main`.
- **Front : Vite + JavaScript vanilla (ES modules)**, multi-pages (`index.html` = joueur, `admin.html` = admin). Pas de React/Vue. CSS maison (variables CSS).
- **Back-end temps réel : Supabase** (GitHub Pages ne peut pas héberger de serveur) :
  - Postgres pour les données,
  - **Supabase Realtime** pour la diffusion des messages,
  - **Supabase Auth** : email/mot de passe pour les organisateurs, **connexion anonyme** pour les joueurs,
  - **Row Level Security (RLS)** obligatoire sur toutes les tables.
  - Les migrations SQL sont versionnées dans `supabase/migrations/`.
  - L'URL et la clé `anon` sont injectées via variables d'environnement Vite (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) et secrets GitHub Actions.
- **QR codes** : génération avec une lib légère (ex. `qrcode`), lecture caméra avec `html5-qrcode` (ou équivalent maintenu).
- **PWA** : manifest + service worker (installable sur l'écran d'accueil, plein écran, fonctionne en mode dégradé hors ligne — voir §9).
- Tests unitaires du moteur de messages avec **Vitest**.

Arborescence de projet attendue (indicative) :

```
bse-comms/
├─ index.html            # page joueur
├─ admin.html            # page admin
├─ src/
│  ├─ data/arbo.json     # arborescence des messages (vocabulaire + codes)
│  ├─ engine/            # moteur de composition (pur JS, testé, sans DOM)
│  ├─ player/            # écrans joueur
│  ├─ admin/             # écrans admin
│  ├─ lib/supabase.js
│  └─ styles/
├─ supabase/migrations/
├─ tests/
├─ docs/  (SPEC.md, DECISIONS.md, FORMAT_MESSAGES.md)
└─ .github/workflows/deploy.yml
```

---

## 3. Les deux pages

### 3.1 Page ADMIN (`admin.html`) — organisateurs

Accès protégé (login organisateur Supabase). Fonctions :

1. **Créer / modifier / dupliquer / archiver une partie** : nom, date, description, statut (préparation / en cours / terminée).
2. **Factions** : nom, couleur, indicatif de commandement (ex. ZULU). Nombre libre de factions.
3. **Génération des canaux** : pour chaque faction, bouton « Générer les canaux » :
   - 1 **Canal Faction** (toute la faction),
   - N **canaux d'escouade** nommés automatiquement en alphabet OTAN (Alpha, Bravo, Charlie, Delta, Echo…) — N choisi par l'admin, noms modifiables,
   - possibilité d'ajouter des **canaux supplémentaires** dans la faction (ex. Commandement, Logistique, Médic),
   - **accès aux canaux** : un joueur peut appartenir à **plusieurs canaux de sa faction**. Par défaut : Canal Faction + canal de son escouade ; l'admin peut ajouter un joueur ou une escouade entière à d'autres canaux de la même faction (ex. les chefs d'escouade dans « Commandement »),
   - 1 canal **ORGA** global (organisateurs + marshals), hors faction, qui reçoit en copie toutes les URGENCES.
4. **QR codes de connexion** :
   - 1 QR par faction (le joueur qui le scanne rejoint cette faction),
   - 1 QR **ORGA** supplémentaire (rejoint en tant qu'orga/marshal, voit tous les canaux),
   - chaque QR encode une URL du type `https://<user>.github.io/bse-comms/#/join?code=<CODE_ALEATOIRE>` (code de 8 caractères, régénérable/révocable),
   - affichage plein écran + **planche imprimable A4** (QR + nom de partie + nom de faction + couleur).
5. **Module CUSTOM (admin uniquement)** — vocabulaire spécifique à la partie : l'admin crée des noms personnalisés qui s'injectent dans l'arborescence des joueurs :
   - **types** : Lieu (ex. « Le Booze Bar »), Objectif (ex. « OBJ ALPHA – Le pont »), VIP / Personnage (ex. « Le Colonel »), Objet (ex. « Valise nucléaire »),
   - pour chaque entrée : libellé court (bouton), texte inséré dans le message, référence de grille optionnelle (ex. B3), faction(s) qui la voient (toutes par défaut — un objectif secret peut n'être visible que d'une faction),
   - l'admin choisit **dans quelles branches** de l'arborescence chaque type apparaît (par défaut : Lieux + Objectifs → étapes LIEU ; VIP → RENS/PERSONNAGE et ORDRE ; Objets → RENS/MATÉRIEL et REQUÊTE/RESSOURCES),
   - ces entrées apparaissent dans le composeur **avant** les choix génériques de l'étape ; si elles dépassent la limite de 8, bouton « Suite » (page 2).
   Le joueur, lui, n'a pas de module Custom : il ne peut qu'utiliser la saisie libre « 9 » d'une étape.
6. **Grille du terrain** : définir les colonnes (A→H) et lignes (1→8) utilisées pour les références de grille.
7. **Supervision en direct** : flux de tous les messages de la partie (filtrable par faction / canal / catégorie), mise en évidence rouge des URGENCES, liste des joueurs connectés (indicatif, faction, escouade, dernière activité), possibilité d'expulser un joueur.
8. **Export** de l'historique (CSV + JSON) pour le débrief / les créateurs de contenu.

### 3.2 Page JOUEUR (`index.html`)

1. **À l'ouverture** sans session : écran « Scanner le QR code de connexion » (caméra arrière) + lien de secours « saisir le code ».
   Si l'app est ouverte directement via l'URL du QR, on saute le scan.
2. **Après le scan** : saisie de l'**indicatif** (ex. ZULU-2) et choix de l'**escouade** parmi celles de la faction. La faction est déterminée automatiquement par le QR, le joueur ne la choisit jamais.
3. Session conservée (localStorage + session anonyme Supabase) : en rouvrant l'app, le joueur revient directement dans sa partie. Bouton « Quitter la partie » dans Réglages (§5 bis).
4. Puis **écran Canaux** (§5) et **composeur** (§6).

---

## 4. Charte graphique (d'après les maquettes)

> **Référence visuelle obligatoire : `docs/maquettes/`** (je les ajoute au dépôt). Ouvre et regarde chaque image **avant** de coder l'interface, puis reproduis-en fidèlement le style : disposition, proportions, couleurs, typographie, barre latérale, grille de boutons, barre d'action.
> - `Projet_App_comms_BSE.pdf` : document de maquettes complet
> - `01_accueil.png` : écran d'accueil + barre latérale
> - `02_chat.png` : écran des canaux (onglets de canaux, fil, bouton « Message… ») — **ignorer le bouton « Chat » de la barre latérale, il est supprimé**
> - `03_arbo_generale.png`, `04_arbo_accueil_etape1.png` : logique de l'arborescence
> - `05_etape1_categories.png` : étape 1, choix de catégorie
> - `06_sitrep_sujets.png`, `07_sitrep_contact.png`, `08_sitrep_contact_suite.png` : enchaînement SITREP (fil d'Ariane, message en cours)
> - `09_barre_actions_libellee.png` : signification et couleurs de la barre d'action (9. Saisie manuelle / Annuler / Retour / Valider)
> - `10_variante_6_boutons.png` : variante avec 6 boutons de choix et barre d'action pleine largeur
>
> Les maquettes priment sur ta propre interprétation. Seuls écarts voulus : les ajouts décrits dans cette spec (bouton « Ignorer », écran Réglages, thème clair, **plus de bouton Chat ni de bouton Custom côté joueur**, molette, boussole). Si un point des maquettes te semble contradictoire avec la spec, signale-le au lieu de trancher seul.

- **Orientation paysage prioritaire** (téléphone tenu à l'horizontale), portrait supporté.
- Thème sombre : fond `#3d3d3d`, panneaux `#4a4a4a`, zones de texte gris clair, texte blanc.
- Police condensée type **Rajdhani** (Google Fonts), majuscules pour les boutons.
- **Barre latérale gauche fixe** (claire), de haut en bas :
  - côté **joueur** : logo Bravo Sierra, `Canaux`, `Réglages`, `Docu`, `Urgence` (triangle rouge, toujours visible). **Pas de bouton `Chat`** (présent sur les maquettes, mais supprimé) : on lit et on écrit uniquement via `Canaux`,
  - côté **admin** : même style, avec en plus `Custom` (éclair) qui ouvre le module de vocabulaire personnalisé (§3.1-5).
- **Boutons de choix** : grands rectangles à coins arrondis, bordure claire, libellé « 1. SITREP », grille 2 colonnes, zone tactile ≥ 64 px de haut, utilisables avec des gants.
- **Barre d'action du composeur** (bas d'écran), couleurs fixes :
  - ⌨ **9. Saisie manuelle** (bleu),
  - ⏭ **0. Ignorer l'étape** (gris),
  - ← **Retour étape précédente** (jaune),
  - ✖ **Annuler** (orange),
  - ✓ **Valider** (vert) = terminer et aller à l'écran de validation.
- Retour haptique (vibration courte) à chaque appui ; vibration longue + son à la réception d'une URGENCE.
- **Deux thèmes** au choix dans Réglages : **sombre** (défaut, celui des maquettes) et **clair** (fond clair, fort contraste pour le plein soleil). Tous les styles passent par des variables CSS pour basculer instantanément. Option supplémentaire « nuit » (teinte rouge, luminosité réduite) si simple à ajouter.

---

## 5. Écran CANAUX (lecture et écriture)

C'est l'écran principal du joueur, ouvert par le bouton latéral `Canaux`. Pour écrire : on choisit l'onglet du canal, puis on touche le bouton **« Message… »** en bas à droite, ce qui ouvre l'arborescence du composeur (§6) avec ce canal comme destinataire.

- En haut : **onglets des canaux auxquels le joueur a accès** (filtrés et ordonnés selon les Réglages §5 bis) dans sa faction (Canal Faction, son escouade, éventuels canaux supplémentaires) + onglet **Directs** (messages personnels, uniquement avec des joueurs de sa faction). Badge de non-lus par onglet.
- Centre : fil des messages, du plus ancien au plus récent, défilement automatique.
- **Format d'affichage de chaque message** (qui envoie à qui + horodatage) :

  ```
  > 14h12 / ALPHA de ZULU-2 [1-2-1-L03-4-1] — SITREP : En mouvement vers Objectif, ETA 10 mn, opérationnel 100 %.
  ```
  - `14h12` : heure serveur, affichée en heure locale,
  - `ALPHA de ZULU-2` : convention radio « destinataire de émetteur »,
  - `[code]` : code du message (§7), affichable/masquable dans Réglages,
  - catégorie en gras + texte composé.
- URGENCES : bandeau rouge, épinglées en haut tant que l'ORGA ne les a pas acquittées.
- En bas à droite : bouton jaune **« Message… »** qui ouvre le composeur, **avec le canal courant pré-sélectionné comme destinataire**.
- Réponses rapides (phase 5) sur appui long d'un message reçu, selon sa catégorie :
  - Situation / renseignement : Reçu · Précisez · Confirmez
  - Ordre : Compris, j'exécute · Impossible · Précisez · En cours · Terminé
  - Requête : Prise en compte · Accordée · Partiellement accordée · Refusée · Précisez
  Une réponse rapide est un **nouveau message indépendant** (court), adressé à l'émetteur du message d'origine.

---

## 5 bis. Écran RÉGLAGES (joueur)

Grands boutons, même style que le composeur. Réglages mémorisés localement (localStorage) :

1. **Affichage** : thème **Sombre** / **Clair** (+ nuit si disponible).
2. **Mode de transmission** :
   - **Réseau mobile (4G / 5G)** — défaut : envoi via Internet / Supabase. *Note : une Web App ne peut pas forcer la 4G ou la 5G, c'est le téléphone qui choisit. Afficher simplement l'état de la connexion (en ligne / hors ligne, type de réseau si l'API `navigator.connection` le fournit).*
   - **LoRa (mesh)** — envoi via un boîtier radio LoRa de type **Meshtastic** appairé au téléphone (voir §9 bis).
   - Un indicateur permanent dans la barre latérale montre le mode actif et son état (vert = connecté, orange = file d'attente, rouge = aucune liaison).
3. **Affichage du code des messages** : oui / non.
4. **Canaux affichés** : liste des canaux de la faction auxquels le joueur a accès, avec pour chacun un interrupteur **afficher / masquer** dans l'onglet Canaux et la possibilité de changer l'**ordre** des onglets. Un canal masqué continue de recevoir ses messages (consultables en le réaffichant).
5. **Alertes** — réglables **par canal** et pour les **pings** :
   - pour chaque canal : Son + vibration · Vibration seule · Silencieux (badge uniquement),
   - **Ping** (message qui me vise directement : message direct, ou message dont je suis destinataire nommé, ou dont le texte contient mon indicatif) : réglage séparé, prioritaire sur celui du canal, avec un son distinct,
   - les URGENCES sonnent et vibrent toujours, quel que soit le réglage.
6. **Lecture vocale** (synthèse vocale, voir §5 ter) : Désactivée · Pings et urgences uniquement · Canaux choisis (cases à cocher par canal) · Tout ; vitesse de lecture ; bouton « Tester la voix ».
7. **Écran toujours allumé** (Wake Lock) : on / off.
8. **Ma session** : indicatif, faction, escouade (lecture seule) + bouton **Quitter la partie**.

---

## 5 ter. Lecture vocale des messages

- Utilise la **Web Speech API** (`speechSynthesis`), voix française, sans service externe.
- Lecture au format radio, compréhensible à l'oreille : « Alpha de Zulu deux. SITREP. En mouvement vers Objectif. E.T.A. dix minutes. Opérationnel cent pour cent. »
  - les abréviations sont développées à l'oral (« mn » → « minutes », « % » → « pour cent », indicatifs lus en alphabet radio si besoin) ; chaque choix de `arbo.json` peut avoir un champ optionnel `"oral"` qui remplace son texte à la lecture ;
  - le code du message n'est **jamais** lu.
- File de lecture : les messages sont lus l'un après l'autre, les URGENCES passent devant ; bouton « Stop » visible pendant la lecture ; appui sur un message = le relire.
- Contraintes à gérer : sur iPhone la voix doit être « débloquée » par un premier appui de l'utilisateur (le faire au moment de la connexion) ; une Web App ne parle pas écran éteint → le dire dans Réglages et recommander « Écran toujours allumé ».

---

## 6. Le COMPOSEUR de messages (cœur de l'app)

### 6.1 Principes non négociables

1. **Une arborescence unique** décrit tous les messages. **Chaque écran = une étape**. Chaque étape propose des mots ou groupes de mots prédéfinis.
2. **Maximum 8 boutons de choix par écran** (codes 1 à 8). Un script de validation (`npm run check-arbo`) échoue si une étape dépasse 8 choix ou si deux choix ont le même code.
3. **Chaque écran** propose en plus :
   - **9 = Custom** : saisie libre dans un champ texte (mot hors bibliothèque),
   - **0 = Ignorer** cette étape,
   - **Retour** à l'étape précédente (sans perdre les choix faits avant),
   - **Annuler** le message,
   - **Valider** = aller directement à l'écran de validation (les étapes restantes sont ignorées).
4. **Les destinataires sont choisis en premier** (étape D), sauf s'ils sont déjà pré-remplis par le canal courant (dans ce cas l'étape D est sautée mais reste modifiable sur l'écran de validation) :
   - un canal (plusieurs utilisateurs) parmi **les canaux de sa faction auxquels il a accès**,
   - ou un utilisateur en direct (liste des joueurs connectés **de sa faction**, triée par escouade).
   **Un joueur ne peut jamais écrire hors de sa faction.** Seule exception : la catégorie URGENCE (sécurité réelle), automatiquement copiée au canal ORGA.
5. **Aucun lien entre deux messages.** Un SITREP suivi d'un RENS = deux messages distincts. On ne fusionne jamais.
6. En haut de l'écran : **zone « message en cours de composition »** (le texte se construit en direct) + **fil d'Ariane** (`… / SITREP / CONTACT / FORCES HOSTILES`).
7. **Types d'écrans d'étape** (déclarés dans `arbo.json` par un champ `"type"`) :
   - `choix` (défaut) : grille de boutons 1 à 8 ;
   - `molette` : saisie d'un **nombre ou d'une quantité** (nombre de pax, munitions, effectif disponible…) par une **molette** verticale type sélecteur rotatif, grosse et utilisable au pouce/avec des gants, plus boutons `−` / `+`, et quelques raccourcis (ex. 1 · 2 · 5 · 10). Paramètres : `min`, `max`, `pas`, `unite` (« pax », « %»…), valeur par défaut. Le choix « Inconnu » reste possible. Code du segment : `N<valeur>` (ex. `N7`) ;
   - `boussole` : saisie d'un **azimut**. L'écran affiche une rose des vents qui suit l'orientation du téléphone (API `DeviceOrientation` / `webkitCompassHeading` sur iPhone, avec la demande d'autorisation requise par iOS). Le joueur **pointe le téléphone** vers la direction voulue (compenser l'orientation de l'écran avec `screen.orientation.angle`, l'app étant tenue en paysage) et touche **« Verrouiller »** : l'azimut est enregistré en degrés + point cardinal (ex. « azimut 045° (NE) »). Si le capteur est absent, refusé ou instable : repli automatique sur 8 boutons N · NE · E · SE · S · SO · O · NO, ou molette 0-359°. Afficher un rappel « éloignez le téléphone des objets métalliques » et la précision indicative (±10-15°). Code du segment : `A<degrés>` (ex. `A045`) ;
   - `grille` : référence de grille en 2 touches (lettre puis chiffre).
   Une étape `molette` ou `boussole` compte pour **1 touche** (+ validation) dans le budget de 6 à 8 touches.
8. Certaines étapes sont **conditionnelles** : par ex. CONTACT → « RAS » termine le message ; « Forces hostiles » enchaîne VOLUME → ACTIVITÉ → LOCALISATION.

### 6.2 Écran de VALIDATION (fin de chaque message)

Affiche :
- le **message complet** tel qu'il sera lu,
- les **destinataires** (modifiables),
- l'**émetteur** (indicatif + escouade), l'**heure**, le **code du message**,
- pour un RENS : bascule **certitude** (Vu · Entendu · Supposé · Rapporté), défaut « Vu »,
- bascule **priorité** (Normal · Urgent),
- champ optionnel **référence de grille** (2 touches : lettre puis chiffre) si aucune localisation n'a été donnée,
- boutons : **ENVOYER** (vert, grand), Retour, Annuler.

(D'autres infos seront ajoutées plus tard : prévoir un composant extensible.)

### 6.3 Raccourcis

- Bouton latéral **Urgence** : ouvre directement la catégorie 5, destinataire ORGA + Canal Faction pré-remplis.
- Catégorie **9. CUSTOM** à l'étape 1 : message entièrement libre (champ texte), destinataires choisis normalement.

---

## 7. Codage des messages

- Chaque mot / étape correspond à un **chiffre**. La suite des chiffres forme le **code du message**.
- Un message commence toujours par le chiffre de sa catégorie : SITREP = 1, RENS = 2, ORDRE = 3, REQUÊTE = 4, URGENCE = 5, CUSTOM = 9.
- Dans chaque étape : **1 à 8** = mots de la bibliothèque, **9** = saisie custom (le texte libre est stocké à côté), **0** = étape ignorée.
- Les éléments Custom créés par l'admin pour la partie sont codés `L<n>` (lieu), `B<n>` (objectif), `V<n>` (VIP / personnage), `O<n>` (objet) (n = identifiant stable dans la partie) ; une référence de grille est codée `G<lettre><chiffre>` (ex. `GB3`). Un nombre saisi à la molette est codé `N<valeur>` (ex. `N7`), un azimut `A<degrés>` sur 3 chiffres (ex. `A045`).
- Format de stockage : segments séparés par des tirets, ex. `1-2-1-L03-4-1`. Le message est stocké **à la fois** sous forme de code + segments structurés (JSON) + texte rendu, pour qu'un futur plugin ATAK puisse le reconstituer à partir du code et de `arbo.json`.
- Documente ce format dans `docs/FORMAT_MESSAGES.md` (spécification lisible par un autre développeur).

---

## 8. L'arborescence v0 (`src/data/arbo.json`)

> **Important : ceci est un MODÈLE DE BASE, volontairement incomplet.** Les listes de sujets et les enchaînements seront complétés plus tard par l'équipe. Ton travail est de livrer :
> - une arborescence v0 fonctionnelle couvrant **chaque catégorie et chaque sujet** ci-dessous, chacun avec au moins une chaîne complète ;
> - une structure qui permet d'ajouter un sujet, un choix ou une étape **en modifiant uniquement `arbo.json`** ;
> - un guide `docs/ARBO_GUIDE.md` expliquant, avec un exemple, comment ajouter un sujet, un choix, une liste de précision ou un branchement conditionnel ;
> - le script `npm run check-arbo` (max 8 choix, codes uniques, listes référencées existantes, aucun parcours > 8 touches).
>
> Toutes les branches suivent le même **modèle générique** : `DESTINATAIRE → CATÉGORIE → SUJET → INFORMATION → PRÉCISIONS (0 à n listes) → VALIDATION`.

### 8.1 Schéma

```jsonc
{
  "version": "0.1",
  "listes": {                       // listes réutilisables (étapes de précision)
    "ETA": { "titre": "DÉLAI", "prefixe": "ETA", "choix": [
      { "code": 1, "bouton": "IMMÉDIAT", "texte": "immédiat" },
      { "code": 2, "bouton": "5 MN", "texte": "5 mn" }
    ]},
    "LIEU": { "titre": "LIEU", "prefixe": "vers", "dynamique": "lieux" } // + choix fixes possibles
  },
  "categories": [
    { "code": 1, "bouton": "SITREP", "texte": "SITREP", "sujets": [
      { "code": 2, "bouton": "MOUVEMENT", "choix": [
          { "code": 1, "bouton": "EN MOUVEMENT", "texte": "En mouvement" }
        ],
        "suite": ["LIEU", "ETA", "ETAT"]   // étapes enchaînées après le choix
      }
    ]}
  ]
}
```
Un choix peut surcharger la suite (`"suite": []` pour terminer, ex. RAS). Chaque liste peut définir un `prefixe` / `suffixe` pour que le texte rendu soit naturel (« vers », « ETA », « à »…). Le rendu final assemble : `CATÉGORIE : texte1 prefixe texte2, prefixe texte3…`.

### 8.2 Listes de précision réutilisables (max 8 choix chacune)

| Liste | Choix (code 1 → 8) |
|---|---|
| **VOLUME** | type `molette` : nombre de pax, 1 → 50, défaut 1, raccourcis 1 · 2 · 5 · 10, + « Inconnu » |
| **QUANTITÉ** | type `molette` générique (effectif disponible, munitions, quantité demandée…), bornes définies par l'étape |
| **ACTIVITÉ** | En déplacement · En position / statique · Fait feu · S'installe · En repli · En patrouille · Inconnue |
| **AZIMUT** (ex-DIRECTION) | type `boussole` : azimut en degrés ; repli N · NE · E · SE · S · SO · O · NO |
| **DISTANCE** | < 25 m · 25-50 m · 50-100 m · 100-200 m · 200-500 m · > 500 m |
| **ETA / DÉLAI** | Immédiat · 2 mn · 5 mn · 10 mn · 15 mn · 30 mn · Dès que possible · Sur ordre |
| **ÉTAT** (unité) | Opérationnelle 100 % · 75 % · 50 % · 25 % · Hors de combat |
| **LIEU** | Lieux et Objectifs Custom de la partie (dynamique, en premier) · Objectif · Position actuelle · Base / FOB · Point de ralliement · Grille (saisie lettre + chiffre) |
| **VIP** | VIP / Personnages Custom de la partie (dynamique) |
| **OBJET** | Objets Custom de la partie (dynamique) |
| **UNITÉ** | Escouades de la faction (dynamique) |
| **MODALITÉ** (ordres) | Discrétion · Au plus vite · En appui mutuel · Par l'itinéraire… (→ LIEU) · Sur mon signal |
| **PROCHAIN CR** | Immédiatement · Au contact adverse · À l'objectif · Dans 5 mn · Dans 15 mn · Après exécution · Sur demande |
| **ÉCHÉANCE** (requêtes) | Immédiat · Dès que possible · Dans 15 mn · Pour la suite |

### 8.3 Catégories et sujets

**Étape 1 — Catégorie** : 1 SITREP · 2 RENS · 3 ORDRE · 4 REQUÊTE · 5 URGENCE · 9 CUSTOM

**1. SITREP** — *Je suis / je peux* (situation de mon unité)
| Sujet | Choix | Suite |
|---|---|---|
| 1 CONTACT | RAS (fin) · Forces hostiles · Forces alliées · Autres / civils | VOLUME → AZIMUT → DISTANCE |
| 2 MOUVEMENT | En mouvement · En position · En repli · En attente · À l'assaut · En défense | LIEU → ETA → ÉTAT |
| 3 STATUT | Opérationnel · Capacité réduite · Incapable de poursuivre · Disponible pour mission · Blessés · Personnel manquant · Changement de chef | ÉTAT |
| 4 MISSION | Prêt · Commencée · En cours · Accomplie · Partiellement accomplie · Bloquée · Échec | LIEU → ETA |
| 5 LIAISON | Liaison perdue · Liaison rétablie · Comms dégradées · Radio HS · Munitions faibles · Matériel indisponible | UNITÉ |

**2. RENS** — *Je vois / j'entends* (observation)
| Sujet | Choix (nature) | Suite |
|---|---|---|
| 1 PERSONNES / UNITÉ | Adversaire · Ami · Civil · Non identifié | VOLUME → ACTIVITÉ → LIEU → AZIMUT |
| 2 VÉHICULE / MATÉRIEL | Véhicule · Arme collective · Drone / aéronef · Matériel abandonné + objets de la partie | ACTIVITÉ → LIEU → AZIMUT |
| 3 POSITION / INSTALLATION | Position occupée · Poste d'observation · Point de contrôle · Dépôt · Installation non identifiée | VOLUME → LIEU |
| 4 TERRAIN / ACCÈS | Itinéraire · Obstacle · Passage · Bâtiment · Couvert / abri | LIEU |
| 5 BRUIT / INDICE | Voix · Déplacement · Moteur · Tirs · Explosion · Lumière · Traces | AZIMUT → DISTANCE |
| 6 VIP / PERSONNAGE | VIP Custom de la partie (dynamique) | ACTIVITÉ → LIEU → AZIMUT |

Certitude (Vu / Entendu / Supposé / Rapporté) : bascule sur l'écran de validation, pas une étape.

**3. ORDRE** — *Fais ceci / fais-le comme ça*
| Sujet | Choix | Suite |
|---|---|---|
| 1 DÉPLACEMENT | Rejoindre · Avancer · Accélérer · Ralentir · S'arrêter · Reprendre · Changer d'itinéraire · Se replier | LIEU → MODALITÉ → ETA → PROCHAIN CR |
| 2 OBSERVATION | Observer · Surveiller · Reconnaître · Éclairer | LIEU → PROCHAIN CR |
| 3 POSITION / CONTRÔLE | Occuper · Tenir · Défendre · Contrôler · Interdire | LIEU → ETA |
| 4 COMBAT / APPUI | S'emparer de · Appuyer · Couvrir · Fixer · Rompre le contact · Cesser le feu | LIEU → MODALITÉ |
| 5 COORDINATION | Attendre · Se regrouper · Relever une unité · Se tenir en réserve · Se synchroniser | UNITÉ → LIEU → ETA |
| 6 VIP | Escorter · Protéger · Capturer · Neutraliser · Rechercher · Remettre à… | VIP → LIEU → ETA |
| 7 CONSIGNES | Modifier l'ordre · Annuler l'ordre · Demander un compte rendu | PROCHAIN CR |

**4. REQUÊTE** — *Je demande*
| Sujet | Choix | Suite |
|---|---|---|
| 1 INFORMATION | Position amie · Situation d'une unité · Adversaire · Terrain / itinéraire · Confirmation d'une observation | UNITÉ / LIEU |
| 2 ORDRE / AUTORISATION | Nouvelle mission · Précision · Autorisation d'action · Changement de position · Repli · Délai supplémentaire | ÉCHÉANCE |
| 3 RENFORT / RELÈVE | Personnel · Élément de réserve · Relève | VOLUME → LIEU → ÉCHÉANCE |
| 4 APPUI | Unité voisine · Feu · Observation / drone · Protection / escorte · Génie | LIEU → ÉCHÉANCE |
| 5 RESSOURCES | Munitions · Eau · Vivres · Énergie · Matériel + objets de la partie | LIEU → ÉCHÉANCE |
| 6 ASSISTANCE | Médical (jeu) · Évacuation · Transport · Dépannage · Transmissions · Recherche de personnel | LIEU → ÉCHÉANCE |

**5. URGENCE** — *HRP, sécurité réelle* (toujours copiée au canal ORGA, priorité Urgent forcée)
| Choix | Suite |
|---|---|
| Blessé réel · Arrêt de jeu / cessez-le-feu HRP · Danger réel (feu, chute, malaise) · Joueur perdu / isolé · Besoin d'un marshal · Problème matériel HRP | LIEU (grille) |

**9. CUSTOM** — message libre (champ texte), destinataires choisis normalement.

### 8.4 Exemples à faire passer en tests unitaires

1. `ALPHA de ZULU-2 / SITREP : En mouvement vers Objectif, ETA 10 mn, unité opérationnelle 100 %.`
   Parcours : SITREP → MOUVEMENT → EN MOUVEMENT → OBJECTIF → 10 MN → 100 % = **6 touches** + ENVOYER (destinataire pré-rempli par le canal).
2. `ZULU-2 de ALPHA / ORDRE : Accélérer mouvement, prochaine communication au contact adverse.`
   Parcours : ORDRE → DÉPLACEMENT → ACCÉLÉRER → (Ignorer LIEU) → (Ignorer MODALITÉ) → (Ignorer ETA) → AU CONTACT ADVERSE. Variante plus rapide : ✓ Valider dès que l'info utile est donnée.
3. `SITREP : Contact RAS.` → 3 touches.
4. `RENS : 7 adversaires en déplacement, B3, azimut 045° (NE).` (certitude : Vu) — nombre saisi à la molette, azimut à la boussole.

Vérifie dans les tests que le code généré, les segments et le texte rendu sont corrects, et qu'**aucun parcours standard ne dépasse 8 touches**.

---

## 9. Robustesse terrain

- **Réseau instable** : un message composé hors connexion est mis en **file d'attente locale** et envoyé dès le retour du réseau (statut visible : ⏳ en attente → ✓ envoyé → ✓✓ reçu par au moins un destinataire si faisable simplement).
- Reconnexion automatique au Realtime, rechargement des messages manqués depuis le dernier horodatage reçu.
- Écran qui reste allumé pendant la partie (Wake Lock API si dispo, option dans Réglages).
- Performance : l'app doit s'ouvrir en moins de 2 s en 4G moyenne ; pas d'images lourdes.

## 9 bis. Couche de transport (4G/5G ou LoRa)

- Dès la phase 4, isole l'envoi/réception derrière une interface unique `src/transport/` (`send(message)`, `onMessage(cb)`, `status`), avec deux implémentations : `SupabaseTransport` (réseau mobile) et `LoraTransport`. Le reste de l'app ne sait pas quel transport est utilisé.
- **LoRa via Meshtastic** :
  - liaison téléphone ↔ boîtier par **Web Bluetooth** (ou **Web Serial** en USB) avec la lib JS officielle Meshtastic ;
  - ⚠️ Web Bluetooth fonctionne sur **Chrome Android**, pas sur **iPhone (Safari)** : sur iOS, griser l'option LoRa avec une explication ;
  - débit LoRa très faible (~200 octets par paquet) : on transmet **uniquement le code compact du message** (§7) + émetteur + destinataire + horodatage, et le récepteur reconstruit le texte grâce à `arbo.json` et au vocabulaire Custom de la partie (pré-chargés en cache). C'est la raison d'être du codage numérique ;
  - le texte libre (« 9 ») est tronqué à une longueur max configurable en mode LoRa ;
  - un canal Meshtastic par faction, chiffré avec une clé générée par l'admin et incluse dans le QR de faction ;
  - si un téléphone repasse en ligne, il **synchronise** vers Supabase les messages reçus/envoyés en LoRa (sans doublon, via un identifiant unique de message).
- Le module LoRa est développé en **phase 6**, mais l'interface de transport et le format compact doivent être prêts dès la phase 4.

---

## 10. Données et sécurité (Supabase)

Tables minimales (à affiner, propose le SQL) :
`games`, `factions` (+ `join_code`), `channels` (type : faction / squad / orga / direct), `squads`, `players` (lié à `auth.uid()`, indicatif, faction, escouade, rôle : joueur / orga), `messages` (game, channel ou destinataire direct, émetteur, code, segments JSON, texte, certitude, priorité, grille, created_at), `channel_members` (joueur ou escouade ↔ canal), `game_library` (vocabulaire Custom — type : lieu / objectif / vip / objet, libellé, texte, grille, factions visibles, branches d'arborescence ciblées, code stable).

Règles RLS impératives :
- une table `channel_members` (joueur ↔ canal) définit les canaux accessibles ; un joueur ne lit et n'écrit **que** dans les canaux de **sa faction** dont il est membre, plus ses messages directs (avec des joueurs de sa faction uniquement) ;
- `game_library` (vocabulaire Custom) : écriture réservée à l'admin, lecture filtrée par faction ;
- **jamais** d'accès aux canaux d'une autre faction ;
- le rôle ORGA lit tout dans sa partie ;
- l'admin (organisateur authentifié) gère uniquement les parties qu'il a créées ;
- l'inscription d'un joueur passe par une fonction RPC `join_game(code, indicatif, squad_id)` qui valide le code du QR.

---

## 11. Plan de développement par phases

| Phase | Contenu | Critère de fin |
|---|---|---|
| **0** | Repo, Vite multi-pages, déploiement GitHub Pages (Action), projet Supabase, migrations, README d'installation pas à pas | Page « Hello BSE » en ligne sur GitHub Pages, connectée à Supabase |
| **1** | Page Admin : login, CRUD parties / factions, génération des canaux + gestion des accès, module Custom (lieux, objectifs, VIP, objets), grille, QR codes + planche imprimable | Je crée une partie complète avec son vocabulaire Custom et j'imprime les QR |
| **2** | Page Joueur : scan QR, indicatif, escouade, session persistante, écran Réglages (thème clair/sombre, choix du mode de transmission — LoRa affiché « bientôt ») | Deux téléphones rejoignent deux factions différentes |
| **3** | Écran Canaux : onglets canaux, directs, temps réel, format d'affichage, non-lus | Messages libres échangés en temps réel, cloisonnement des factions vérifié |
| **4** | Moteur de composition (`src/engine`, testé) + écrans du composeur + validation + envoi | Les 4 exemples du §8.4 passent, en tests et sur téléphone |
| **5** | Urgence (raccourci, son, vibration, acquittement ORGA), réglages des canaux affichés et des alertes par canal / ping, lecture vocale (§5 ter), réponses rapides, file hors ligne, supervision admin, export | Test grandeur nature sur le terrain |
| **6** (plus tard) | Transport LoRa / Meshtastic (§9 bis), éditeur d'arborescence dans l'admin spécification du plugin ATAK | — |

---

## 12. Hors périmètre v1 (ne pas développer, mais ne pas bloquer)

Comptes permanents, XP, missions, économie, carte et géolocalisation, speech-to-text. (Le LoRa est prévu en phase 6.) L'architecture doit simplement permettre de les ajouter plus tard.

---

**Commence par me poser tes questions bloquantes, puis propose la structure du dépôt et le SQL de la phase 0.**
