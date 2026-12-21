// Relance la recherche météo d'une étape (par exemple après une panne du service).
export default defineEventHandler(async (event) => {
  const userId = await getCurrentUserId(event)
  const step = await findOwnedStep(parseId(getRouterParam(event, 'id')), userId)
  return refreshStepWeather(event, step.id)
})
