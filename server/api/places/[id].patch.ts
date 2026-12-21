import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  const place = await findOwnedPlace(parseId(getRouterParam(event, 'id')), userId)
  const input = parseBody(placeInput.partial(), await readBody(event))
  const [updated] = await useDb().update(schema.places).set(input).where(eq(schema.places.id, place.id)).returning()
  return updated
})
