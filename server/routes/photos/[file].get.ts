import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'

// Sert les fichiers photo : /photos/<id>.webp et /photos/<id>-thumb.webp
export default defineEventHandler(async (event) => {
  const file = getRouterParam(event, 'file') ?? ''
  const match = /^([0-9a-f-]{36})(-thumb)?\.webp$/.exec(file)
  if (!match) throw createError({ statusCode: 404, statusMessage: 'Photo introuvable' })
  const path = photoPath(match[1]!, match[2] ? 'thumb' : 'large')
  const info = await stat(path).catch(() => null)
  if (!info) throw createError({ statusCode: 404, statusMessage: 'Photo introuvable' })
  setResponseHeaders(event, {
    'content-type': 'image/webp',
    'content-length': String(info.size),
    // Le nom de fichier est unique et ne change jamais : cache long.
    'cache-control': 'private, max-age=31536000, immutable',
  })
  return sendStream(event, createReadStream(path))
})
