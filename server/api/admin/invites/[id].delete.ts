import { and, eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = parseId(getRouterParam(event, 'id'))
  await useDb().delete(schema.authTokens).where(and(eq(schema.authTokens.id, id), eq(schema.authTokens.kind, 'invite')))
  return { ok: true }
})
