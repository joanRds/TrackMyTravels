import { asc, eq } from 'drizzle-orm'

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

// Bilan d'une année : voyages terminés dont la date de départ tombe dans l'année (comme le graphique « par année »).
// Les bases (aéroport de départ, domicile) gardent leurs kilomètres mais ne comptent pas pour le « pays le plus visité ».
export default defineEventHandler(async (event) => {
  const year = Number(getQuery(event).year)
  if (!Number.isInteger(year) || year < 1900 || year > 2200) {
    throw createError({ statusCode: 400, statusMessage: 'Année invalide.' })
  }
  const db = useDb()
  const userId = await getCurrentUserId(event)

  const trips = await db.select().from(schema.trips).where(eq(schema.trips.userId, userId))
  const steps = await db
    .select()
    .from(schema.steps)
    .where(eq(schema.steps.userId, userId))
    .orderBy(asc(schema.steps.position), asc(schema.steps.createdAt))
  const bases = await db.select().from(schema.bases).where(eq(schema.bases.userId, userId))

  const inYear = trips.filter((t) => t.status === 'done' && (t.startDate ?? t.endDate)?.startsWith(String(year)))

  let totalKm = 0
  let days = 0
  const byTransport = new Map<string, number>()
  const countries = new Set<string>()
  const ranked = new Map<string, number>()
  const routes: { lat: number; lng: number; transport: string | null }[][] = []

  for (const t of inYear) {
    const tripSteps = steps.filter((s) => s.tripId === t.id)
    for (const s of tripSteps) if (s.countryCode) countries.add(s.countryCode)
    // « Pays le plus visité » : nombre de voyages de l'année avec une étape hors bases dans ce pays.
    for (const code of new Set(tripSteps.filter((s) => !isBaseStep(s, bases)).map((s) => s.countryCode).filter(Boolean) as string[])) {
      ranked.set(code, (ranked.get(code) ?? 0) + 1)
    }
    if (t.startDate && t.endDate) days += Math.max(0, daysBetween(t.startDate, t.endDate))
    const located = tripSteps.filter((s) => s.lat != null && s.lng != null)
    for (let i = 1; i < located.length; i++) {
      const d = distanceKm(
        { lat: located[i - 1]!.lat!, lng: located[i - 1]!.lng! },
        { lat: located[i]!.lat!, lng: located[i]!.lng! },
      )
      totalKm += d
      const mode = located[i]!.transport
      if (mode) byTransport.set(mode, (byTransport.get(mode) ?? 0) + d)
    }
    if (located.length) routes.push(located.map((s) => ({ lat: s.lat!, lng: s.lng!, transport: s.transport })))
  }

  const topTransport = [...byTransport.entries()].sort((a, b) => b[1] - a[1])[0]
  const mostVisited = [...ranked.entries()].sort((a, b) => b[1] - a[1])[0]

  return {
    year,
    trips: inYear.length,
    km: Math.round(totalKm),
    days,
    countries: [...countries],
    topTransport: topTransport ? { mode: topTransport[0], km: Math.round(topTransport[1]) } : null,
    transports: [...byTransport.entries()].sort((a, b) => b[1] - a[1]).map(([m]) => m),
    mostVisitedCountry: mostVisited && mostVisited[1] > 1 ? { code: mostVisited[0], visits: mostVisited[1] } : null,
    routes,
  }
})
