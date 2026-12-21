import { z } from 'zod'

const query = z.object({ token: z.string().max(200), kind: z.enum(['invite', 'reset']) })

// Vérifie un lien d'invitation ou de réinitialisation avant d'afficher le formulaire.
export default defineEventHandler(async (event) => {
  rateLimit(`link:${clientIp(event)}`, 60, 15 * 60_000)
  const q = query.safeParse(getQuery(event))
  if (!q.success) throw invalidLink()
  const row = await peekAuthToken(q.data.token, q.data.kind)
  if (!row) throw invalidLink()
  if (row.kind === 'reset' && row.userId) {
    const user = await findUserById(row.userId)
    return { kind: row.kind, email: user?.email ?? null, expiresAt: row.expiresAt }
  }
  return { kind: row.kind, email: null, expiresAt: row.expiresAt }
})
