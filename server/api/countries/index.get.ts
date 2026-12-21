import { and, eq, isNotNull } from 'drizzle-orm'

// Renvoie les pays à afficher sur la carte :
// - manual : cochés à la main
// - fromTrips : présents dans une étape d'un voyage terminé
// - planned : présents seulement dans des voyages prévus
export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)

  const manualRows = await db
    .select({ code: schema.visitedCountries.countryCode })
    .from(schema.visitedCountries)
    .where(eq(schema.visitedCountries.userId, userId))

  const stepRows = await db
    .selectDistinct({ code: schema.steps.countryCode, status: schema.trips.status })
    .from(schema.steps)
    .innerJoin(schema.trips, eq(schema.steps.tripId, schema.trips.id))
    .where(and(eq(schema.steps.userId, userId), isNotNull(schema.steps.countryCode)))

  const manual = manualRows.map((r) => r.code)
  const fromTrips = [...new Set(stepRows.filter((r) => r.status === 'done').map((r) => r.code!))]
  const visited = new Set([...manual, ...fromTrips])
  const planned = [
    ...new Set(stepRows.filter((r) => r.status === 'planned' && !visited.has(r.code!)).map((r) => r.code!)),
  ]

  return { manual, fromTrips, planned }
})
