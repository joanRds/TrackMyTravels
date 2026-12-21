import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  const step = await findOwnedStep(parseId(getRouterParam(event, 'id')), userId)
  const input = parseBody(stepInput.partial(), await readBody(event))
  const [updated] = await useDb().update(schema.steps).set(input).where(eq(schema.steps.id, step.id)).returning()
  return updated
})
