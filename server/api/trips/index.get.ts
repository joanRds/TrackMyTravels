import { asc, desc, eq, inArray } from 'drizzle-orm'

// Liste des voyages avec leurs pays et leur nombre d'étapes.
export default defineEventHandler(async () => {
  const db = useDb()
  const userId = await getCurrentUserId()
  const trips = await db
    .select()
    .from(schema.trips)
    .where(eq(schema.trips.userId, userId))
    .orderBy(desc(schema.trips.startDate), desc(schema.trips.createdAt))

  const ids = trips.map((t) => t.id)
  const steps = ids.length
    ? await db
        .select({ tripId: schema.steps.tripId, countryCode: schema.steps.countryCode, name: schema.steps.name })
        .from(schema.steps)
        .where(inArray(schema.steps.tripId, ids))
        .orderBy(asc(schema.steps.position))
    : []

  return trips.map((t) => {
    const own = steps.filter((s) => s.tripId === t.id)
    return {
      ...t,
      stepCount: own.length,
      stepNames: own.map((s) => s.name),
      countries: [...new Set(own.map((s) => s.countryCode).filter(Boolean))] as string[],
    }
  })
})
