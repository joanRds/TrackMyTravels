import { z } from 'zod'

const querySchema = z.object({
  q: z.string().trim().min(2).max(120),
})

const LIMIT = 8

export default defineEventHandler(async (event) => {
  const parsed = querySchema.safeParse(getQuery(event))
  if (!parsed.success) return []
  const { q } = parsed.data
  const local = searchLocalPlaces(q, LIMIT)
  // Les grandes villes suffisent souvent ; sinon on complète avec OpenStreetMap.
  if (local.length >= 5 && local.slice(0, 3).some((p) => foldText(p.name).startsWith(foldText(q)))) {
    return local.slice(0, 6)
  }
  const online = await searchOnlinePlaces(q, 6, useRuntimeConfig(event).photonUrl)
  return mergePlaces(local.slice(0, 4), online, LIMIT)
})
