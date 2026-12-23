import { asc, eq } from 'drizzle-orm'

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

// Trajets des voyages terminés faits avec un moyen de transport (`?mode=train`, ou `unknown`).
// Même calcul que les statistiques : un trajet va d'une étape placée sur la carte à la suivante.
export default defineEventHandler(async (event) => {
  const mode = String(getQuery(event).mode ?? '')
  const db = useDb()
  const userId = await getCurrentUserId(event)

  const trips = await db
    .select({ id: schema.trips.id, title: schema.trips.title, startDate: schema.trips.startDate, status: schema.trips.status })
    .from(schema.trips)
    .where(eq(schema.trips.userId, userId))

  const all = await db
    .select()
    .from(schema.steps)
    .where(eq(schema.steps.userId, userId))
    .orderBy(asc(schema.steps.position), asc(schema.steps.createdAt))
  const legs: {
    tripId: string
    tripTitle: string
    from: string
    to: string
    km: number
    date: string | null
    airline: string | null
    flightNumber: string | null
  }[] = []
  for (const trip of trips.filter((t) => t.status === 'done')) {
    const tripId = trip.id
    const located = all.filter((s) => s.tripId === tripId && s.lat != null && s.lng != null)
    for (let i = 1; i < located.length; i++) {
      const a = located[i - 1]!
      const b = located[i]!
      if ((b.transport ?? 'unknown') !== mode) continue
      legs.push({
        tripId,
        tripTitle: trip.title,
        from: a.name,
        to: b.name,
        km: Math.round(distanceKm({ lat: a.lat!, lng: a.lng! }, { lat: b.lat!, lng: b.lng! })),
        date: b.arrivalDate ?? a.departureDate ?? trip.startDate ?? null,
        airline: b.airline,
        flightNumber: b.flightNumber,
      })
    }
  }
  return legs.sort((x, y) => (y.date ?? '').localeCompare(x.date ?? ''))
})
