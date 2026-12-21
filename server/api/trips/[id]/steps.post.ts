import { eq, max } from 'drizzle-orm'

// Ajoute une étape à la fin du voyage.
export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)
  const trip = await findOwnedTrip(parseId(getRouterParam(event, 'id')), userId)
  const input = parseBody(stepInput, await readBody(event))
  const [last] = await db
    .select({ pos: max(schema.steps.position) })
    .from(schema.steps)
    .where(eq(schema.steps.tripId, trip.id))
  const [step] = await db
    .insert(schema.steps)
    .values({ ...input, userId, tripId: trip.id, position: (last?.pos ?? -1) + 1 })
    .returning()
  // Étape datée : elle prend sa place dans l'ordre chronologique plutôt que d'aller à la fin.
  if (input.arrivalDate) await placeStepByDate(trip.id, step!.id, input.arrivalDate)
  // Météo du lieu et des dates ; si le service ne répond pas, l'étape est quand même créée.
  const withWeather = await refreshStepWeather(event, step!.id)
  setResponseStatus(event, 201)
  return { ...(withWeather ?? step), places: [] }
})
