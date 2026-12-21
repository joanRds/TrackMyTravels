import { eq } from 'drizzle-orm'
import type { StepWeather } from '../database/schema'

interface Daily {
  time: string[]
  temperature_2m_max: (number | null)[]
  temperature_2m_min: (number | null)[]
  precipitation_sum: (number | null)[]
  weather_code: (number | null)[]
}

const DAY = 86_400_000
const iso = (d: Date) => d.toISOString().slice(0, 10)
const addYears = (s: string, n: number) => {
  const d = new Date(`${s}T00:00:00Z`)
  d.setUTCFullYear(d.getUTCFullYear() + n)
  return iso(d)
}
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
const round1 = (n: number) => Math.round(n * 10) / 10

async function fetchDaily(baseUrl: string, lat: number, lng: number, from: string, to: string): Promise<Daily | null> {
  try {
    const res = await $fetch<{ daily?: Daily }>(baseUrl, {
      query: {
        latitude: lat,
        longitude: lng,
        start_date: from,
        end_date: to,
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code',
        timezone: 'auto',
      },
      timeout: 5000,
    })
    return res.daily?.time?.length ? res.daily : null
  } catch {
    return null
  }
}

function summarize(d: Daily) {
  const idx = d.time.map((_, i) => i).filter((i) => d.temperature_2m_max[i] != null && d.temperature_2m_min[i] != null)
  if (!idx.length) return null
  const codes = new Map<number, number>()
  for (const i of idx) {
    const c = d.weather_code[i]
    if (c != null) codes.set(c, (codes.get(c) ?? 0) + 1)
  }
  const code = [...codes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0
  return {
    tMin: mean(idx.map((i) => d.temperature_2m_min[i]!)),
    tMax: mean(idx.map((i) => d.temperature_2m_max[i]!)),
    rainMm: idx.reduce((s, i) => s + (d.precipitation_sum[i] ?? 0), 0),
    rainyDays: idx.filter((i) => (d.precipitation_sum[i] ?? 0) >= 1).length,
    days: idx.length,
    code,
  }
}

/**
 * Météo d'une étape. Dates passées (au moins 6 jours, délai des relevés) : relevés réels.
 * Sinon : moyenne des mêmes dates sur les trois années précédentes, présentée comme « normale de saison ».
 */
export async function fetchStepWeather(
  baseUrl: string,
  s: { lat: number | null; lng: number | null; arrivalDate: string | null; departureDate: string | null },
): Promise<StepWeather | null> {
  if (!baseUrl || s.lat == null || s.lng == null) return null
  const start = s.arrivalDate ?? s.departureDate
  let end = s.departureDate ?? s.arrivalDate
  if (!start || !end || end < start) return null
  // Séjours très longs : les 31 premiers jours suffisent pour donner une idée.
  const cap = iso(new Date(new Date(`${start}T00:00:00Z`).getTime() + 30 * DAY))
  if (end > cap) end = cap

  const lastAvailable = iso(new Date(Date.now() - 6 * DAY))
  if (end <= lastAvailable) {
    const d = await fetchDaily(baseUrl, s.lat, s.lng, start, end)
    const sum = d && summarize(d)
    if (!sum) return null
    return { kind: 'observed', ...sum, tMin: round1(sum.tMin), tMax: round1(sum.tMax), rainMm: round1(sum.rainMm), from: start, to: end }
  }

  const runs = await Promise.all(
    [1, 2, 3].map(async (n) => {
      let from = addYears(start, -n)
      let to = addYears(end, -n)
      // Si les dates restent trop récentes (voyage dans les jours qui viennent), on recule d'une année de plus.
      while (to > lastAvailable) {
        from = addYears(from, -1)
        to = addYears(to, -1)
      }
      const d = await fetchDaily(baseUrl, s.lat!, s.lng!, from, to)
      return d && summarize(d)
    }),
  )
  const ok = runs.filter((r): r is NonNullable<typeof r> => !!r)
  if (!ok.length) return null
  const code = ok.map((r) => r.code).sort((a, b) => ok.filter((x) => x.code === b).length - ok.filter((x) => x.code === a).length)[0]!
  return {
    kind: 'normal',
    tMin: round1(mean(ok.map((r) => r.tMin))),
    tMax: round1(mean(ok.map((r) => r.tMax))),
    rainMm: round1(mean(ok.map((r) => r.rainMm))),
    rainyDays: Math.round(mean(ok.map((r) => r.rainyDays))),
    days: Math.round(mean(ok.map((r) => r.days))),
    code,
    from: start,
    to: end,
  }
}

/** Recalcule et enregistre la météo d'une étape ; sans lieu ni dates, l'efface. */
export async function refreshStepWeather(event: Parameters<typeof useRuntimeConfig>[0] | undefined, stepId: string) {
  const db = useDb()
  const [step] = await db.select().from(schema.steps).where(eq(schema.steps.id, stepId))
  if (!step) return null
  const weather = await fetchStepWeather(useRuntimeConfig(event).weatherUrl, step)
  const [updated] = await db.update(schema.steps).set({ weather }).where(eq(schema.steps.id, stepId)).returning()
  return updated!
}
