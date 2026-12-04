# Guide : modifier l'arborescence (`src/data/arbo.json`)

Tout le vocabulaire des messages est dans **un seul fichier de données** : `src/data/arbo.json`.

> **Depuis la v1.0, les catégories SITREP, RENS, ORDRE et REQUÊTE viennent du fichier Excel « BSE COMMS - Détail arborescence.xlsx ».** Après modification de l'Excel :
>
> ```powershell
> python scripts/import-arbo.py "cheminers\BSE_COMMS_-_Détail_arborescence.xlsx"
> npm test
> npm run guide
> ```
>
> Chaque choix porte une `phrase` (colonne REMARQUE) : « X » y est remplacé par la valeur saisie dans l'écran de variable (GRILLE, POI, UNITE_X, NOMBRE, POURCENTAGE, DISTANCE_M, DIRECTION, DUREE, HEURE). Les options imbriquées sont des listes `OPT_<code>`. URGENCE, CUSTOM et les réponses rapides restent éditées à la main dans `arbo.json`. Ajouter un mot, un sujet ou une étape ne demande **aucune modification de code**.

Après chaque modification :

```powershell
npm run check-arbo
```

Le script refuse le fichier si une étape a plus de **8 choix**, si deux choix ont le **même code**, si une liste référencée **n'existe pas**, ou si un parcours dépasse **8 touches**. `npm test` le lance aussi, et la mise en ligne (GitHub Action) échoue si l'arborescence est invalide.

> ⚠️ Ne changez pas le `code` d'un choix existant : les anciens messages et les futurs appareils LoRa reconstruisent le texte à partir des codes. Ajoutez plutôt un nouveau code, et augmentez `version` en cas de changement important.

## Vocabulaire

| Terme | Rôle |
|---|---|
| `categories` | Étape 1 (SITREP, RENS…). Chaque catégorie a des `sujets`, ou directement des `choix` (URGENCE), ou `"libre": true` (CUSTOM). |
| `sujets` | Étape 2. Chaque sujet a des `choix` (l'information) et une `suite`. |
| `choix` | Un bouton : `code` (1 à 8), `bouton` (libellé affiché), `texte` (inséré dans le message), `oral` (optionnel, lecture vocale), `pluriel` (optionnel). |
| `listes` | Étapes de précision réutilisables (ETA, LIEU…). |
| `suite` | Listes enchaînées après un choix : `["LIEU", "ETA"]`. |

## 1. Ajouter un choix

Ajouter « 45 MN » à la liste ETA (si elle a moins de 8 choix) :

```json
"ETA": {
  "titre": "DÉLAI", "prefixe": "ETA", "jonction": ", ",
  "choix": [
    { "code": 1, "bouton": "IMMÉDIAT", "texte": "immédiat" },
    …
    { "code": 8, "bouton": "SUR ORDRE", "texte": "sur ordre" }
  ]
}
```

ETA a déjà 8 choix : il faut en retirer un avant d'en ajouter un. C'est voulu (8 boutons maximum par écran).

## 2. Ajouter un sujet

Ajouter un sujet « 6. MÉTÉO » au SITREP :

```json
{
  "code": 6, "bouton": "MÉTÉO",
  "choix": [
    { "code": 1, "bouton": "BROUILLARD", "texte": "Brouillard" },
    { "code": 2, "bouton": "PLUIE", "texte": "Pluie" }
  ],
  "suite": [{ "liste": "LIEU", "prefixe": "sur" }]
}
```

à placer dans `categories[0].sujets` (la catégorie SITREP).

## 3. Créer une liste de précision

```json
"listes": {
  "VISIBILITE": {
    "titre": "VISIBILITÉ", "prefixe": "visibilité", "jonction": ", ",
    "choix": [
      { "code": 1, "bouton": "BONNE", "texte": "bonne" },
      { "code": 2, "bouton": "RÉDUITE", "texte": "réduite" },
      { "code": 3, "bouton": "NULLE", "texte": "nulle" }
    ]
  }
}
```

puis l'utiliser : `"suite": ["VISIBILITE", "LIEU"]`.

Rendu : `texte du choix` + `jonction` + `prefixe` + `texte`. Ex. « Brouillard, visibilité réduite ».

### Types d'étapes

| `type` | Écran | Paramètres |
|---|---|---|
| `choix` (défaut) | Boutons 1 à 8 | `choix` |
| `molette` | Nombre au pouce | `min`, `max`, `pas`, `defaut`, `raccourcis`, `unite`, `inconnu`, `gabarit`, `gabarit_inconnu` |
| `boussole` | Azimut (capteur ou 8 directions) | — |
| `grille` | Grille du terrain (lettre + chiffre) | — |
| `direction` | Cadrans secteur horaire (12 H) / points cardinaux (12) | — |
| `heure` | Cadrans heures / minutes | — |

Un choix `{ "code": 5, "bouton": "GRILLE", "grille": true }` ouvre la saisie de grille (lettre puis chiffre).

### Choix dynamiques

`"dynamique": "LIEU"` (ou `VIP`, `OBJET`) ajoute en tête le vocabulaire Custom créé par l'admin pour la partie, selon les branches cochées. `"dynamique": "UNITE"` liste les escouades de la faction. Sur un sujet, `"prefixe_dynamique": "Demande"` préfixe ces entrées.

## 4. Surcharger une liste dans une suite

La même liste peut se lire différemment selon le contexte :

```json
"suite": [
  { "liste": "LIEU", "prefixe": "à" },
  { "liste": "VOLUME", "gabarit": "{n} {info}" }
]
```

- `prefixe` / `jonction` : mot et séparateur avant le texte.
- `gabarit` (molette) : `{n}` = nombre, `{info}` = texte de l'information (au pluriel si n > 1 et si le choix a un `pluriel`).

## 5. Branchement conditionnel

- **Terminer le message** sur un choix : `"suite": []` (ex. CONTACT → RAS).
- **Changer la suite** pour un choix d'information : donner une `suite` au choix ; elle remplace celle du sujet.

  ```json
  { "code": 2, "bouton": "EN POSITION", "texte": "En position",
    "suite": [{ "liste": "LIEU", "prefixe": "à" }, "ETAT"] }
  ```
- **Insérer une étape** après un choix de liste : `suite` sur ce choix, insérée avant les étapes restantes. Ajouter `"remplace": true` pour qu'elle remplace les étapes restantes (utile pour rester sous 8 touches).

  ```json
  { "code": 4, "bouton": "PAR L'ITINÉRAIRE…", "texte": "par l'itinéraire", "remplace": true,
    "suite": [{ "liste": "LIEU", "prefixe": "" }] }
  ```

## Budget de touches

Chaque étape compte 1 touche (une grille en compte 2, une molette ou une boussole 1). Le parcours le plus long est affiché par `npm run check-arbo` ; il ne doit pas dépasser 8. Le destinataire (s'il n'est pas pré-rempli par le canal) et ENVOYER ne sont pas comptés.
