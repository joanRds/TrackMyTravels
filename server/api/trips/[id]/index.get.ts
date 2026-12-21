import { asc, inArray, eq } from 'drizzle-orm'

// Un voyage complet : ses étapes dans l'ordre, les lieux à voir de chaque étape, et ses photos.
export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)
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

  const photos = await db
    .select()
    .from(schema.photos)
    .where(eq(schema.photos.tripId, trip.id))
    .orderBy(asc(schema.photos.takenAt), asc(schema.photos.createdAt))

  const expenses = await db
    .select()
    .from(schema.expenses)
    .where(eq(schema.expenses.tripId, trip.id))
    .orderBy(asc(schema.expenses.spentOn), asc(schema.expenses.createdAt))

  return {
    ...trip,
    photos,
    expenses,
    steps: steps.map((s) => ({ ...s, places: places.filter((p) => p.stepId === s.id) })),
  }
})
