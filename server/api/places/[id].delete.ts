import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  const place = await findOwnedPlace(parseId(getRouterParam(event, 'id')), userId)
  await useDb().delete(schema.places).where(eq(schema.places.id, place.id))
  return { id: place.id }
})
