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

  // L'en-tête Content-Length peut être falsifié ou absent (envoi par morceaux) : on compte
  // les octets réellement reçus et on coupe la connexion au-delà de la limite.
  let received = 0
  const req = event.node.req
  const onData = (chunk: Buffer) => {
    received += chunk.length
    if (received > MAX_UPLOAD_BYTES + 1024 * 1024) req.destroy()
  }
  req.on('data', onData)
  let parts: Awaited<ReturnType<typeof readMultipartFormData>>
  try {
    parts = await readMultipartFormData(event)
  } catch {
    throw createError({ statusCode: 413, statusMessage: 'Photo trop lourde (40 Mo maximum).' })
  } finally {
    req.off('data', onData)
  }
  parts ??= []
  const file = parts.find((p) => p.name === 'file' && p.data.length)
  if (!file) throw createError({ statusCode: 400, statusMessage: 'Aucune photo reçue.' })
  if (file.data.length > MAX_UPLOAD_BYTES) {
    throw createError({ statusCode: 413, statusMessage: 'Photo trop lourde (40 Mo maximum).' })
  }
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
