import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId()
  const trip = await findOwnedTrip(parseId(getRouterParam(event, 'id')), userId)
  await useDb().delete(schema.trips).where(eq(schema.trips.id, trip.id))
  return { id: trip.id }
})
