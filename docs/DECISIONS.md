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
