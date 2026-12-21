import { asc, desc, eq, inArray } from 'drizzle-orm'

// Liste des voyages avec leurs pays, leur nombre d'étapes et leur photo de couverture.
export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)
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

  const covers = ids.length
    ? await db
        .select({ id: schema.photos.id, tripId: schema.photos.tripId, fileName: schema.photos.fileName })
        .from(schema.photos)
        .where(inArray(schema.photos.tripId, ids))
        .orderBy(asc(schema.photos.takenAt), asc(schema.photos.createdAt))
    : []

  return trips.map((t) => {
    const tripPhotos = covers.filter((p) => p.tripId === t.id)
    // Couverture choisie, sinon la première photo du voyage.
    const cover = tripPhotos.find((p) => p.id === t.coverPhotoId) ?? tripPhotos[0]
    const own = steps.filter((s) => s.tripId === t.id)
    return {
      ...t,
      stepCount: own.length,
      photoCount: tripPhotos.length,
      coverFile: cover?.fileName ?? null,
      stepNames: own.map((s) => s.name),
      countries: [...new Set(own.map((s) => s.countryCode).filter(Boolean))] as string[],
    }
  })
})
