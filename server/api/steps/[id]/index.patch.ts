import { eq } from 'drizzle-orm'

// Ce qui change la météo : le lieu et les dates.
const WEATHER_KEYS = ['lat', 'lng', 'arrivalDate', 'departureDate'] as const

export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  const step = await findOwnedStep(parseId(getRouterParam(event, 'id')), userId)
  const input = parseBody(stepInput.partial(), await readBody(event))
  const [updated] = await useDb().update(schema.steps).set(input).where(eq(schema.steps.id, step.id)).returning()
  // Date d'arrivée changée : l'étape se range à sa nouvelle place chronologique.
  // Aussi quand l'étape est mal rangée (ancien voyage) : enregistrer l'étape suffit à la remettre à sa place.
  if (input.arrivalDate) await placeStepByDate(step.tripId, step.id, input.arrivalDate, input.arrivalDate === step.arrivalDate)
  const moved = WEATHER_KEYS.some((k) => k in input && input[k] !== step[k])
  if (moved) return (await refreshStepWeather(event, step.id)) ?? updated
  return updated
})
