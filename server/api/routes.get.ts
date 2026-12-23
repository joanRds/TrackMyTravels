import { asc, eq } from 'drizzle-orm'

// Trajets de tous les voyages (étapes placées sur la carte, dans l'ordre), pour la carte de l'Atlas.
export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)
  const trips = await db
    .select({ id: schema.trips.id, title: schema.trips.title, status: schema.trips.status })
    .from(schema.trips)
    .where(eq(schema.trips.userId, userId))
  const steps = await db
    .select({ tripId: schema.steps.tripId, lat: schema.steps.lat, lng: schema.steps.lng, transport: schema.steps.transport })
    .from(schema.steps)
    .where(eq(schema.steps.userId, userId))
    .orderBy(asc(schema.steps.position), asc(schema.steps.createdAt))
  return trips
    .map((t) => ({
      ...t,
      points: steps
        .filter((s) => s.tripId === t.id && s.lat != null && s.lng != null)
        .map((s) => [s.lng!, s.lat!, s.transport === 'plane' ? 1 : 0, s.transport ?? 'unknown'] as [number, number, number, string]),
    }))
    .filter((t) => t.points.length > 1)
})
