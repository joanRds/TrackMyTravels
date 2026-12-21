export type Transport = 'plane' | 'train' | 'bus' | 'car' | 'boat' | 'bike' | 'walk' | 'other'
export type PlaceKind = 'visit' | 'restaurant' | 'activity' | 'other'

export interface Place {
  id: string
  stepId: string
  name: string
  kind: PlaceKind
  done: boolean
  notes: string | null
}

export interface Step {
  id: string
  tripId: string
  position: number
  name: string
  countryCode: string | null
  lat: number | null
  lng: number | null
  transport: Transport | null
  arrivalDate: string | null
  departureDate: string | null
  accommodationName: string | null
  accommodationAddress: string | null
  notes: string | null
  places: Place[]
}

export interface Photo {
  id: string
  tripId: string
  stepId: string | null
  fileName: string
  caption: string | null
  width: number | null
  height: number | null
  takenAt: string | null
  lat: number | null
  lng: number | null
}

export const photoUrl = (p: { fileName: string }, variant: 'large' | 'thumb' = 'thumb') =>
  `/photos/${p.fileName}${variant === 'thumb' ? '-thumb' : ''}.webp`

export interface Trip {
  id: string
  title: string
  description: string | null
  status: 'planned' | 'done'
  startDate: string | null
  endDate: string | null
  coverPhotoId: string | null
}

export interface TripDetail extends Trip {
  steps: Step[]
  photos: Photo[]
}

export interface TripSummary extends Trip {
  stepCount: number
  stepNames: string[]
  photoCount: number
  coverFile: string | null
  countries: string[]
}

// Libellés et tracés : le même motif de pointillés sert sur la carte et dans la liste des étapes.
export const transports: Record<Transport, { label: string; dash: number[]; icon: string }> = {
  plane: { label: 'En avion', dash: [3, 2.5], icon: 'i-lucide-plane' },
  train: { label: 'En train', dash: [1], icon: 'i-lucide-train-front' },
  bus: { label: 'En bus', dash: [1.2, 1.4], icon: 'i-lucide-bus' },
  car: { label: 'En voiture', dash: [6, 1.5], icon: 'i-lucide-car' },
  boat: { label: 'En bateau', dash: [0.4, 1.6], icon: 'i-lucide-ship' },
  bike: { label: 'À vélo', dash: [2, 1, 0.5, 1], icon: 'i-lucide-bike' },
  walk: { label: 'À pied', dash: [0.2, 1.2], icon: 'i-lucide-footprints' },
  other: { label: 'Autre transport', dash: [4, 1, 1, 1], icon: 'i-lucide-route' },
}

export const placeKinds: Record<PlaceKind, string> = {
  visit: 'À visiter',
  restaurant: 'Restaurant',
  activity: 'Activité',
  other: 'Autre',
}

const dayFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayMonthFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' })

export function formatDate(d: string | null) {
  return d ? dayFmt.format(new Date(`${d}T00:00:00Z`)) : ''
}

// « du 2 au 14 avril 2027 », « à partir du 2 avril 2027 », ou rien.
export function formatRange(start: string | null, end: string | null) {
  if (start && end) {
    const s = new Date(`${start}T00:00:00Z`)
    const e = new Date(`${end}T00:00:00Z`)
    if (start === end) return `le ${dayFmt.format(s)}`
    if (s.getUTCFullYear() === e.getUTCFullYear()) return `du ${dayMonthFmt.format(s)} au ${dayFmt.format(e)}`
    return `du ${dayFmt.format(s)} au ${dayFmt.format(e)}`
  }
  if (start) return `à partir du ${dayFmt.format(new Date(`${start}T00:00:00Z`))}`
  if (end) return `jusqu’au ${dayFmt.format(new Date(`${end}T00:00:00Z`))}`
  return ''
}

// Message d'erreur lisible depuis une réponse de l'API.
export function apiError(e: unknown, fallback: string) {
  const msg = (e as { data?: { statusMessage?: string } })?.data?.statusMessage
  return msg ?? fallback
}

const dateTimeFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
// Les dates des photos sont l'heure locale de l'appareil, enregistrée telle quelle.
export function formatPhotoDate(d: string | null) {
  return d ? dateTimeFmt.format(new Date(d)) : ''
}
