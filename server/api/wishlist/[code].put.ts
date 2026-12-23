import { z } from 'zod'

const body = z.object({
  note: z
    .string()
    .trim()
    .max(1000)
    .nullish()
    .transform((v) => (v ? v : null)),
})

// Ajoute un pays aux envies, ou modifie sa note s'il y est déjà.
export default defineEventHandler(async (event) => {
  const code = getCountryCode(event)
  const userId = await getCurrentUserId(event)
  const { note } = parseBody(body, (await readBody(event)) ?? {})
  await useDb()
    .insert(schema.wishlistCountries)
    .values({ userId, countryCode: code, note })
    .onConflictDoUpdate({ target: [schema.wishlistCountries.userId, schema.wishlistCountries.countryCode], set: { note } })
  return { code, note }
})
