export default defineEventHandler(async (event) => {
  const input = parseBody(tripInput, await readBody(event))
  const userId = await getCurrentUserId(event)
  const [trip] = await useDb()
    .insert(schema.trips)
    .values({ ...input, userId })
    .returning()
  setResponseStatus(event, 201)
  return trip
})
