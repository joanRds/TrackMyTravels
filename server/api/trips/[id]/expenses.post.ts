export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  const trip = await findOwnedTrip(parseId(getRouterParam(event, 'id')), userId)
  const input = parseBody(expenseInput, await readBody(event))
  const currency = input.currency ?? 'EUR'
  const rateToEur = currency === 'EUR' ? 1 : (input.rateToEur ?? 0)
  if (!rateToEur) throw createError({ statusCode: 400, statusMessage: 'Indique le taux de change de cette monnaie' })
  const stepId = await ensureStepInTrip(input.stepId, trip.id, userId)
  const [row] = await useDb()
    .insert(schema.expenses)
    .values({
      userId,
      tripId: trip.id,
      stepId,
      label: input.label,
      category: input.category ?? 'other',
      amount: input.amount,
      currency,
      rateToEur,
      amountEur: Math.round(input.amount * rateToEur * 100) / 100,
      spentOn: input.spentOn ?? null,
    })
    .returning()
  setResponseStatus(event, 201)
  return row
})
