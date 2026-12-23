import { desc, eq } from 'drizzle-orm'

// Pays à visiter, du plus récemment ajouté au plus ancien.
export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  return await useDb()
    .select({ code: schema.wishlistCountries.countryCode, note: schema.wishlistCountries.note })
    .from(schema.wishlistCountries)
    .where(eq(schema.wishlistCountries.userId, userId))
    .orderBy(desc(schema.wishlistCountries.createdAt))
})
