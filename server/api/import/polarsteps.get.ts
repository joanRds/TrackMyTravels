export default defineEventHandler((event) => {
  if (!POLARSTEPS_IMPORT_ENABLED) throw createError({ statusCode: 410, statusMessage: 'L’import Polarsteps est désactivé.' })
  return getImportState(getCurrentUserId(event))
})
