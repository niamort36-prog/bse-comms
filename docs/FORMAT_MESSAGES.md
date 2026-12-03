# Format des messages BSE COMMS

Spécification destinée à tout développeur qui doit lire, produire ou reconstituer un message BSE COMMS (futur plugin ATAK, passerelle LoRa, outil de débrief) **sans dépendre de l'interface**.

## 1. Principe

Un message est composé étape par étape dans une arborescence de mots (`src/data/arbo.json`). Chaque étape franchie produit un **segment**. La suite des codes de segments, séparés par des tirets, forme le **code du message** :

```
1-2-1-L03-4-1
│ │ │  │  │ └─ ÉTAT : 1 = « unité opérationnelle 100 % »
│ │ │  │  └─── ETA : 4 = « 10 mn »
│ │ │  └────── LIEU : L03 = lieu Custom n°3 de la partie
│ │ └───────── information : 1 = « En mouvement »
│ └─────────── sujet : 2 = MOUVEMENT
└───────────── catégorie : 1 = SITREP
```

Le code + `arbo.json` (même version) + le vocabulaire Custom de la partie suffisent pour reconstituer le texte.

## 2. Ordre des étapes

```
CATÉGORIE → [SUJET] → INFORMATION → listes de précision (« suite ») → fin
```

- **Catégorie** (toujours le 1er segment) : `1` SITREP · `2` RENS · `3` ORDRE · `4` REQUÊTE · `5` URGENCE · `9` CUSTOM.
- **Sujet** : seulement si la catégorie a des `sujets` (URGENCE n'en a pas, CUSTOM non plus).
- **Information** : un choix du sujet (ou de la catégorie s'il n'y a pas de sujet).
- **Listes de précision** : dans l'ordre de la `suite` du choix d'information si elle existe, sinon de la `suite` du sujet. Une `suite` vide (`[]`) termine le message (ex. CONTACT → RAS).
- **Branchement** : un choix d'une liste peut avoir sa propre `suite`, insérée avant les listes restantes, ou les **remplaçant** si `"remplace": true`.
- **CUSTOM (9)** : la catégorie est suivie d'un unique segment texte libre (`9-9`).

Le destinataire ne fait **pas** partie du code (il est transmis à côté).

## 3. Codes de segment

| Code | Signification | Exemple |
|---|---|---|
| `1` … `8` | Choix de la bibliothèque (`code` dans arbo.json) | `4` = 10 MN dans ETA |
| `9` | Saisie libre ; le texte est dans le segment (`texte`) | `9` |
| `0` | Étape ignorée | `0` |
| `L<n>` `B<n>` `V<n>` `O<n>` | Vocabulaire Custom de la partie : Lieu, oBjectif, VIP, Objet. `n` sur 2 chiffres, identifiant stable dans la partie | `L03`, `B01` |
| `U<n>` | Escouade de la faction de l'émetteur, rang `n` (ordre défini par l'admin) | `U2` |
| `N<valeur>` / `NX` | Nombre saisi à la molette / nombre inconnu | `N7` |
| `A<ddd>` | Azimut en degrés sur 3 chiffres | `A045` |
| `G<lettre><chiffre>` | Référence de grille | `GB3` |

Une référence de grille ajoutée sur l'écran de validation (message sans localisation) est ajoutée **en fin de code** : `2-5-4-GD5`.

## 4. Stockage (table `messages`)

| Colonne | Contenu |
|---|---|
| `id` | UUID généré par l'émetteur (anti-doublon file hors ligne / LoRa) |
| `category` | Code de catégorie (1, 2, 3, 4, 5, 9) |
| `code` | Code du message, ex. `2-1-1-N7-1-GB3-A045` |
| `segments` | JSON : liste des segments `{ etape, code, label, texte?, valeur?, pluriel? }` |
| `text` | Texte rendu, sans la catégorie : `7 adversaires en déplacement, B3, azimut 045° (NE).` |
| `certainty` | RENS uniquement : `vu` · `entendu` · `suppose` · `rapporte` |
| `priority` | `normal` · `urgent` (forcé à `urgent` pour la catégorie 5) |
| `grid` | Référence de grille éventuelle (`B3`) |
| `reply_to` | Catégorie 6 : message auquel on répond (réponse rapide). Autre catégorie : message dont celui-ci est la **suite liée** (🔗) |
| `channel_id` / `recipient_player_id` | Destinataire : un canal **ou** un joueur (direct) |
| `sender_player_id`, `sender_callsign` | Émetteur |
| `created_at` | Heure serveur (fait foi) ; `client_created_at` = heure de composition |

## 5. Rendu du texte

1. Texte de l'information (`texte` du choix, ou saisie libre).
2. Pour chaque liste suivante non ignorée : `jonction` + `prefixe` + texte du choix. Par défaut `jonction = ", "`.
3. Liste `molette` avec `gabarit` : le nombre s'intègre à l'information, ex. `"{n} {info}"` → « 7 adversaires » (forme `pluriel` si n > 1 ou inconnu).
4. Majuscule initiale, point final.

`prefixe`, `jonction` et `gabarit` peuvent être surchargés dans une entrée de `suite` : `{ "liste": "LIEU", "prefixe": "à" }`.

## 6. Affichage

```
> 14h12 / ALPHA de ZULU-2 [1-2-1-L03-4-1] — SITREP : En mouvement vers le Booze Bar, ETA 10 mn, unité opérationnelle 100 %.
```
`heure locale / DESTINATAIRE de ÉMETTEUR [code] — CATÉGORIE : texte (certitude)`. Le code est masquable (Réglages).

## 7. Exemples (tests unitaires `tests/engine.test.js`)

| Touches | Code | Texte |
|---|---|---|
| SITREP → MOUVEMENT → EN MOUVEMENT → OBJECTIF → 10 MN → 100 % | `1-2-1-1-4-1` | En mouvement vers Objectif, ETA 10 mn, unité opérationnelle 100 %. |
| ORDRE → DÉPLACEMENT → ACCÉLÉRER → 0 → 0 → 0 → AU CONTACT ADVERSE | `3-1-3-0-0-0-2` | Accélérer mouvement, prochaine communication au contact adverse. |
| SITREP → CONTACT → RAS | `1-1-1` | Contact RAS. |
| RENS → PERSONNES → ADVERSAIRE → molette 7 → EN DÉPLACEMENT → grille B3 → boussole 45° | `2-1-1-N7-1-GB3-A045` | 7 adversaires en déplacement, B3, azimut 045° (NE). |

## 8. Transmission compacte (LoRa, phase 6)

Sur LoRa (~200 octets par paquet), on transmet uniquement : `id`, `code`, émetteur, destinataire, horodatage, et les textes libres (`9`) tronqués. Le récepteur reconstruit `text` avec le moteur (`src/engine/composer.js`) à partir du code, de `arbo.json` et du vocabulaire Custom pré-chargé. La version de `arbo.json` doit être identique chez l'émetteur et le récepteur.
