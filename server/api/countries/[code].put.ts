// Coche un pays comme visité à la main.
export default defineEventHandler(async (event) => {
  const code = getCountryCode(event)
  const userId = await getCurrentUserId(event)
  await useDb().insert(schema.visitedCountries).values({ userId, countryCode: code }).onConflictDoNothing()
  return { code }
})
