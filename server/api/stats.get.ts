import { asc, count, eq } from 'drizzle-orm'

const EARTH_CIRCUMFERENCE_KM = 40075

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

function daysBetween(start: string, end: string) {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1
}

// Statistiques du voyageur. Seuls les voyages terminés comptent (sauf « prochain voyage »).
// Les pays cochés à la main comptent dans les pays visités, mais pas dans les distances ni les jours.
export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)

  const trips = await db.select().from(schema.trips).where(eq(schema.trips.userId, userId))
  const steps = await db
    .select()
    .from(schema.steps)
    .where(eq(schema.steps.userId, userId))
    .orderBy(asc(schema.steps.position), asc(schema.steps.createdAt))
  const manual = await db
    .select({ code: schema.visitedCountries.countryCode })
    .from(schema.visitedCountries)
    .where(eq(schema.visitedCountries.userId, userId))
  const bases = await db.select().from(schema.bases).where(eq(schema.bases.userId, userId))
  const [photoRow] = await db.select({ n: count() }).from(schema.photos).where(eq(schema.photos.userId, userId))

  const done = trips.filter((t) => t.status === 'done')
  const stepsOf = (tripId: string) => steps.filter((s) => s.tripId === tripId)

  // Pays : nombre de voyages terminés où chacun apparaît
  const tripsPerCountry = new Map<string, number>()
  for (const t of done) {
    for (const code of new Set(stepsOf(t.id).map((s) => s.countryCode).filter(Boolean) as string[])) {
      tripsPerCountry.set(code, (tripsPerCountry.get(code) ?? 0) + 1)
    }
  }
  // Classements : un pays ne compte pour un voyage que s'il y a une étape hors des bases
  // (les aéroports de départ ne font pas du pays de départ un « pays le plus visité »).
  const rankedPerCountry = new Map<string, number>()
  for (const t of done) {
    for (const code of new Set(stepsOf(t.id).filter((s) => !isBaseStep(s, bases)).map((s) => s.countryCode).filter(Boolean) as string[])) {
      rankedPerCountry.set(code, (rankedPerCountry.get(code) ?? 0) + 1)
    }
  }
  const visitedCountries = [...new Set([...manual.map((m) => m.code), ...tripsPerCountry.keys()])]

  // Distances par trajet, et par moyen de transport
  const distanceByTransport: Record<string, { km: number; legs: number }> = {}
  const byAirline = new Map<string, { flights: number; km: number }>()
  let totalKm = 0
  const perTrip = done.map((t) => {
    const located = stepsOf(t.id).filter((s) => s.lat != null && s.lng != null)
    let km = 0
    for (let i = 1; i < located.length; i++) {
      const d = distanceKm(
        { lat: located[i - 1]!.lat!, lng: located[i - 1]!.lng! },
        { lat: located[i]!.lat!, lng: located[i]!.lng! },
      )
      const mode = located[i]!.transport ?? 'unknown'
      distanceByTransport[mode] ??= { km: 0, legs: 0 }
      distanceByTransport[mode].km += d
      distanceByTransport[mode].legs += 1
      const code = located[i]!.airline
      if (mode === 'plane' && code) {
        const a = byAirline.get(code) ?? { flights: 0, km: 0 }
        a.flights += 1
        a.km += d
        byAirline.set(code, a)
      }
      km += d
    }
    totalKm += km
    const countries = new Set(stepsOf(t.id).filter((s) => !isBaseStep(s, bases)).map((s) => s.countryCode).filter(Boolean))
    const days = t.startDate && t.endDate ? daysBetween(t.startDate, t.endDate) : null
    return { id: t.id, title: t.title, startDate: t.startDate, countries: countries.size, days, km: Math.round(km) }
  })

  const byCountries = [...perTrip].sort((a, b) => b.countries - a.countries)[0]
  const longest = [...perTrip].filter((t) => t.days).sort((a, b) => b.days! - a.days!)[0]
  const totalDays = perTrip.reduce((n, t) => n + (t.days ?? 0), 0)

  // Voyages terminés par année de départ
  const perYear = new Map<string, number>()
  for (const t of done) {
    const y = (t.startDate ?? t.endDate)?.slice(0, 4)
    if (y) perYear.set(y, (perYear.get(y) ?? 0) + 1)
  }

  // Villes et lieux : noms d'étapes distincts des voyages terminés
  const doneIds = new Set(done.map((t) => t.id))
  const doneSteps = steps.filter((s) => doneIds.has(s.tripId))
  const places = new Set(doneSteps.map((s) => s.name.trim().toLocaleLowerCase('fr')))

  // Points extrêmes atteints
  const located = doneSteps.filter((s) => s.lat != null)
  const pick = (cmp: (a: (typeof located)[0], b: (typeof located)[0]) => number) =>
    located.length ? (({ name, lat, lng, countryCode }) => ({ name, lat, lng, countryCode }))([...located].sort(cmp)[0]!) : null

  const mostVisited = [...rankedPerCountry.entries()].sort((a, b) => b[1] - a[1])[0]

  const today = new Date().toISOString().slice(0, 10)
  const next = trips
    .filter((t) => t.status === 'planned' && t.startDate && t.startDate >= today)
    .sort((a, b) => a.startDate!.localeCompare(b.startDate!))[0]

  return {
    countries: visitedCountries,
    tripsPerCountry: Object.fromEntries(tripsPerCountry),
    mostVisitedCountry: mostVisited && mostVisited[1] > 1 ? { code: mostVisited[0], trips: mostVisited[1] } : null,
    trips: { done: done.length, planned: trips.length - done.length },
    tripsPerYear: [...perYear.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([year, n]) => ({ year, trips: n })),
    tripWithMostCountries: byCountries && byCountries.countries > 0 ? byCountries : null,
    longestTrip: longest ?? null,
    totalDays,
    totalKm: Math.round(totalKm),
    earthLaps: Math.round((totalKm / EARTH_CIRCUMFERENCE_KM) * 100) / 100,
    distanceByTransport: Object.entries(distanceByTransport)
      .map(([mode, v]) => ({ mode, km: Math.round(v.km), legs: v.legs }))
      .sort((a, b) => b.km - a.km),
    airlines: [...byAirline.entries()]
      .map(([code, v]) => ({ code, name: airlineName(code) ?? code, flights: v.flights, km: Math.round(v.km) }))
      .sort((a, b) => b.flights - a.flights || b.km - a.km),
    places: places.size,
    photos: photoRow?.n ?? 0,
    extremes: {
      north: pick((a, b) => b.lat! - a.lat!),
      south: pick((a, b) => a.lat! - b.lat!),
    },
    nextTrip: next
      ? { id: next.id, title: next.title, startDate: next.startDate, daysUntil: daysBetween(today, next.startDate!) - 1 }
      : null,
  }
})
