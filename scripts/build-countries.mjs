// Génère public/countries-info.json (français) et public/countries-info.en.json (anglais) : les fiches de l'onglet Explorer (noms, capitale, langues, monnaies, population…).
//   node scripts/build-countries.mjs
// Sources : mledoze/countries (données ouvertes dont REST Countries est issu, ODbL) pour les fiches,
// Natural Earth (domaine public) pour la population (estimation). Les contours viennent de public/countries.geojson.
// Les anecdotes écrites à la main sont dans scripts/country-facts.json ; les autres sont calculées ici.
import { readFileSync, writeFileSync } from 'node:fs'

const get = async (url) => (await fetch(url)).json()
const [src, ne] = await Promise.all([
  get('https://raw.githubusercontent.com/mledoze/countries/master/countries.json'),
  get('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson'),
])
const shapes = JSON.parse(readFileSync('public/countries.geojson', 'utf8'))
const inApp = new Set(shapes.features.map((f) => f.properties.code))
const handFactsAll = { fr: JSON.parse(readFileSync('scripts/country-facts.json', 'utf8')), en: JSON.parse(readFileSync('scripts/country-facts.en.json', 'utf8')) }

const pop = new Map()
for (const f of ne.features) {
  const p = f.properties
  const code = p.ISO_A2 !== '-99' ? p.ISO_A2 : p.ISO_A2_EH
  if (code && code !== '-99' && p.POP_EST > 0) pop.set(code, Math.max(pop.get(code) ?? 0, p.POP_EST))
}

// Capitales dont le nom français diffère du nom d'origine.
const capitalFr = {
  AT: 'Vienne', AZ: 'Bakou', BE: 'Bruxelles', BG: 'Sofia', BY: 'Minsk', CH: 'Berne', CN: 'Pékin', CU: 'La Havane', CY: 'Nicosie',
  CZ: 'Prague', DK: 'Copenhague', DZ: 'Alger', EG: 'Le Caire', ES: 'Madrid', ET: 'Addis-Abeba', GB: 'Londres', GE: 'Tbilissi',
  GR: 'Athènes', GT: 'Guatemala', HU: 'Budapest', IE: 'Dublin', IL: 'Jérusalem', IT: 'Rome', JO: 'Amman', KW: 'Koweït',
  LB: 'Beyrouth', LY: 'Tripoli', MA: 'Rabat', MD: 'Chișinău', MG: 'Antananarivo', MN: 'Oulan-Bator', MX: 'Mexico', NL: 'Amsterdam',
  PA: 'Panama', PL: 'Varsovie', PT: 'Lisbonne', RO: 'Bucarest', RU: 'Moscou', SA: 'Riyad', SD: 'Khartoum', SE: 'Stockholm',
  SY: 'Damas', TN: 'Tunis', TR: 'Ankara', UA: 'Kiev', US: 'Washington', VA: 'Cité du Vatican', YE: 'Sanaa', ZA: 'Pretoria, Le Cap et Bloemfontein',
  AF: 'Kaboul', AD: 'Andorre-la-Vieille', AE: 'Abou Dabi', AM: 'Erevan', BD: 'Dacca', BS: 'Nassau', BT: 'Thimphou', BW: 'Gaborone',
  CD: 'Kinshasa', CG: 'Brazzaville', CI: 'Yamoussoukro', CM: 'Yaoundé', CO: 'Bogota', CR: 'San José', DM: 'Roseau', EC: 'Quito',
  ER: 'Asmara', FI: 'Helsinki', FJ: 'Suva', FO: 'Tórshavn', GA: 'Libreville', GH: 'Accra', GM: 'Banjul', GQ: 'Malabo',
  GW: 'Bissau', HT: 'Port-au-Prince', IN: 'New Delhi', IQ: 'Bagdad', IR: 'Téhéran', IS: 'Reykjavik', JP: 'Tokyo', KE: 'Nairobi',
  KG: 'Bichkek', KH: 'Phnom Penh', KR: 'Séoul', KZ: 'Astana', LA: 'Vientiane', LK: 'Colombo', LR: 'Monrovia', LS: 'Maseru',
  LT: 'Vilnius', LV: 'Riga', LU: 'Luxembourg', MK: 'Skopje', ML: 'Bamako', MM: 'Naypyidaw', MT: 'La Valette', MV: 'Malé',
  MY: 'Kuala Lumpur', MZ: 'Maputo', NA: 'Windhoek', NG: 'Abuja', NP: 'Katmandou', NZ: 'Wellington', OM: 'Mascate', PE: 'Lima',
  PH: 'Manille', PK: 'Islamabad', PY: 'Asunción', QA: 'Doha', RS: 'Belgrade', RW: 'Kigali', SI: 'Ljubljana', SK: 'Bratislava',
  SN: 'Dakar', SO: 'Mogadiscio', SS: 'Djouba', ST: 'São Tomé', SZ: 'Mbabane et Lobamba', TD: 'N’Djamena', TH: 'Bangkok',
  TJ: 'Douchanbé', TL: 'Dili', TM: 'Achgabat', TW: 'Taipei', TZ: 'Dodoma', UG: 'Kampala', UZ: 'Tachkent', VE: 'Caracas',
  VN: 'Hanoï', ZM: 'Lusaka', ZW: 'Harare', KP: 'Pyongyang', BH: 'Manama', BN: 'Bandar Seri Begawan', SG: 'Singapour',
  XK: 'Pristina', ME: 'Podgorica', HR: 'Zagreb', BA: 'Sarajevo', AL: 'Tirana', EE: 'Tallinn', DE: 'Berlin', FR: 'Paris',
  NO: 'Oslo', LI: 'Vaduz', MC: 'Monaco', SM: 'Saint-Marin', BZ: 'Belmopan', DO: 'Saint-Domingue', JM: 'Kingston', TT: 'Port-d’Espagne',
  KN: 'Basseterre', LC: 'Castries', VC: 'Kingstown', GD: 'Saint-Georges', AG: 'Saint John’s', BB: 'Bridgetown', HN: 'Tégucigalpa',
  NI: 'Managua', SV: 'San Salvador', GY: 'Georgetown', SR: 'Paramaribo', UY: 'Montevideo', CL: 'Santiago', AR: 'Buenos Aires',
  BO: 'Sucre', BR: 'Brasilia', CA: 'Ottawa', AU: 'Canberra', PG: 'Port Moresby', SB: 'Honiara', VU: 'Port-Vila', WS: 'Apia',
  TO: 'Nuku’alofa', KI: 'Tarawa-Sud', MH: 'Majuro', FM: 'Palikir', PW: 'Ngerulmud', NR: 'Yaren', TV: 'Funafuti', ID: 'Jakarta',
  SC: 'Victoria', MU: 'Port-Louis', KM: 'Moroni', CV: 'Praia', DJ: 'Djibouti', BF: 'Ouagadougou', BI: 'Gitega', BJ: 'Porto-Novo',
  CF: 'Bangui', GN: 'Conakry', MR: 'Nouakchott', MW: 'Lilongwe', NE: 'Niamey', SL: 'Freetown', TG: 'Lomé', AO: 'Luanda',
  PS: 'Ramallah', GL: 'Nuuk', NC: 'Nouméa', PF: 'Papeete', GU: 'Hagåtña', PR: 'San Juan', HK: 'Hong Kong', MO: 'Macao',
  WF: 'Mata-Utu', AW: 'Oranjestad', CW: 'Willemstad', SX: 'Philipsburg', BM: 'Hamilton', KY: 'George Town', FK: 'Stanley', EH: 'Laâyoune',
}

const regionFr = { Africa: 'Afrique', Americas: 'Amériques', Asia: 'Asie', Europe: 'Europe', Oceania: 'Océanie', Antarctic: 'Antarctique' }
const subFr = {
  Caribbean: 'Caraïbes', 'Central America': 'Amérique centrale', 'South America': 'Amérique du Sud', 'North America': 'Amérique du Nord',
  'Northern Europe': 'Europe du Nord', 'Western Europe': 'Europe de l’Ouest', 'Eastern Europe': 'Europe de l’Est',
  'Southern Europe': 'Europe du Sud', 'Central Europe': 'Europe centrale', 'Southeast Europe': 'Europe du Sud-Est',
  'Northern Africa': 'Afrique du Nord', 'Western Africa': 'Afrique de l’Ouest', 'Middle Africa': 'Afrique centrale',
  'Eastern Africa': 'Afrique de l’Est', 'Southern Africa': 'Afrique australe', 'Central Asia': 'Asie centrale',
  'Western Asia': 'Asie de l’Ouest', 'Eastern Asia': 'Asie de l’Est', 'South-Eastern Asia': 'Asie du Sud-Est', 'Southern Asia': 'Asie du Sud',
  'Australia and New Zealand': 'Australie et Nouvelle-Zélande', Melanesia: 'Mélanésie', Micronesia: 'Micronésie', Polynesia: 'Polynésie',
  Antarctic: 'Antarctique',
}

const popFix = { AU: 25400000, TW: 23600000 }
const rows = src.filter((c) => inApp.has(c.cca2))
const cca3to2 = new Map(src.map((c) => [c.cca3, c.cca2]))
const capitalEn = { ZA: 'Pretoria, Cape Town and Bloemfontein', SZ: 'Mbabane and Lobamba', VA: 'Vatican City', KI: 'South Tarawa', MO: 'Macau' }
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

function build(loc) {
  const fr = loc === 'fr'
  const langNames = new Intl.DisplayNames([loc], { type: 'language' })
  const curNames = new Intl.DisplayNames([loc], { type: 'currency' })
  const lang = (iso3, fallback) => {
    try { const n = langNames.of(iso3); if (n && n !== iso3) return cap(n) } catch {}
    return fallback
  }
  const handFacts = handFactsAll[loc]
  const out = {}
  for (const c of rows) {
    const code = c.cca2
    const tr = fr ? c.translations.fra : c.name
    out[code] = {
      name: tr.common,
      official: tr.official,
      capital: fr ? (capitalFr[code] ?? (c.capital?.[0] ? c.capital[0] : null)) : (capitalEn[code] ?? c.capital?.[0] ?? null),
      languages: Object.entries(c.languages ?? {}).map(([k, v]) => lang(k, v)),
      currencies: Object.entries(c.currencies ?? {}).map(([k, v]) => ({ code: k, name: (() => { try { return cap(curNames.of(k)) } catch { return v.name } })(), symbol: v.symbol ?? null })),
      population: pop.get(code) ?? popFix[code] ?? null,
      area: c.area || null,
      region: fr ? (regionFr[c.region] ?? c.region) : c.region,
      subregion: fr ? (subFr[c.subregion] ?? c.subregion ?? null) : (c.subregion ?? null),
      landlocked: !!c.landlocked,
      borders: (c.borders ?? []).map((b) => cca3to2.get(b)).filter((b) => inApp.has(b)),
      demonym: (fr ? c.demonyms?.fra?.m : c.demonyms?.eng?.m) || null,
      phone: c.idd?.root ? c.idd.root + (c.idd.suffixes?.length === 1 ? c.idd.suffixes[0] : '') : null,
      tld: c.tld?.[0] ?? null,
      independent: !!c.independent,
      facts: [],
    }
  }

  // Anecdotes : celles écrites à la main d'abord, puis quelques-unes calculées à partir des données.
  const rank = (key, filter = () => true) => {
    const list = Object.entries(out).filter(([, v]) => v[key] && v.independent && filter(v)).sort(([, a], [, b]) => b[key] - a[key])
    return new Map(list.map(([k], i) => [k, i + 1]))
  }
  const areaRank = rank('area')
  const popRank = rank('population')
  const nf = new Intl.NumberFormat(fr ? 'fr-FR' : 'en-GB')
  const ord = (n) => (fr ? `${n}ᵉ` : `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th')}`)
  for (const [code, v] of Object.entries(out)) {
    const facts = [...(handFacts[code] ?? [])]
    if (v.independent) {
      const a = areaRank.get(code), p = popRank.get(code)
      if (a && a <= 10) {
        facts.push(fr ? `C’est le ${a === 1 ? 'plus grand pays' : `${ord(a)} plus grand pays`} du monde par sa superficie (${nf.format(v.area)} km²).`
          : `It is the ${a === 1 ? 'largest country' : `${ord(a)} largest country`} in the world by area (${nf.format(v.area)} km²).`)
      } else if (a && a > areaRank.size - 10) {
        facts.push(fr ? `Avec ${nf.format(v.area)} km², c’est l’un des 10 plus petits pays du monde.` : `At ${nf.format(v.area)} km², it is one of the 10 smallest countries in the world.`)
      }
      if (p && p <= 10) {
        facts.push(fr ? `C’est le ${p === 1 ? 'pays le plus peuplé' : `${ord(p)} pays le plus peuplé`} du monde.` : `It is the ${p === 1 ? 'most populous country' : `${ord(p)} most populous country`} in the world.`)
      }
    }
    if (v.landlocked && v.independent) facts.push(fr ? 'Ce pays n’a aucun accès direct à la mer.' : 'This country has no direct access to the sea.')
    if (v.borders.length >= 8) facts.push(fr ? `Il partage une frontière terrestre avec ${v.borders.length} pays.` : `It shares a land border with ${v.borders.length} countries.`)
    if (v.languages.length >= 4) facts.push(fr ? `On y parle ${v.languages.length} langues officielles.` : `It has ${v.languages.length} official languages.`)
    v.facts = facts
  }
  return out
}

for (const loc of ['fr', 'en']) {
  const out = build(loc)
  writeFileSync(loc === 'fr' ? 'public/countries-info.json' : 'public/countries-info.en.json', JSON.stringify(out))
  const miss = Object.entries(out).filter(([, v]) => !v.population || !v.capital).map(([k, v]) => `${k}(${v.population ? '' : 'pop '}${v.capital ? '' : 'cap'})`)
  console.log(loc, Object.keys(out).length, 'pays ; manques :', miss.join(' '))
}
