import { and, asc, eq, gt, isNull } from 'drizzle-orm'

// Invitations encore valables (le lien lui-même n'est plus récupérable).
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  return useDb()
    .select({ id: schema.authTokens.id, createdAt: schema.authTokens.createdAt, expiresAt: schema.authTokens.expiresAt })
    .from(schema.authTokens)
    .where(and(eq(schema.authTokens.kind, 'invite'), isNull(schema.authTokens.usedAt), gt(schema.authTokens.expiresAt, new Date())))
    .orderBy(asc(schema.authTokens.createdAt))
})
