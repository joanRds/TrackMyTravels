// Génère public/cities.json (nom, lat, lng, population) depuis server/data/places.json, pour les noms de villes de la carte de l'atlas.
// Usage : node scripts/build-cities.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const rows = JSON.parse(readFileSync(new URL('../server/data/places.json', import.meta.url), 'utf8'))
// Caractères présents dans les polices de la carte (scripts/glyph-coverage.json) : les autres sont ramenés à leur lettre de base (ō → o).
const covered = new Set(JSON.parse(readFileSync(new URL('./glyph-coverage.json', import.meta.url), 'utf8')))
const extra = { ø: 'o', Ø: 'O', đ: 'd', Đ: 'D', ð: 'd', ħ: 'h' }
const fit = (name) =>
  [...name]
    .map((ch) => (covered.has(ch.codePointAt(0)) ? ch : (extra[ch] ?? ch.normalize('NFD').replace(/\p{M}/gu, ''))))
    .join('')
    .replace(/[^\p{L}\p{N}\p{P}\p{Zs}]/gu, (ch) => (covered.has(ch.codePointAt(0)) ? ch : ''))
const cities = rows.map(([name, , lat, lng, pop]) => [fit(name), +lat.toFixed(3), +lng.toFixed(3), pop])
writeFileSync(new URL('../public/cities.json', import.meta.url), JSON.stringify(cities))
console.log(`${cities.length} villes`)
