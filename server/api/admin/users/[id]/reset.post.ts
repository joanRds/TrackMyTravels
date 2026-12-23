// Lien de réinitialisation du mot de passe, valable 24 h, à transmettre soi-même.
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = parseId(getRouterParam(event, 'id'))
  const user = await findUserById(id)
  if (!user?.passwordHash) throw createError({ statusCode: 404, statusMessage: 'Compte introuvable' })
  const { token, expiresAt } = await createAuthToken({ kind: 'reset', userId: id, createdBy: getCurrentUserId(event), ttlMs: RESET_HOURS * 3600_000 })
  return { path: `/reset-password?token=${token}`, expiresAt }
})
