import { and, eq } from 'drizzle-orm'

// Décoche un pays coché à la main (les pays issus de voyages terminés restent).
export default defineEventHandler(async (event) => {
  const code = getCountryCode(event)
  const userId = await getCurrentUserId(event)
  await useDb()
    .delete(schema.visitedCountries)
    .where(and(eq(schema.visitedCountries.userId, userId), eq(schema.visitedCountries.countryCode, code)))
  return { code }
})
