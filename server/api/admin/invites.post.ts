// Lien d'invitation valable 7 jours, pour une seule inscription.
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const { id, token, expiresAt } = await createAuthToken({ kind: 'invite', createdBy: getCurrentUserId(event), ttlMs: INVITE_DAYS * 86400_000 })
  return { id, path: `/inscription?jeton=${token}`, expiresAt }
})
