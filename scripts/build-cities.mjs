// Génère public/cities.json (nom, lat, lng, population) depuis server/data/places.json, pour les noms de villes de la carte de l'atlas.
// Usage : node scripts/build-cities.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const rows = JSON.parse(readFileSync(new URL('../server/data/places.json', import.meta.url), 'utf8'))
const cities = rows.map(([name, , lat, lng, pop]) => [name, +lat.toFixed(3), +lng.toFixed(3), pop])
writeFileSync(new URL('../public/cities.json', import.meta.url), JSON.stringify(cities))
console.log(`${cities.length} villes`)
