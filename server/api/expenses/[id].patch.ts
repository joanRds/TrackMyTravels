import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  const current = await findOwnedExpense(parseId(getRouterParam(event, 'id')), userId)
  const input = parseBody(expenseInput.partial(), await readBody(event))
  const currency = input.currency ?? current.currency
  const amount = input.amount ?? current.amount
  const rateToEur = currency === 'EUR' ? 1 : (input.rateToEur ?? (input.currency ? 0 : current.rateToEur))
  if (!rateToEur) throw createError({ statusCode: 400, statusMessage: 'Indique le taux de change de cette monnaie' })
  const stepId = 'stepId' in input ? await ensureStepInTrip(input.stepId, current.tripId, userId) : current.stepId
  const [row] = await useDb()
    .update(schema.expenses)
    .set({
      label: input.label ?? current.label,
      category: input.category ?? current.category,
      amount,
      currency,
      rateToEur,
      amountEur: Math.round(amount * rateToEur * 100) / 100,
      spentOn: 'spentOn' in input ? input.spentOn : current.spentOn,
      stepId,
    })
    .where(eq(schema.expenses.id, current.id))
    .returning()
  return row
})
