// Un seul utilisateur pour l'instant : on prend le premier.
// Quand les comptes arriveront, cette fonction lira la session.
let cachedId: string | undefined

export async function getCurrentUserId(): Promise<string> {
  if (cachedId) return cachedId
  const [user] = await useDb().select({ id: schema.users.id }).from(schema.users).limit(1)
  if (!user) throw createError({ statusCode: 500, statusMessage: 'Aucun utilisateur' })
  cachedId = user.id
  return cachedId
}
