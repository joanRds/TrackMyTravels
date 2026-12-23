import type { H3Event } from 'h3'
import { and, asc, eq, isNotNull, isNull, sql } from 'drizzle-orm'

// Renseigné par server/middleware/auth.ts après vérification de la session.
export function getCurrentUserId(event: H3Event): string {
  const id = event.context.userId as string | undefined
  if (!id) throw createError({ statusCode: 401, statusMessage: 'Connecte-toi pour continuer' })
  return id
}

export function requireAdmin(event: H3Event) {
  getCurrentUserId(event)
  if (event.context.userRole !== 'admin') {
    throw createError({ statusCode: 403, statusMessage: 'Réservé à l’administrateur' })
  }
}

export const isDemo = () => process.env.DEMO_DATA === 'true'

/** Vrai tant qu'aucun compte n'a de mot de passe : la page de premier lancement est alors ouverte. */
let setupDone = false
export async function setupNeeded(): Promise<boolean> {
  if (setupDone || isDemo()) return false
  const [row] = await useDb().select({ id: schema.users.id }).from(schema.users).where(isNotNull(schema.users.passwordHash)).limit(1)
  if (row) setupDone = true
  return !row
}

/** Le compte « par défaut » créé avant les comptes, qui porte les données existantes. */
export async function findUnclaimedUser() {
  const [row] = await useDb()
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(and(isNull(schema.users.passwordHash), isNull(schema.users.email)))
    .orderBy(asc(schema.users.createdAt))
    .limit(1)
  return row
}

export type SessionUser = Pick<typeof schema.users.$inferSelect, 'id' | 'name' | 'email' | 'role' | 'sessionVersion' | 'locale'>

export async function startSession(event: H3Event, u: SessionUser) {
  await replaceUserSession(event, {
    user: { id: u.id, name: u.name, email: u.email!, role: u.role, sessionVersion: u.sessionVersion, locale: u.locale === 'fr' || u.locale === 'en' ? u.locale : null },
    loggedInAt: Date.now(),
  })
}

export async function findUserById(id: string) {
  const [row] = await useDb().select().from(schema.users).where(eq(schema.users.id, id))
  return row
}

// Verrou transactionnel : sérialise la création du compte admin.
export const sqlLockUsers = sql`select pg_advisory_xact_lock(7311)`
export const isNotNullPassword = isNotNull(schema.users.passwordHash)
