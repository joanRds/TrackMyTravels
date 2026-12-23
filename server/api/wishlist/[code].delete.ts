import { and, eq } from 'drizzle-orm'

// Retire un pays de la liste d'envies.
export default defineEventHandler(async (event) => {
  const code = getCountryCode(event)
  const userId = await getCurrentUserId(event)
  await useDb()
    .delete(schema.wishlistCountries)
    .where(and(eq(schema.wishlistCountries.userId, userId), eq(schema.wishlistCountries.countryCode, code)))
  return { code }
})
