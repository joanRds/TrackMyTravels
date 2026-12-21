import { eq } from 'drizzle-orm'
import { z } from 'zod'

const body = z.object({ email: z.string().trim().toLowerCase().max(254), password: z.string().max(200) })

export default defineEventHandler(async (event) => {
  const input = parseBody(body, await readBody(event))
  rateLimit(`login-ip:${clientIp(event)}`, 30, 15 * 60_000)
  rateLimit(`login:${input.email}`, 8, 15 * 60_000)
  const [user] = await useDb().select().from(schema.users).where(eq(schema.users.email, input.email))
  if (!user?.passwordHash) {
    await verifyAgainstDummy(input.password)
    throw createError({ statusCode: 401, statusMessage: 'E-mail ou mot de passe incorrect' })
  }
  if (!(await verifyPassword(user.passwordHash, input.password))) {
    throw createError({ statusCode: 401, statusMessage: 'E-mail ou mot de passe incorrect' })
  }
  if (passwordNeedsReHash(user.passwordHash)) {
    await useDb().update(schema.users).set({ passwordHash: await hashPassword(input.password) }).where(eq(schema.users.id, user.id))
  }
  await startSession(event, user)
  return { ok: true }
})
