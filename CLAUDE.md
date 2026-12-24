# TrackMyTravels

Application web auto-hébergée de suivi de voyages, façon Polarsteps : carnet de bord des voyages passés ET planification des voyages à venir, carte du monde des pays visités, photos, budget, météo, fiches pays (Explorer). Repo : `github.com/joanRds/TrackMyTravels` (anciennement FollowMyTravels).

## Façon de travailler avec Joan (important)

- **Tutoie Joan**, en français. Le texte de l'app, le README et les messages de commit sont en français.
- **Pose les vrais choix à Joan avant de les construire** (direction visuelle, bibliothèques, modèle de données, nouvelles fonctions). Une question à la fois, pas tout d'un coup. Travail pas à pas.
- **Pas de pull request** : commit et push directement sur `main`.
- Commits **non signés** (`git config --local commit.gpgsign false`), auteur `joanRds <187500970+joanRds@users.noreply.github.com>`, avec un trailer `Co-Authored-By: Claude …`.
- Joan teste sur **iPhone (Safari)** : vérifie les safe areas (`viewport-fit=cover`) et les éléments sticky sur mobile. Pour montrer une interface, envoie des captures bureau + mobile.
- **App bilingue français / anglais** : toute nouvelle chaîne visible va dans `i18n/locales/fr.json` ET `en.json`.
- Ne commite jamais `.claude/`, `.env`, `.DS_Store`, `*.tgz`, `.fix.bundle` ni de fichiers temporaires. Pas de secrets ni de mots de passe dans le dépôt.

## Stack

Nuxt 4 (Vue 3, TypeScript ~5.9) · Nuxt UI 4 (Tailwind 4, pas de widgets natifs alert/confirm/select/date) · PostgreSQL 16 + Drizzle ORM · MapLibre GL (cartes) · `nuxt-auth-utils` (sessions, cookie scellé) · `@nuxtjs/i18n` · `sharp` (photos) · `exifr` (EXIF) · `zod` (validation) · `circle-flags` (drapeaux ronds « pastille verre », composant `FlagIcon`, images canvas via `drawFlagPastille`). Polices et icônes (Lucide) embarquées : aucune dépendance externe obligatoire à l'exécution.

## Commandes

```bash
npm install
docker compose up -d db                       # Postgres local (ou un autre)
NUXT_DATABASE_URL=postgres://travels:<mdp>@localhost:5432/travels npm run dev
npx nuxi typecheck                            # = npm run typecheck (TypeScript doit rester ~5.9, vue-tsc casse avec TS 7)
npm run build
npm run db:generate                           # après modif de server/database/schema.ts, puis commiter le SQL généré
npm run db:studio
docker compose up -d --build                  # lancer l'app complète (app + db)
node scripts/build-countries.mjs              # régénère public/countries-info*.json
node scripts/build-places.mjs                 # régénère server/data/places.json
node scripts/build-cities.mjs                 # régénère public/cities.json (noms de villes de l'atlas, depuis places.json)
```

Pas de suite de tests : on vérifie avec le typecheck et en lançant l'app. Les migrations s'appliquent toutes seules au démarrage (`server/plugins/migrate.ts`).

## Structure

- `app/` : front Nuxt. `pages/` (index = atlas, `trips/`, `explorer`, `stats`, `account`, `admin`, `login`, `signup`, `welcome`, `reset-password`), `components/` (AtlasMap, TripMap, ExplorerMap en `.client.vue`, StepForm, TripBudget, TripRecap, PhotoViewer, PlaceSearch, LanguageSwitcher…), `composables/`, `middleware/auth.global.ts`, `utils/` (i18nCore, serverMessages, transportIcons, tripRecap), `assets/css/main.css` (palette sand/petrol).
- `server/api/` : routes REST (auth, account, admin, trips, steps, photos, places, expenses, countries, bases, geo, stats, legs, routes, rates, health, import).
- `server/database/` : `schema.ts` (Drizzle) et `migrations/` (0000 à 0009).
- `server/utils/` : auth, ownership, validation, photos, weather, geo, demo (données d'exemple), importFlag…
- `server/data/places.json` : villes GeoNames embarquées. `public/countries-info.json` (+ `.en.json`) : fiches pays.
- `shared/` : types et utils partagés (airlines, currencies). `scripts/` : générateurs de données et bannière. `i18n/locales/` : `fr.json`, `en.json`.

## Modèle de données

Toutes les tables portent un `user_id` (chaque compte ne voit que ses données). Tables : `users` (rôle admin/user, `locale`, `session_version`), `auth_tokens` (invitations 7 j / réinitialisations 24 h, empreinte SHA-256 seulement), `trips`, `steps`, `places`, `photos`, `visited_countries`, `bases`, `expenses`.

- **Un seul type `trip`** avec `status` `planned` | `done` (voyages passés et futurs ensemble), `budget_eur`, `cover_photo_id`.
- `trip` → `steps` ordonnées (`position`, lieu, `country_code`, `lat/lng`, `transport` d'arrivée, compagnie et n° de vol, dates, hébergement, notes, `journal`, `mood` 1-5, `weather` jsonb) → `places` à voir/faire (`kind`, `done`).
- `photos` : rattachées au voyage et éventuellement à une étape ; on ne garde que les versions redimensionnées (`<fileName>.webp` + `-thumb.webp`), pas l'original ; EXIF date/GPS utilisés pour rattacher à l'étape la plus proche.
- `expenses` : par voyage, dans leur monnaie, taux modifiable, montant converti en EUR stocké ; 6 catégories fixes.
- Pays visités = pays des étapes de voyages `done` + pays cochés à la main (`visited_countries`). Pays uniquement « prévus » : style différent sur la carte. `bases` (aéroport de départ, domicile) sont exclues du « pays le plus visité ».
- Cartes (atlas, voyage, Explorer ; pas les récaps ni exports) : noms de villes hors ligne (`public/cities.json`, `app/utils/cityLabels.ts`, progressifs selon population/zoom). Glyphes PBF Atkinson dans `public/fonts/Atkinson/` (générés par `scripts/build-glyphs.mjs`). Noms en français seulement.
- Sur la carte : un trait identique par trajet + petite icône de transport (avion en arc pointillé).

## Variables d'environnement

Docker Compose (`.env`, voir `.env.example`) :

| Variable | Rôle |
|---|---|
| `POSTGRES_PASSWORD` | **Obligatoire** (compose refuse de démarrer sans) : `openssl rand -hex 24` |
| `APP_SECRET` | **Obligatoire**, scelle les cookies de session (≥ 32 car.), `openssl rand -base64 32` ; le changer déconnecte tout le monde |
| `APP_PORT` | Port exposé (3000) |
| `COOKIE_SECURE` | `true` dès que l'app est servie en https, `false` en http sur le réseau local |
| `TRUST_PROXY` | `true` derrière un proxy/tunnel (Cloudflare : IP lue dans `CF-Connecting-IP`) ; `false` si exposée directement |

Côté Nuxt/Node : `NUXT_DATABASE_URL`, `NUXT_APP_SECRET`, `NUXT_SESSION_COOKIE_SECURE`, `NUXT_TRUST_PROXY`, `NUXT_UPLOAD_DIR` (`/data/uploads` en Docker), `NUXT_PHOTON_URL` (recherche de lieux en ligne, vide = désactivée), `NUXT_WEATHER_URL` (Open-Meteo) et `NUXT_RATES_URL` (Frankfurter), vides = désactivées, `MIGRATIONS_DIR`, `DEMO_DATA=true` (crée des voyages d'exemple si aucun voyage + compte démo ; démo seulement).

## Déploiement

- **Production de Joan** : sur son Mac via `docker compose`, exposée par un **tunnel Cloudflare** sur `trackmytravels.fr`, protégée par Cloudflare Access (donc `TRUST_PROXY=true`, `COOKIE_SECURE=true`). Cible d'origine : Raspberry Pi 4/5 ou PC (image multi-arch amd64/arm64).
- **Démo** : https://trackmytravels-demo.onrender.com, plan gratuit Render (Francfort), décrite par `render.yaml`, `DEMO_DATA=true`. Chaque push sur `main` la redéploie. Elle s'endort après 15 min, la base gratuite expire, les photos sont perdues à chaque redémarrage.
- Sauvegarde : `docker compose exec db pg_dump -U travels travels > sauvegarde.sql`. Volumes : `db-data` et `uploads`.
- Premier lancement : page `/welcome` pour créer le compte admin (il récupère les données existantes). Inscription ensuite par lien d'invitation à usage unique ; mot de passe oublié = lien généré par l'admin (pas d'e-mails).

## Langues (FR / EN)

`@nuxtjs/i18n`, stratégie `no_prefix`, défaut `fr`. **Pas de préfixe `/en`, mais les URLs des pages sont toujours en anglais** (`/trips`, `/login`, `/account`, `/signup`, `/welcome`, `/reset-password`, query `?next=`, `?token=`) ; les anciennes URLs françaises redirigent (`routeRules` dans `nuxt.config.ts`). La langue est enregistrée dans le compte (`users.locale`) et dans le cookie `tmt-locale` ; visiteur nouveau : langue du navigateur, sinon `fr`.

- Chaînes : `i18n/locales/{fr,en}.json`. Helpers : `app/utils/i18nCore.ts` (`tr()`, `dateFmt()`, `numFmt()`, `countryName()`).
- Les messages d'erreur du serveur restent en français côté serveur et sont traduits côté client dans `app/utils/serverMessages.ts` : y ajouter chaque nouveau message serveur.
- Piège : dans vue-i18n, écrire `{'@'}` pour un `@` dans un message.
- Les données de démo (`server/utils/demo.ts`) restent en français.

## Explorer

Page `/explorer` : globe plein écran (`ExplorerMap.client.vue`, volontairement séparé d'AtlasMap) + fiche pays flottante, bouton « pays au hasard » (préfère les pays non visités). Lien direct `?country=JP` (l'ancien `?pays=` est encore lu). Les données viennent de `public/countries-info.json` (fr) et `countries-info.en.json`, **générés par `scripts/build-countries.mjs`** (mledoze/countries ODbL + population Natural Earth ; REST Countries n'est plus utilisé). Anecdotes écrites à la main dans `scripts/country-facts.json` / `country-facts.en.json` : rester prudent sur les faits.

## Design « Carnet de nuit »

Bleu pétrole sombre (échelle `petrol`), terres couleur sable (échelle `sand`, primaire `#e8d2a2`), tracés lumineux (menthe/or) sur la carte. Thème sombre par défaut. Polices : Bricolage Grotesque (titres) et Atkinson Hyperlegible (texte). Interrupteurs et sélecteur de langue en « liquid glass ». Utilise le skill `frontend-design` pour toute nouvelle interface ; Nuxt UI pour les composants (pas de `alert`/`confirm` natifs : voir `ConfirmDialog`/`useConfirm`).

## Sécurité

- **Import Polarsteps DÉSACTIVÉ et en pause définitive** (audit de sécurité : pas de limite de taille ni de protection zip bomb). Drapeau `POLARSTEPS_IMPORT_ENABLED = false` dans `server/utils/importFlag.ts`. **Ne pas le réactiver ni le corriger sauf si Joan le demande.** Le code (`server/utils/polarsteps.ts`, `server/api/import/`, section dans `app/pages/account.vue`) reste en place, inactif.
- Mot de passe Postgres obligatoire, avertissement au démarrage si c'est une valeur par défaut (`server/plugins/weak-db-password.ts`). Sessions invalidées au changement de mot de passe (`session_version`). Limite d'essais de connexion par IP. En-têtes de sécurité dans `routeRules`. Limite de taille d'upload vérifiée côté serveur, cache des taux de change borné.
- Un audit de sécurité (skill `security-audit`) a été fait le 2026-12-23 ; ne pas le recommiter dans `.claude/`.

## Pièges connus

- Les services externes (Open-Meteo, Frankfurter, Photon) peuvent être bloqués dans des sandbox cloud : tester avec un mock ou sur la démo/prod.
- Postgres local dans un sandbox cloud peut s'arrêter entre deux tours (`service postgresql start`).
- `package.json` épingle `typescript ~5.9` : ne pas monter de version sans vérifier `npx nuxi typecheck`.
