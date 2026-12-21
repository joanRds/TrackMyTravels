import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'

const body = z.object({ current: z.string().max(200), password: passwordSchema })

export default defineEventHandler(async (event) => {
  const userId = getCurrentUserId(event)
  if (isDemo()) throw createError({ statusCode: 403, statusMessage: 'Le mot de passe du compte de démonstration ne peut pas être changé' })
  rateLimit(`password:${userId}`, 8, 15 * 60_000)
  const input = parseBody(body, await readBody(event))
  const user = await findUserById(userId)
  if (!user?.passwordHash || !(await verifyPassword(user.passwordHash, input.current))) {
    throw createError({ statusCode: 400, statusMessage: 'Mot de passe actuel incorrect' })
  }
  const [row] = await useDb()
    .update(schema.users)
    .set({ passwordHash: await hashPassword(input.password), sessionVersion: sql`${schema.users.sessionVersion} + 1` })
    .where(eq(schema.users.id, userId))
    .returning()
  // Les autres appareils sont déconnectés ; celui-ci garde une session à jour.
  await startSession(event, row!)
  return { ok: true }
})
