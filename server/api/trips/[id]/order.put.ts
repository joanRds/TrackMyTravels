import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

// Réordonne les étapes : reçoit la liste complète des identifiants dans le nouvel ordre.
export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)
  const trip = await findOwnedTrip(parseId(getRouterParam(event, 'id')), userId)
  const { ids } = parseBody(z.object({ ids: z.array(z.string().uuid()) }), await readBody(event))
  await db.transaction(async (tx) => {
    for (const [position, id] of ids.entries()) {
      await tx
        .update(schema.steps)
        .set({ position })
        .where(and(eq(schema.steps.id, id), eq(schema.steps.tripId, trip.id)))
    }
  })
  return { ids }
})
