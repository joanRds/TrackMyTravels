import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import exifr from 'exifr'
import sharp from 'sharp'

// On ne garde que des versions allégées : une grande pour l'affichage, une miniature.
const LARGE_SIZE = 2560
const THUMB_SIZE = 480

export const MAX_UPLOAD_BYTES = 40 * 1024 * 1024

export function uploadDir() {
  return resolve(useRuntimeConfig().uploadDir)
}

export function photoPath(fileName: string, variant: 'large' | 'thumb') {
  return join(uploadDir(), `${fileName}${variant === 'thumb' ? '-thumb' : ''}.webp`)
}

export interface ProcessedPhoto {
  fileName: string
  width: number
  height: number
  takenAt: Date | null
  lat: number | null
  lng: number | null
}

// Lit la date et la position GPS (si présentes), puis enregistre les deux versions en WebP.
// Les métadonnées ne sont pas recopiées dans les fichiers enregistrés.
export async function processPhoto(data: Buffer): Promise<ProcessedPhoto> {
  let takenAt: Date | null = null
  let lat: number | null = null
  let lng: number | null = null
  try {
    const exif = await exifr.parse(data, { tiff: true, exif: true, gps: true, xmp: false, icc: false, iptc: false })
    const date = exif?.DateTimeOriginal ?? exif?.CreateDate
    if (date instanceof Date && !Number.isNaN(date.getTime())) takenAt = date
    if (typeof exif?.latitude === 'number' && typeof exif?.longitude === 'number') {
      lat = Math.round(exif.latitude * 1e6) / 1e6
      lng = Math.round(exif.longitude * 1e6) / 1e6
    }
  } catch {
    // Pas de métadonnées lisibles : la photo est quand même enregistrée.
  }

  let image: ReturnType<typeof sharp>
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>
  try {
    image = sharp(data, { failOn: 'error' }).rotate()
    meta = await image.metadata()
  } catch {
    throw createError({
      statusCode: 415,
      statusMessage: 'Ce fichier n’est pas une image lisible. Formats acceptés : JPEG, PNG, WebP, AVIF, GIF, TIFF.',
    })
  }

  await mkdir(uploadDir(), { recursive: true })
  const fileName = randomUUID()
  const large = await image
    .clone()
    .resize({ width: LARGE_SIZE, height: LARGE_SIZE, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true })
  const thumb = await image
    .clone()
    .resize({ width: THUMB_SIZE, height: THUMB_SIZE, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 72 })
    .toBuffer()
  await writeFile(photoPath(fileName, 'large'), large.data)
  await writeFile(photoPath(fileName, 'thumb'), thumb)

  return {
    fileName,
    width: large.info.width ?? meta.width ?? 0,
    height: large.info.height ?? meta.height ?? 0,
    takenAt,
    lat,
    lng,
  }
}

export async function deletePhotoFiles(fileName: string) {
  await Promise.allSettled([unlink(photoPath(fileName, 'large')), unlink(photoPath(fileName, 'thumb'))])
}

interface LocatedStep {
  id: string
  lat: number | null
  lng: number | null
  arrivalDate: string | null
  departureDate: string | null
}

function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((bLat - aLat) * rad) / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLng - aLng) * rad) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

// Choisit l'étape d'une photo : d'abord la plus proche par GPS (à moins de 150 km),
// sinon celle dont les dates contiennent la date de prise de vue.
export function guessStep(steps: LocatedStep[], photo: { lat: number | null; lng: number | null; takenAt: Date | null }) {
  if (photo.lat != null && photo.lng != null) {
    let best: { id: string; d: number } | null = null
    for (const s of steps) {
      if (s.lat == null || s.lng == null) continue
      const d = distanceKm(photo.lat, photo.lng, s.lat, s.lng)
      if (!best || d < best.d) best = { id: s.id, d }
    }
    if (best && best.d <= 150) return best.id
  }
  if (photo.takenAt) {
    const day = photo.takenAt.toISOString().slice(0, 10)
    const match = steps.find((s) => {
      const start = s.arrivalDate ?? s.departureDate
      const end = s.departureDate ?? s.arrivalDate
      return start && end && start <= day && day <= end
    })
    if (match) return match.id
  }
  return null
}
