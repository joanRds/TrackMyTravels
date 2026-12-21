import { eq } from 'drizzle-orm'
import { z } from 'zod'

const body = z.object({ name: nameSchema, email: emailSchema, password: passwordSchema })

// Premier lancement : crée le compte admin, qui récupère les données déjà saisies.
export default defineEventHandler(async (event) => {
  rateLimit(`setup:${clientIp(event)}`, 10, 15 * 60_000)
  if (!(await setupNeeded())) throw createError({ statusCode: 403, statusMessage: 'Le compte administrateur existe déjà' })
  const input = parseBody(body, await readBody(event))
  const passwordHash = await hashPassword(input.password)
  const db = useDb()
  const unclaimed = await findUnclaimedUser()
  // La condition « aucun mot de passe » est revérifiée dans la requête pour éviter deux créations simultanées.
  const user = await db.transaction(async (tx) => {
    await tx.execute(sqlLockUsers)
    const [already] = await tx.select({ id: schema.users.id }).from(schema.users).where(isNotNullPassword).limit(1)
    if (already) return undefined
    const values = { name: input.name, email: input.email, passwordHash, role: 'admin' as const }
    const [row] = unclaimed
      ? await tx.update(schema.users).set(values).where(eq(schema.users.id, unclaimed.id)).returning()
      : await tx.insert(schema.users).values(values).returning()
    return row
  })
  if (!user) throw createError({ statusCode: 403, statusMessage: 'Le compte administrateur existe déjà' })
  await startSession(event, user)
  return { ok: true }
})
