import { z } from 'zod'

const query = z.object({
  currency: z.string().regex(/^[A-Za-z]{3}$/).transform((v) => v.toUpperCase()),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
})

// Cache d'une heure par monnaie et par jour pour ne pas solliciter le service à chaque saisie.
const cache = new Map<string, { at: number; rate: number; date: string }>()

// Taux du jour (ou du jour de la dépense) : combien d'euros vaut une unité de la monnaie.
export default defineEventHandler(async (event) => {
  const parsed = query.safeParse(getQuery(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Monnaie invalide' })
  const { currency } = parsed.data
  if (currency === 'EUR') return { currency, rateToEur: 1, date: null }
  const today = new Date().toISOString().slice(0, 10)
  const day = parsed.data.date && parsed.data.date < today ? parsed.data.date : 'latest'
  const key = `${currency}:${day}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < 3600_000) return { currency, rateToEur: hit.rate, date: hit.date }

  const base = useRuntimeConfig(event).ratesUrl
  const unavailable = createError({
    statusCode: 502,
    statusMessage: 'Taux indisponible pour cette monnaie. Saisis-le à la main.',
  })
  if (!base) throw unavailable
  try {
    const res = await $fetch<{ date: string; rates: Record<string, number> }>(`${base}/${day}`, {
      query: { base: 'EUR', symbols: currency },
      timeout: 5000,
    })
    const perEuro = res.rates?.[currency]
    if (!perEuro || perEuro <= 0) throw unavailable
    const rate = +(1 / perEuro).toFixed(8)
    cache.set(key, { at: Date.now(), rate, date: res.date })
    return { currency, rateToEur: rate, date: res.date }
  } catch {
    throw unavailable
  }
})
