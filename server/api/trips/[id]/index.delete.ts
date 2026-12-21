import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)
  const trip = await findOwnedTrip(parseId(getRouterParam(event, 'id')), userId)
  const photos = await db
    .select({ fileName: schema.photos.fileName })
    .from(schema.photos)
    .where(eq(schema.photos.tripId, trip.id))
  await db.delete(schema.trips).where(eq(schema.trips.id, trip.id))
  await Promise.all(photos.map((p) => deletePhotoFiles(p.fileName)))
  return { id: trip.id }
})
