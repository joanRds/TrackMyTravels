import { and, eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  const id = parseId(getRouterParam(event, 'id'))
  await useDb().delete(schema.bases).where(and(eq(schema.bases.id, id), eq(schema.bases.userId, userId)))
  setResponseStatus(event, 204)
  return null
})
