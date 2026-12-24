// Génère les glyphes (polices vectorielles PBF) de la carte dans public/fonts/Atkinson/, pour afficher du texte hors ligne.
// Dépendance temporaire, non installée dans le projet : npm i --no-save fontnik, et deux TTF Atkinson Hyperlegible
// (latin + latin-ext, convertis depuis @fontsource/atkinson-hyperlegible, ex. avec fonttools). Usage : node scripts/build-glyphs.mjs latin.ttf latin-ext.ttf
import fontnik from 'fontnik'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const fonts = process.argv.slice(2).map((f) => readFileSync(f))
const out = new URL('../public/fonts/Atkinson/', import.meta.url)
mkdirSync(out, { recursive: true })
const range = (font, start, end) => new Promise((res) => fontnik.range({ font, start, end }, (e, d) => res(e ? null : d)))
for (let start = 0; start <= 0x2200; start += 256) {
  const end = start + 255
  const pick = (await Promise.all(fonts.map((f) => range(f, start, end)))).find((d) => d && d.length > 20)
  if (pick) writeFileSync(new URL(`${start}-${end}.pbf`, out), pick)
}
