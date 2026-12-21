import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId()
  const trip = await findOwnedTrip(parseId(getRouterParam(event, 'id')), userId)
  const input = parseBody(tripInput.partial(), await readBody(event))
  const [updated] = await useDb().update(schema.trips).set(input).where(eq(schema.trips.id, trip.id)).returning()
  return updated
})
