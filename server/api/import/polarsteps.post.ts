import { createWriteStream } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'

// Reçoit le .zip de l'export Polarsteps (corps brut de la requête) et lance l'import en tâche de fond.
export default defineEventHandler(async (event) => {
  if (!POLARSTEPS_IMPORT_ENABLED) throw createError({ statusCode: 410, statusMessage: 'L’import Polarsteps est désactivé.' })
  const userId = getCurrentUserId(event)
  if (isImportRunning(userId)) throw createError({ statusCode: 409, statusMessage: 'Un import est déjà en cours.' })

  const dir = await mkdtemp(join(tmpdir(), 'polarsteps-'))
  const zipPath = join(dir, 'export.zip')
  try {
    await pipeline(event.node.req, createWriteStream(zipPath))
  } catch {
    await rm(dir, { recursive: true, force: true })
    throw createError({ statusCode: 400, statusMessage: 'Envoi interrompu, réessaie.' })
  }
  startImport(userId, zipPath, () => rm(dir, { recursive: true, force: true }))
  setResponseStatus(event, 202)
  return { started: true }
})
