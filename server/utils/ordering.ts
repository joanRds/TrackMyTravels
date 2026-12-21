import { and, asc, eq } from 'drizzle-orm'

// Où ranger une étape datée dans l'itinéraire : après la dernière étape dont la date d'arrivée est la même ou
// plus ancienne ; s'il n'y en a pas, juste avant la première étape plus tardive ; sinon à la fin.
// Les étapes sans date ne servent pas de repère.
export function insertIndex(steps: { arrivalDate: string | null }[], date: string) {
  let after = -1
  steps.forEach((s, i) => {
    if (s.arrivalDate && s.arrivalDate <= date) after = i
  })
  if (after >= 0) return after + 1
  const later = steps.findIndex((s) => s.arrivalDate && s.arrivalDate > date)
  return later >= 0 ? later : steps.length
}

// Place l'étape `stepId` (déjà enregistrée) au bon endroit chronologique de son voyage et renumérote les positions.
export async function placeStepByDate(tripId: string, stepId: string, date: string, onlyIfMisplaced = false) {
  const db = useDb()
  const all = await db
    .select({ id: schema.steps.id, arrivalDate: schema.steps.arrivalDate })
    .from(schema.steps)
    .where(eq(schema.steps.tripId, tripId))
    .orderBy(asc(schema.steps.position), asc(schema.steps.createdAt))
  const at = all.findIndex((s) => s.id === stepId)
  if (onlyIfMisplaced && at >= 0) {
    // Déjà à sa place : aucune étape datée avant elle n'est plus tardive, aucune après elle n'est plus tôt.
    const before = all.slice(0, at).some((s) => s.arrivalDate && s.arrivalDate > date)
    const after = all.slice(at + 1).some((s) => s.arrivalDate && s.arrivalDate < date)
    if (!before && !after) return
  }
  const others = all.filter((s) => s.id !== stepId)
  const ids = others.map((s) => s.id)
  ids.splice(insertIndex(others, date), 0, stepId)
  await db.transaction(async (tx) => {
    for (const [position, id] of ids.entries()) {
      await tx.update(schema.steps).set({ position }).where(and(eq(schema.steps.id, id), eq(schema.steps.tripId, tripId)))
    }
  })
}
