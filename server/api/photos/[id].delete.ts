import { and, eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)
  const photo = await findOwnedPhoto(parseId(getRouterParam(event, 'id')), userId)
  await db.delete(schema.photos).where(eq(schema.photos.id, photo.id))
  // Si c'était la couverture du voyage, on la retire.
  await db
    .update(schema.trips)
    .set({ coverPhotoId: null })
    .where(and(eq(schema.trips.id, photo.tripId), eq(schema.trips.coverPhotoId, photo.id)))
  await deletePhotoFiles(photo.fileName)
  return { id: photo.id }
})
