import { eq } from 'drizzle-orm'

// Supprime un compte, ses voyages et ses photos. L'admin ne peut pas se supprimer lui-même.
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = parseId(getRouterParam(event, 'id'))
  if (id === getCurrentUserId(event)) throw createError({ statusCode: 400, statusMessage: 'Tu ne peux pas supprimer ton propre compte' })
  const db = useDb()
  const photos = await db.select({ fileName: schema.photos.fileName }).from(schema.photos).where(eq(schema.photos.userId, id))
  const [row] = await db.delete(schema.users).where(eq(schema.users.id, id)).returning({ id: schema.users.id })
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Compte introuvable' })
  await Promise.all(photos.map((p) => deletePhotoFiles(p.fileName)))
  return { ok: true }
})
