# TrackMyTravels

Application web auto-hébergée pour suivre ses voyages (carnet de bord des voyages passés et planification des prochains), avec une carte du monde des pays visités.

Stack : [Nuxt 4](https://nuxt.com) (Vue), PostgreSQL 16 avec [Drizzle ORM](https://orm.drizzle.team), le tout lancé avec Docker Compose. Fonctionne sur un PC (amd64) comme sur un Raspberry Pi (arm64, Pi 4 ou 5 recommandé).

## Lancer avec Docker Compose

Prérequis : Docker et le plugin Compose.

```bash
git clone https://github.com/joanRds/FollowMyTravels.git
cd FollowMyTravels   # le dépôt garde son nom, l’app s’appelle TrackMyTravels
cp .env.example .env      # puis change POSTGRES_PASSWORD
docker compose up -d --build
```

L'app est ensuite sur http://localhost:3000 (ou `http://<ip-du-pi>:3000` depuis le réseau local). Tu peux changer le port avec `APP_PORT` dans `.env`.

Au démarrage, l'app applique toute seule les migrations de la base.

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

## Développement local

```bash
npm install
docker compose up -d db                       # ou un Postgres local
NUXT_DATABASE_URL=postgres://travels:travels@localhost:5432/travels npm run dev
```

Après une modification de `server/database/schema.ts`, génère la migration avec `npm run db:generate` et committe le fichier SQL créé.

## Prévu pour plusieurs comptes

Toutes les données sont rattachées à une table `users`. Pour l'instant l'app crée un seul utilisateur au premier démarrage ; des comptes pourront être ajoutés plus tard sans tout refaire.
