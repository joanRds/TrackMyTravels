import { eq } from 'drizzle-orm'

// Routes accessibles sans être connecté.
const PUBLIC_PREFIXES = ['/api/auth/', '/api/_auth/', '/api/health']

// Toutes les API et les fichiers photo demandent une session valide.
export default defineEventHandler(async (event) => {
  const raw = event.path.split('?')[0]!
  let path = raw
  try {
    path = decodeURI(raw)
  } catch {
    // Chemin mal encodé : on garde la forme brute, elle sera refusée ou introuvable.
  }
  path = path.toLowerCase()
  if (!path.startsWith('/api/') && !path.startsWith('/photos/')) return
  if (PUBLIC_PREFIXES.some((p) => path.startsWith(p))) return

  const session = await getUserSession(event)
  const u = session.user
  if (!u?.id) throw createError({ statusCode: 401, statusMessage: 'Connecte-toi pour continuer' })

  const [row] = await useDb()
    .select({ id: schema.users.id, role: schema.users.role, sessionVersion: schema.users.sessionVersion })
    .from(schema.users)
    .where(eq(schema.users.id, u.id))
  // Compte supprimé ou mot de passe changé depuis : la session n'est plus valable.
  if (!row || row.sessionVersion !== u.sessionVersion) {
    await clearUserSession(event)
    throw createError({ statusCode: 401, statusMessage: 'Ta session a expiré, reconnecte-toi' })
  }
  event.context.userId = row.id
  event.context.userRole = row.role
})
