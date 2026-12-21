import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'

const body = z.object({ token: z.string().max(200), password: passwordSchema })

// Nouveau mot de passe via le lien donné par l'administrateur. Les autres sessions sont fermées.
export default defineEventHandler(async (event) => {
  rateLimit(`reset:${clientIp(event)}`, 20, 15 * 60_000)
  const input = parseBody(body, await readBody(event))
  const passwordHash = await hashPassword(input.password)
  const user = await useDb().transaction(async (tx) => {
    const token = await consumeAuthToken(tx, input.token, 'reset')
    if (!token?.userId) throw invalidLink()
    const [row] = await tx
      .update(schema.users)
      .set({ passwordHash, sessionVersion: sql`${schema.users.sessionVersion} + 1` })
      .where(eq(schema.users.id, token.userId))
      .returning()
    if (!row) throw invalidLink()
    return row
  })
  await startSession(event, user)
  return { ok: true }
})
