import { asc, eq } from 'drizzle-orm'

// Bases du voyageur, et des suggestions : les lieux qui reviennent le plus comme première ou dernière étape.
export default defineEventHandler(async (event) => {
  const db = useDb()
  const userId = await getCurrentUserId(event)
  const bases = await db.select().from(schema.bases).where(eq(schema.bases.userId, userId)).orderBy(asc(schema.bases.createdAt))
  const trips = await db.select({ id: schema.trips.id }).from(schema.trips).where(eq(schema.trips.userId, userId))
  const steps = await db
    .select()
    .from(schema.steps)
    .where(eq(schema.steps.userId, userId))
    .orderBy(asc(schema.steps.position), asc(schema.steps.createdAt))

  const counts = new Map<string, { name: string; lat: number | null; lng: number | null; countryCode: string | null; count: number }>()
  for (const t of trips) {
    const own = steps.filter((s) => s.tripId === t.id)
    if (own.length < 2) continue
    // Première et dernière étape : comptées une seule fois par voyage si c'est le même lieu.
    const ends = new Map([own[0]!, own[own.length - 1]!].map((s) => [s.name.trim().toLocaleLowerCase('fr'), s]))
    for (const [key, s] of ends) {
      const c = counts.get(key) ?? { name: s.name, lat: s.lat, lng: s.lng, countryCode: s.countryCode, count: 0 }
      c.count += 1
      counts.set(key, c)
    }
  }
  const suggestions = [...counts.values()]
    .filter((c) => c.count >= 2 && !isBaseStep(c, bases))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
  return { bases, suggestions }
})
