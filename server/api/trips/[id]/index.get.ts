import { asc, inArray, eq } from 'drizzle-orm'

// Un voyage complet : ses étapes dans l'ordre, et les lieux à voir de chaque étape.
export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId()
  const trip = await findOwnedTrip(parseId(getRouterParam(event, 'id')), userId)

  const steps = await db
    .select()
    .from(schema.steps)
    .where(eq(schema.steps.tripId, trip.id))
    .orderBy(asc(schema.steps.position), asc(schema.steps.createdAt))

  const places = steps.length
    ? await db
        .select()
        .from(schema.places)
        .where(inArray(schema.places.stepId, steps.map((s) => s.id)))
        .orderBy(asc(schema.places.createdAt))
    : []

  return {
    ...trip,
    steps: steps.map((s) => ({ ...s, places: places.filter((p) => p.stepId === s.id) })),
  }
})
