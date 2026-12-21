import { and, eq } from 'drizzle-orm'

// Charge une ligne appartenant à l'utilisateur courant, ou renvoie une 404.
export async function findOwnedTrip(id: string, userId: string) {
  const [row] = await useDb()
    .select()
    .from(schema.trips)
    .where(and(eq(schema.trips.id, id), eq(schema.trips.userId, userId)))
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Voyage introuvable' })
  return row
}

export async function findOwnedStep(id: string, userId: string) {
  const [row] = await useDb()
    .select()
    .from(schema.steps)
    .where(and(eq(schema.steps.id, id), eq(schema.steps.userId, userId)))
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Étape introuvable' })
  return row
}

export async function findOwnedPlace(id: string, userId: string) {
  const [row] = await useDb()
    .select()
    .from(schema.places)
    .where(and(eq(schema.places.id, id), eq(schema.places.userId, userId)))
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Lieu introuvable' })
  return row
}

export async function findOwnedPhoto(id: string, userId: string) {
  const [row] = await useDb()
    .select()
    .from(schema.photos)
    .where(and(eq(schema.photos.id, id), eq(schema.photos.userId, userId)))
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Photo introuvable' })
  return row
}
