import { z } from 'zod'

const baseInput = z.object({
  name: z.string().trim().min(1, 'Donne un nom à la base').max(200),
  countryCode: z.string().regex(/^[A-Za-z]{2}$/).nullish().transform((v) => (v ? v.toUpperCase() : null)),
  lat: z.number().min(-90).max(90).nullish(),
  lng: z.number().min(-180).max(180).nullish(),
})

export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  const input = parseBody(baseInput, await readBody(event))
  const [base] = await useDb().insert(schema.bases).values({ ...input, userId }).returning()
  setResponseStatus(event, 201)
  return base
})
