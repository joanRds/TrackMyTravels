<p align="center"><img src="docs/banner.svg" alt="TrackMyTravels" width="100%"></p>

# TrackMyTravels

Application web auto-hébergée pour suivre ses voyages (carnet de bord des voyages passés et planification des prochains), avec une carte du monde des pays visités.

Stack : [Nuxt 4](https://nuxt.com) (Vue), PostgreSQL 16 avec [Drizzle ORM](https://orm.drizzle.team), le tout lancé avec Docker Compose. Fonctionne sur un PC (amd64) comme sur un Raspberry Pi (arm64, Pi 4 ou 5 recommandé).

## Lancer avec Docker Compose

Prérequis : Docker et le plugin Compose.

```bash
git clone https://github.com/joanRds/TrackMyTravels.git
cd TrackMyTravels
cp .env.example .env
sed -i "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 24)|" .env
sed -i "s|^APP_SECRET=.*|APP_SECRET=$(openssl rand -base64 32)|" .env
docker compose up -d --build
```

L'app est ensuite sur http://localhost:3000 (ou `http://<ip-du-pi>:3000` depuis le réseau local). Tu peux changer le port avec `APP_PORT` dans `.env`.

Au démarrage, l'app applique toute seule les migrations de la base.

Le mot de passe PostgreSQL (`POSTGRES_PASSWORD`) est obligatoire : `docker compose` refuse de démarrer sans lui. Si tu exposes l'app derrière un proxy ou un tunnel Cloudflare, mets `TRUST_PROXY=true` dans `.env` : la limite d'essais de connexion utilisera alors l'IP réelle (`CF-Connecting-IP`). Laisse `false` si l'app est exposée directement.

### Comptes

Au premier lancement, l'app affiche une page pour créer ton compte administrateur : fais-le juste après l'installation, avant de rendre l'app accessible depuis Internet. Les voyages déjà saisis sont rattachés à ce compte.

Ensuite, depuis **Administration** (menu en haut à droite) :

- **Inviter quelqu'un** crée un lien d'inscription à usage unique, valable 7 jours, à envoyer toi-même ;
- **Lien de mot de passe** crée un lien de réinitialisation valable 24 heures pour un compte qui a oublié son mot de passe (l'app n'envoie pas d'e-mails).

Chaque compte ne voit que ses propres voyages, son atlas et ses stats.

`APP_SECRET` scelle les cookies de session : si tu le changes, tout le monde est déconnecté. Tant que l'app est ouverte en `http://` sur le réseau local, laisse `COOKIE_SECURE=false` ; passe-le à `true` dès qu'elle est servie en `https://`.

Commandes utiles :

```bash
docker compose logs -f app          # voir les logs
docker compose pull && docker compose up -d --build   # mettre à jour après un git pull
docker compose down                 # arrêter (les données sont conservées)
```

### Où sont les données

- `db-data` : volume de la base PostgreSQL
- `uploads` : volume des photos

Sauvegarde de la base :

```bash
docker compose exec db pg_dump -U travels travels > sauvegarde.sql
```

## Suggestions de lieux

Quand tu tapes le nom d'une étape, l'app propose des lieux et place l'étape sur la carte.

- Les villes de plus de 15 000 habitants (environ 26 000) sont embarquées dans l'app, avec leur nom en français quand il existe : elles marchent sans connexion.
- Pour les villages, monuments ou refuges, l'app interroge [Photon](https://photon.komoot.io), un moteur de recherche basé sur OpenStreetMap. Mets `NUXT_PHOTON_URL=` (vide) pour couper cette recherche en ligne, ou l'adresse de ton propre serveur Photon.

Le fichier `server/data/places.json` est généré par `scripts/build-places.mjs` à partir de `cities15000.txt` ([GeoNames](https://www.geonames.org), CC BY 4.0) et des noms français de [Natural Earth](https://www.naturalearthdata.com) (domaine public). Données de lieux en ligne © les contributeurs d'OpenStreetMap.

## Carnet enrichi

- **Journal et humeur** : chaque étape a un journal en texte simple et une humeur de 1 à 5 (cinq visages).
- **Météo** : pour une étape placée sur la carte et datée, l'app garde la météo réelle du séjour ([Open-Meteo](https://open-meteo.com), relevés historiques). Pour un voyage à venir ou très récent, elle affiche la moyenne des mêmes dates sur les trois dernières années, marquée « normale de saison ».
- **Budget** : un budget prévu en euros par voyage, et des dépenses classées en six catégories. Chaque dépense peut être dans sa monnaie : le taux du jour ([Frankfurter](https://frankfurter.dev), Banque centrale européenne) est proposé et modifiable, et le montant converti en euros est enregistré avec la dépense.

Les deux services en ligne sont facultatifs. Pour les couper, mets `NUXT_WEATHER_URL=` et `NUXT_RATES_URL=` (vides) : les taux se saisissent alors à la main et la météo n'est pas affichée.

## Démo sur Render

Le fichier `render.yaml` décrit une démo gratuite (service Docker + Postgres gratuit, région Francfort), avec des données d'exemple créées au premier démarrage grâce à `DEMO_DATA=true`.

Limites de l'offre gratuite : le service s'endort après 15 minutes sans visite (le réveil prend environ une minute), la base gratuite expire au bout de 30 jours, et les photos envoyées sont perdues à chaque redémarrage car le disque n'est pas conservé. Rien de tout ça ne concerne l'installation avec Docker Compose.

## Développement local

```bash
npm install
docker compose up -d db                       # ou un Postgres local
NUXT_DATABASE_URL=postgres://travels:travels@localhost:5432/travels npm run dev
```

Après une modification de `server/database/schema.ts`, génère la migration avec `npm run db:generate` et committe le fichier SQL créé.

## Prévu pour plusieurs comptes

Toutes les données sont rattachées à une table `users`. Pour l'instant l'app crée un seul utilisateur au premier démarrage ; des comptes pourront être ajoutés plus tard sans tout refaire.
