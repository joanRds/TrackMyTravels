import { eq, max } from 'drizzle-orm'

// Ajoute une étape à la fin du voyage.
export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)
  const trip = await findOwnedTrip(parseId(getRouterParam(event, 'id')), userId)
  const input = parseBody(stepInput, await readBody(event))
  const [last] = await db
    .select({ pos: max(schema.steps.position) })
    .from(schema.steps)
    .where(eq(schema.steps.tripId, trip.id))
  const [step] = await db
    .insert(schema.steps)
    .values({ ...input, userId, tripId: trip.id, position: (last?.pos ?? -1) + 1 })
    .returning()
  setResponseStatus(event, 201)
  return { ...step, places: [] }
})
