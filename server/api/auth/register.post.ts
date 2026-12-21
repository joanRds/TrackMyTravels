import { z } from 'zod'

const body = z.object({ token: z.string().max(200), name: nameSchema, email: emailSchema, password: passwordSchema })

// Inscription avec un lien d'invitation : le lien ne sert qu'une fois.
export default defineEventHandler(async (event) => {
  rateLimit(`register:${clientIp(event)}`, 20, 15 * 60_000)
  const input = parseBody(body, await readBody(event))
  const passwordHash = await hashPassword(input.password)
  const user = await useDb().transaction(async (tx) => {
    const token = await consumeAuthToken(tx, input.token, 'invite')
    if (!token) throw invalidLink()
    const [row] = await tx
      .insert(schema.users)
      .values({ name: input.name, email: input.email, passwordHash, role: 'user' })
      .onConflictDoNothing({ target: schema.users.email })
      .returning()
    // L'e-mail est déjà pris : on annule tout, le lien reste utilisable.
    if (!row) throw createError({ statusCode: 409, statusMessage: 'Un compte existe déjà avec cet e-mail' })
    return row
  })
  await startSession(event, user)
  return { ok: true }
})
