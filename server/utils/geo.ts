import rawPlaces from '../data/places.json'

export interface PlaceSuggestion {
  name: string
  /** Région, ville ou précision affichée sous le nom (lieux en ligne surtout). */
  detail: string | null
  countryCode: string | null
  lat: number
  lng: number
  source: 'local' | 'online'
}

type Row = [name: string, cc: string, lat: number, lng: number, pop: number, keys: string]
const rows = rawPlaces as unknown as Row[]
const keyLists = rows.map((r) => r[5].split('|'))

export function foldText(s: string) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Recherche dans les villes embarquées : début du nom, puis début d'un mot. Les plus peuplées d'abord. */
export function searchLocalPlaces(query: string, limit: number): PlaceSuggestion[] {
  const q = foldText(query)
  if (q.length < 2) return []
  const scored: { i: number; score: number }[] = []
  for (let i = 0; i < rows.length; i++) {
    const keys = keyLists[i]!
    let score = 0
    for (let k = 0; k < keys.length; k++) {
      const key = keys[k]!
      // La clé 0 est le nom affiché : à égalité, la ville la plus peuplée passe devant. Les autres variantes (Pekin, Wien, Lisboa…) ne comptent
      // que si le texte tapé en couvre l'essentiel, pour éviter les rapprochements obscurs.
      const main = k === 0
      if (key === q) score = Math.max(score, main ? 4 : 3)
      else if (key.startsWith(q) && (main || q.length / key.length >= 0.7)) score = Math.max(score, main ? 4 : 2)
      else if (main && q.length >= 3 && key.includes(' ' + q)) score = Math.max(score, 1)
      if (score === 4) break
    }
    if (score) scored.push({ i, score })
  }
  // rows est déjà trié par population décroissante, et sort est stable.
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, limit).map(({ i }) => {
    const [name, cc, lat, lng] = rows[i]!
    return { name, detail: null, countryCode: cc || null, lat, lng, source: 'local' }
  })
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] }
  properties: {
    name?: string
    countrycode?: string
    city?: string
    county?: string
    state?: string
    osm_value?: string
  }
}

/** Villages, monuments, refuges… via Photon (OpenStreetMap). Vide si le service ne répond pas. */
export async function searchOnlinePlaces(query: string, limit: number, photonUrl: string): Promise<PlaceSuggestion[]> {
  if (!photonUrl) return []
  try {
    const res = await $fetch<{ features: PhotonFeature[] }>(photonUrl, {
      query: { q: query, lang: 'fr', limit },
      headers: { 'User-Agent': 'TrackMyTravels (auto-hébergé)' },
      timeout: 3500,
    })
    return res.features
      .filter((f) => f.properties.name)
      .map((f) => {
        const p = f.properties
        const detail = [p.city, p.state ?? p.county].filter((x) => x && x !== p.name).join(', ')
        return {
          name: p.name!,
          detail: detail || null,
          countryCode: p.countrycode?.toUpperCase() ?? null,
          lat: +f.geometry.coordinates[1].toFixed(6),
          lng: +f.geometry.coordinates[0].toFixed(6),
          source: 'online' as const,
        }
      })
  } catch {
    return []
  }
}

function distanceKm(a: PlaceSuggestion, b: PlaceSuggestion) {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180 * Math.cos((a.lat * Math.PI) / 180)
  return Math.sqrt(dLat * dLat + dLng * dLng) * 6371
}

/** Ajoute les résultats en ligne qui ne doublonnent pas une ville déjà proposée. */
export function mergePlaces(local: PlaceSuggestion[], online: PlaceSuggestion[], limit: number) {
  const out = [...local]
  for (const o of online) {
    if (out.length >= limit) break
    const dup = out.some((l) => foldText(l.name) === foldText(o.name) && distanceKm(l, o) < 25)
    if (!dup) out.push(o)
  }
  return out
}
