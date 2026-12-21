import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

const photoInput = z.object({
  caption: z
    .string()
    .trim()
    .max(2000)
    .nullish()
    .transform((v) => (v ? v : null)),
  stepId: z.string().uuid().nullable(),
})

export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)
  const photo = await findOwnedPhoto(parseId(getRouterParam(event, 'id')), userId)
  const input = parseBody(photoInput.partial(), await readBody(event))
  if (input.stepId) {
    const [step] = await db
      .select({ id: schema.steps.id })
      .from(schema.steps)
      .where(and(eq(schema.steps.id, input.stepId), eq(schema.steps.tripId, photo.tripId)))
    if (!step) throw createError({ statusCode: 400, statusMessage: 'Cette étape n’appartient pas au voyage.' })
  }
  const [updated] = await db.update(schema.photos).set(input).where(eq(schema.photos.id, photo.id)).returning()
  return updated
})
