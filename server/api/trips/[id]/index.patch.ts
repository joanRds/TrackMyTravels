import { and, eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)
  const trip = await findOwnedTrip(parseId(getRouterParam(event, 'id')), userId)
  const input = parseBody(tripInput.partial(), await readBody(event))
  if (input.coverPhotoId) {
    const [photo] = await db
      .select({ id: schema.photos.id })
      .from(schema.photos)
      .where(and(eq(schema.photos.id, input.coverPhotoId), eq(schema.photos.tripId, trip.id)))
    if (!photo) throw createError({ statusCode: 400, statusMessage: 'Cette photo n’appartient pas au voyage.' })
  }
  const [updated] = await db.update(schema.trips).set(input).where(eq(schema.trips.id, trip.id)).returning()
  return updated
})
