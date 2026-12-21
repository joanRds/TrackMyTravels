import { basename, dirname } from 'node:path'
import { and, eq, inArray } from 'drizzle-orm'
import yauzl from 'yauzl'

// Import d'un export de données Polarsteps (le .zip « user_data » demandé dans les réglages Polarsteps).
// Chaque voyage, étape et photo garde son identifiant d'origine (source_ref) : relancer l'import ne crée pas de doublon.

export interface ImportState {
  phase: 'lecture' | 'import' | 'termine' | 'erreur'
  tripsTotal: number
  tripsCreated: number
  tripsSkipped: number
  stepsCreated: number
  stepsSkipped: number
  photosTotal: number
  photosDone: number
  photosCreated: number
  photosSkipped: number
  photosFailed: number
  videosIgnored: number
  message: string | null
}

const jobs = new Map<string, ImportState>()
export const getImportState = (userId: string) => jobs.get(userId) ?? null
export const isImportRunning = (userId: string) => {
  const s = jobs.get(userId)
  return !!s && (s.phase === 'lecture' || s.phase === 'import')
}

interface PsLocation {
  name?: string
  country_code?: string
  lat?: number
  lon?: number
}
interface PsStep {
  id: number
  name?: string
  display_name?: string
  description?: string
  start_time?: number
  end_time?: number | null
  timezone_id?: string
  is_deleted?: boolean
  location?: PsLocation
}
interface PsTrip {
  id: number
  name: string
  summary?: string
  start_date?: number | null
  end_date?: number | null
  timezone_id?: string
  is_deleted?: boolean
  all_steps?: PsStep[]
}

function openZip(path: string) {
  return new Promise<yauzl.ZipFile>((resolve, reject) => {
    yauzl.open(path, { lazyEntries: true, autoClose: false }, (err, zip) => (err || !zip ? reject(err) : resolve(zip)))
  })
}

function listEntries(zip: yauzl.ZipFile) {
  return new Promise<yauzl.Entry[]>((resolve, reject) => {
    const out: yauzl.Entry[] = []
    zip.on('entry', (e: yauzl.Entry) => {
      out.push(e)
      zip.readEntry()
    })
    zip.on('end', () => resolve(out))
    zip.on('error', reject)
    zip.readEntry()
  })
}

function readEntry(zip: yauzl.ZipFile, entry: yauzl.Entry) {
  return new Promise<Buffer>((resolve, reject) => {
    zip.openReadStream(entry, (err, stream) => {
      if (err || !stream) return reject(err)
      const chunks: Buffer[] = []
      stream.on('data', (c: Buffer) => chunks.push(c))
      stream.on('end', () => resolve(Buffer.concat(chunks)))
      stream.on('error', reject)
    })
  })
}

// Date « du jour » d'un instant (secondes Unix) dans le fuseau du lieu.
function localDate(ts: number | null | undefined, tz?: string) {
  if (!ts) return null
  const d = new Date(ts * 1000)
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
  } catch {
    return d.toISOString().slice(0, 10)
  }
}

const clean = (s?: string | null) => (s && s.trim() ? s.trim() : null)

export async function importPolarsteps(userId: string, zipPath: string, state: ImportState) {
  const db = useDb()
  const zip = await openZip(zipPath)
  try {
    const entries = await listEntries(zip)
    state.videosIgnored = entries.filter((e) => /\/videos\/[^/]+$/.test(e.fileName)).length

    const tripFiles = entries.filter((e) => /^trip\/[^/]+\/trip\.json$/.test(e.fileName))
    if (!tripFiles.length) throw new Error('Ce zip ne ressemble pas à un export Polarsteps (aucun fichier trip/…/trip.json).')
    const photoEntries = entries.filter((e) => /\/photos\/[^/]+\.(jpe?g|png|webp|heic|gif|tiff?)$/i.test(e.fileName))
    state.tripsTotal = tripFiles.length
    state.photosTotal = photoEntries.length
    state.phase = 'import'

    const today = new Date().toISOString().slice(0, 10)

    for (const file of tripFiles) {
      const trip = JSON.parse((await readEntry(zip, file)).toString('utf8')) as PsTrip
      if (trip.is_deleted) continue
      const tripRef = `polarsteps:trip:${trip.id}`
      const tripDir = dirname(file.fileName)

      const [known] = await db
        .select({ id: schema.trips.id })
        .from(schema.trips)
        .where(and(eq(schema.trips.userId, userId), eq(schema.trips.sourceRef, tripRef)))
      let tripId = known?.id
      let tripIsNew = false
      if (tripId) {
        state.tripsSkipped++
      } else {
        const start = localDate(trip.start_date, trip.timezone_id)
        const end = localDate(trip.end_date, trip.timezone_id) ?? start
        const [row] = await db
          .insert(schema.trips)
          .values({
            userId,
            title: clean(trip.name) ?? 'Voyage Polarsteps',
            description: clean(trip.summary),
            status: end && end >= today ? 'planned' : 'done',
            startDate: start,
            endDate: end,
            sourceRef: tripRef,
          })
          .returning({ id: schema.trips.id })
        tripId = row!.id
        tripIsNew = true
        state.tripsCreated++
      }

      // Étapes, dans l'ordre chronologique.
      const psSteps = (trip.all_steps ?? []).filter((s) => !s.is_deleted).sort((a, b) => (a.start_time ?? 0) - (b.start_time ?? 0))
      const refs = psSteps.map((s) => `polarsteps:step:${s.id}`)
      const existing = refs.length
        ? await db
            .select({ id: schema.steps.id, ref: schema.steps.sourceRef })
            .from(schema.steps)
            .where(and(eq(schema.steps.userId, userId), inArray(schema.steps.sourceRef, refs)))
        : []
      const stepIdByPsId = new Map<number, string>()
      for (const e of existing) stepIdByPsId.set(Number(e.ref!.split(':')[2]), e.id)
      let position = 0
      for (const s of psSteps) {
        position++
        if (stepIdByPsId.has(s.id)) {
          state.stepsSkipped++
          continue
        }
        const cc = s.location?.country_code?.toUpperCase()
        const [row] = await db
          .insert(schema.steps)
          .values({
            userId,
            tripId,
            position: position - 1,
            name: clean(s.display_name) ?? clean(s.name) ?? clean(s.location?.name) ?? 'Étape',
            countryCode: cc && /^[A-Z]{2}$/.test(cc) ? cc : null,
            lat: s.location?.lat ?? null,
            lng: s.location?.lon ?? null,
            arrivalDate: localDate(s.start_time, s.timezone_id),
            departureDate: localDate(s.end_time, s.timezone_id),
            journal: clean(s.description),
            sourceRef: `polarsteps:step:${s.id}`,
          })
          .returning({ id: schema.steps.id })
        stepIdByPsId.set(s.id, row!.id)
        state.stepsCreated++
      }

      // Photos de ce voyage.
      const mine = photoEntries.filter((e) => e.fileName.startsWith(`${tripDir}/`))
      const refsPhotos = mine.map((e) => `polarsteps:photo:${trip.id}:${basename(e.fileName)}`)
      const done = new Set<string>()
      if (refsPhotos.length) {
        const rows = await db
          .select({ ref: schema.photos.sourceRef })
          .from(schema.photos)
          .where(and(eq(schema.photos.userId, userId), inArray(schema.photos.sourceRef, refsPhotos)))
        for (const r of rows) done.add(r.ref!)
      }
      let firstPhotoId: string | null = null
      for (const [i, e] of mine.entries()) {
        const ref = refsPhotos[i]!
        state.photosDone++
        if (done.has(ref)) {
          state.photosSkipped++
          continue
        }
        // Dossier de l'étape : trip/<voyage>/<lieu>_<id de l'étape>/photos/<fichier>
        const stepFolder = basename(dirname(dirname(e.fileName)))
        const stepPsId = Number(stepFolder.match(/_(\d+)$/)?.[1])
        try {
          const processed = await processPhoto(await readEntry(zip, e))
          const [p] = await db
            .insert(schema.photos)
            .values({ ...processed, userId, tripId, stepId: stepIdByPsId.get(stepPsId) ?? null, sourceRef: ref })
            .returning({ id: schema.photos.id })
          firstPhotoId ??= p!.id
          state.photosCreated++
        } catch {
          state.photosFailed++
        }
      }
      if (tripIsNew && firstPhotoId) {
        await db.update(schema.trips).set({ coverPhotoId: firstPhotoId }).where(eq(schema.trips.id, tripId))
      }
    }
    state.phase = 'termine'
  } finally {
    zip.close()
  }
}

export function startImport(userId: string, zipPath: string, cleanup: () => Promise<void>) {
  const state: ImportState = {
    phase: 'lecture', tripsTotal: 0, tripsCreated: 0, tripsSkipped: 0, stepsCreated: 0, stepsSkipped: 0,
    photosTotal: 0, photosDone: 0, photosCreated: 0, photosSkipped: 0, photosFailed: 0, videosIgnored: 0, message: null,
  }
  jobs.set(userId, state)
  importPolarsteps(userId, zipPath, state)
    .catch((e) => {
      state.phase = 'erreur'
      state.message = e instanceof Error ? e.message : 'Import interrompu.'
    })
    .finally(() => void cleanup())
}
