import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  const expense = await findOwnedExpense(parseId(getRouterParam(event, 'id')), userId)
  await useDb().delete(schema.expenses).where(eq(schema.expenses.id, expense.id))
  return { ok: true }
})
