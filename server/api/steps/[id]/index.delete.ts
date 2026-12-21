import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  const step = await findOwnedStep(parseId(getRouterParam(event, 'id')), userId)
  await useDb().delete(schema.steps).where(eq(schema.steps.id, step.id))
  return { id: step.id }
})
