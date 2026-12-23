import { eq } from 'drizzle-orm'
import { z } from 'zod'

const body = z.object({ name: nameSchema.optional(), locale: z.enum(['fr', 'en']).optional() })

export default defineEventHandler(async (event) => {
  const userId = getCurrentUserId(event)
  const input = parseBody(body, await readBody(event))
  const changes = { ...(input.name ? { name: input.name } : {}), ...(input.locale ? { locale: input.locale } : {}) }
  if (!Object.keys(changes).length) return { ok: true }
  const [row] = await useDb().update(schema.users).set(changes).where(eq(schema.users.id, userId)).returning()
  await startSession(event, row!)
  return { ok: true }
})
