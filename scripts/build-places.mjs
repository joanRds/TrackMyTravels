// Génère server/data/places.json (villes de plus de 15 000 habitants) à partir de :
//   - GeoNames cities15000.txt  https://download.geonames.org/export/dump/cities15000.zip (CC BY 4.0)
//   - Natural Earth ne_10m_populated_places.geojson pour les noms français (domaine public)
// Usage : node scripts/build-places.mjs <cities15000.txt> <ne_10m_populated_places.geojson>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const [citiesPath, nePath] = process.argv.slice(2)
if (!citiesPath || !nePath) {
  console.error('Usage : node scripts/build-places.mjs <cities15000.txt> <ne_10m_populated_places.geojson>')
  process.exit(1)
}

const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim()
const latin = /^[\p{Script=Latin}\p{M}\s'’\-.()]+$/u

// Noms français de Natural Earth, rattachés par identifiant GeoNames.
const frById = new Map()
for (const f of JSON.parse(readFileSync(nePath, 'utf8')).features) {
  const p = f.properties
  if (p.GEONAMESID > 0 && p.NAME_FR) frById.set(String(p.GEONAMESID), p.NAME_FR)
}

const rows = []
for (const line of readFileSync(citiesPath, 'utf8').split('\n')) {
  const c = line.split('\t')
  if (c.length < 15) continue
  const [id, name, ascii, alts, lat, lng, , , cc, , , , , , pop] = c
  const display = frById.get(id) ?? name
  const keys = new Set([fold(display), fold(name), fold(ascii)])
  for (const a of alts.split(',')) {
    // On garde les variantes en alphabet latin (Pékin, Wien, Lisboa…), pas les codes d'aéroport.
    if (a.length < 3 || /^[A-Z0-9]{2,4}$/.test(a) || !latin.test(a)) continue
    keys.add(fold(a))
  }
  keys.delete('')
  // [nom affiché, code pays, lat, lng, population, clés de recherche séparées par |]
  rows.push([display, cc, +(+lat).toFixed(4), +(+lng).toFixed(4), +pop, [...keys].join('|')])
}
rows.sort((a, b) => b[4] - a[4])

mkdirSync(new URL('../server/data/', import.meta.url), { recursive: true })
writeFileSync(new URL('../server/data/places.json', import.meta.url), JSON.stringify(rows))
console.log(`${rows.length} villes, ${frById.size} noms français`)
