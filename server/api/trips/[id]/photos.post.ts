import { eq } from 'drizzle-orm'

// Envoi d'une photo (un fichier par requête, pour afficher la progression côté navigateur).
// Champ « file » obligatoire, champ « stepId » facultatif : sans lui, l'étape est devinée.
export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)
  const trip = await findOwnedTrip(parseId(getRouterParam(event, 'id')), userId)

  const length = Number(getRequestHeader(event, 'content-length') ?? 0)
  if (length > MAX_UPLOAD_BYTES) {
    throw createError({ statusCode: 413, statusMessage: 'Photo trop lourde (40 Mo maximum).' })
  }

  const parts = (await readMultipartFormData(event)) ?? []
  const file = parts.find((p) => p.name === 'file' && p.data.length)
  if (!file) throw createError({ statusCode: 400, statusMessage: 'Aucune photo reçue.' })
  const stepIdField = parts.find((p) => p.name === 'stepId')?.data.toString().trim()

  const steps = await db.select().from(schema.steps).where(eq(schema.steps.tripId, trip.id))
  let stepId: string | null = null
  if (stepIdField) {
    if (!steps.some((s) => s.id === stepIdField)) {
      throw createError({ statusCode: 400, statusMessage: 'Cette étape n’appartient pas au voyage.' })
    }
    stepId = stepIdField
  }

  const processed = await processPhoto(file.data)
  if (!stepId) stepId = guessStep(steps, processed)

  const [photo] = await db
    .insert(schema.photos)
    .values({ ...processed, userId, tripId: trip.id, stepId })
    .returning()
  setResponseStatus(event, 201)
  return photo
})
