import { eq } from 'drizzle-orm'

// Ce qui change la météo : le lieu et les dates.
const WEATHER_KEYS = ['lat', 'lng', 'arrivalDate', 'departureDate'] as const

export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  const step = await findOwnedStep(parseId(getRouterParam(event, 'id')), userId)
  const input = parseBody(stepInput.partial(), await readBody(event))
  const [updated] = await useDb().update(schema.steps).set(input).where(eq(schema.steps.id, step.id)).returning()
  const moved = WEATHER_KEYS.some((k) => k in input && input[k] !== step[k])
  if (moved) return (await refreshStepWeather(event, step.id)) ?? updated
  return updated
})
