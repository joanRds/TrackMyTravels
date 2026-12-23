import type { H3Event } from 'h3'
import { createHash, randomBytes } from 'node:crypto'
import { and, eq, gt, isNull } from 'drizzle-orm'
import { z } from 'zod'

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ error: 'Adresse e-mail invalide' }))
export const passwordSchema = z
  .string()
  .min(10, { error: 'Le mot de passe doit faire au moins 10 caractères' })
  .max(200, { error: 'Le mot de passe est trop long' })
export const nameSchema = z.string().trim().min(1, { error: 'Indique ton prénom ou un pseudo' }).max(80)

export const INVITE_DAYS = 7
export const RESET_HOURS = 24

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

/** Crée un jeton à usage unique ; seule son empreinte est stockée. */
export async function createAuthToken(opts: { kind: 'invite' | 'reset'; userId?: string; createdBy: string; ttlMs: number }) {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + opts.ttlMs)
  const [row] = await useDb()
    .insert(schema.authTokens)
    .values({ kind: opts.kind, tokenHash: sha256(token), userId: opts.userId, createdBy: opts.createdBy, expiresAt })
    .returning({ id: schema.authTokens.id })
  return { id: row!.id, token, expiresAt }
}

/** Lit un jeton encore valide, sans le consommer. */
export async function peekAuthToken(token: string, kind: 'invite' | 'reset') {
  if (!/^[\w-]{20,100}$/.test(token)) return undefined
  const [row] = await useDb()
    .select()
    .from(schema.authTokens)
    .where(
      and(
        eq(schema.authTokens.tokenHash, sha256(token)),
        eq(schema.authTokens.kind, kind),
        isNull(schema.authTokens.usedAt),
        gt(schema.authTokens.expiresAt, new Date()),
      ),
    )
  return row
}

/** Consomme un jeton de façon atomique : un seul appel peut réussir. */
export async function consumeAuthToken(tx: Pick<ReturnType<typeof useDb>, 'update'>, token: string, kind: 'invite' | 'reset') {
  if (!/^[\w-]{20,100}$/.test(token)) return undefined
  const [row] = await tx
    .update(schema.authTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(schema.authTokens.tokenHash, sha256(token)),
        eq(schema.authTokens.kind, kind),
        isNull(schema.authTokens.usedAt),
        gt(schema.authTokens.expiresAt, new Date()),
      ),
    )
    .returning()
  return row
}

export const invalidLink = () =>
  createError({ statusCode: 400, statusMessage: 'Ce lien n’est plus valable. Demande un nouveau lien à l’administrateur.' })

// Limite simple en mémoire contre les essais de mots de passe à répétition.
const buckets = new Map<string, { count: number; resetAt: number }>()
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now()
  if (buckets.size > 10_000) for (const [k, b] of buckets) if (b.resetAt < now) buckets.delete(k)
  const b = buckets.get(key)
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return
  }
  b.count++
  if (b.count > max) {
    const minutes = Math.ceil((b.resetAt - now) / 60_000)
    throw createError({ statusCode: 429, statusMessage: `Trop d’essais. Réessaie dans ${minutes} min.` })
  }
}

export function clientIp(event: H3Event) {
  const trust = String(useRuntimeConfig(event).trustProxy) === 'true'
  if (trust) {
    // Derrière un tunnel Cloudflare, CF-Connecting-IP est posé par Cloudflare (le client ne peut pas l'imposer).
    const cf = getRequestHeader(event, 'cf-connecting-ip')?.trim()
    if (cf) return cf
  }
  // Sans proxy de confiance, X-Forwarded-For est ignoré : n'importe qui pourrait le falsifier.
  return getRequestIP(event, { xForwardedFor: trust }) ?? 'inconnue'
}

// Empreinte factice : on vérifie quand même un mot de passe si l'e-mail n'existe pas,
// pour que le temps de réponse ne révèle pas quels comptes existent.
let dummyHash: string | undefined
export async function verifyAgainstDummy(password: string) {
  dummyHash ??= await hashPassword('mot-de-passe-factice-pour-le-timing')
  await verifyPassword(dummyHash, password)
}
