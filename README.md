# BSE COMMS

Web App de communication tactique par messages pré-construits pour l'airsoft (Bravo Sierra Events).
Spécification complète : [docs/SPEC.md](docs/SPEC.md) · décisions : [docs/DECISIONS.md](docs/DECISIONS.md).

- `index.html` : page joueur · `admin.html` : page organisateur
- Front statique (Vite + JS vanilla) sur **GitHub Pages**, back-end **Supabase** (Postgres + Realtime + Auth + RLS).

## Installation pas à pas (phase 0)

### 1. Projet Supabase
1. Créer un compte sur <https://supabase.com> puis **New project** (région Europe, ex. `eu-west-3` Paris). Noter le mot de passe de la base.
2. **SQL Editor** → *New query* → coller le contenu de `supabase/migrations/20261201000000_schema_initial.sql` → **Run**.
   (Ou, avec la CLI : `npx supabase link --project-ref <ref>` puis `npx supabase db push`.)
3. **Authentication → Sign In / Providers** :
   - activer **Allow anonymous sign-ins** (connexion des joueurs) ;
   - désactiver **Allow new users to sign up** (les comptes organisateurs sont créés à la main).
4. **Authentication → Users → Add user** : créer chaque compte organisateur (email + mot de passe, cocher *Auto confirm*).
5. **Project Settings → API** : copier **Project URL** et la clé **anon public**.
   ⚠️ Ne jamais copier la clé `service_role` dans le projet.

### 2. En local
```powershell
npm install
copy .env.example .env   # puis coller l'URL et la clé anon dans .env
npm run dev              # http://localhost:5173 (joueur) et /admin.html
npm test
```
Pour tester sur téléphone : même Wi-Fi que le PC, ouvrir l'adresse « Network » affichée par `npm run dev`.

### 3. GitHub + GitHub Pages
1. Créer un dépôt **bse-comms** sur GitHub (public, ou privé avec un compte qui autorise Pages).
2. Dans le dépôt : **Settings → Secrets and variables → Actions → New repository secret** :
   `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
3. **Settings → Pages → Source : GitHub Actions**.
4. Pousser le code :
   ```powershell
   git add .
   git commit -m "Phase 0"
   git remote add origin https://github.com/<user>/bse-comms.git
   git push -u origin main
   ```
5. L'onglet **Actions** montre le déploiement ; le site est ensuite sur `https://<user>.github.io/bse-comms/`.
6. Dans Supabase, **Authentication → URL Configuration** : mettre cette adresse en *Site URL*.

Critère de fin de phase 0 : la page affiche « 🟢 Supabase connecté — Réponse serveur : pong ».

## Logo
Déposer le logo Bravo Sierra en `public/logo.png` (sinon le logo provisoire `public/logo.svg` est utilisé).

## Guide utilisateur (PDF)
`public/BSE_COMMS_Guide.pdf`, accessible depuis l'écran **Docu** (joueur et admin) : fonctionnement, utilisation, arborescence complète des messages, FAQ.
L'arborescence du guide est lue dans `src/data/arbo.json` : après chaque modification du vocabulaire, régénérer le PDF (nécessite Microsoft Edge ou Chrome) puis le committer :
```powershell
npm run guide
```

## Notifications écran éteint (Web Push)

1. **SQL Editor** → coller `supabase/migrations/20261203010000_push_notifications.sql` → **Run**.
2. Clés VAPID : `supabase/.env.push` (local, ignoré par git). La clé publique est déjà dans `src/player/push.js`.
   Pour en générer de nouvelles, remplacer les deux en même temps (les abonnements existants deviennent invalides).
3. Dans le dossier `bse-comms` :
   ```
   npx supabase login
   npx supabase secrets set --env-file supabase/.env.push --project-ref <ref>
   npx supabase functions deploy notify --project-ref <ref>   (en ligne : slug « clever-service », cf. NOTIFY_FUNCTION dans src/player/push.js)
   ```
4. Côté joueur : Réglages → « Notifications écran éteint » → Activées.
   Brave Android : activer « Utiliser les services Google pour les notifications push ».
   iPhone : app installée sur l'écran d'accueil (iOS 16.4+).
