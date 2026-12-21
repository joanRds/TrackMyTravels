import { eq } from 'drizzle-orm'
import { z } from 'zod'

const body = z.object({ name: nameSchema })

export default defineEventHandler(async (event) => {
  const userId = getCurrentUserId(event)
  const input = parseBody(body, await readBody(event))
  const [row] = await useDb().update(schema.users).set({ name: input.name }).where(eq(schema.users.id, userId)).returning()
  await startSession(event, row!)
  return { ok: true }
})
