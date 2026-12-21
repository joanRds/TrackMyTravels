export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  const step = await findOwnedStep(parseId(getRouterParam(event, 'id')), userId)
  const input = parseBody(placeInput, await readBody(event))
  const [place] = await useDb()
    .insert(schema.places)
    .values({ ...input, userId, stepId: step.id })
    .returning()
  setResponseStatus(event, 201)
  return place
})
