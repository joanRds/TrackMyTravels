import type { ExpenseCategory } from '~~/shared/utils/currencies'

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

export interface StepWeather {
  kind: 'observed' | 'normal'
  tMin: number
  tMax: number
  rainMm: number
  rainyDays: number
  days: number
  code: number
  from: string
  to: string
}

export interface Expense {
  id: string
  tripId: string
  stepId: string | null
  label: string
  category: ExpenseCategory
  amount: number
  currency: string
  rateToEur: number
  amountEur: number
  spentOn: string | null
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
  airline: string | null
  flightNumber: string | null
  arrivalDate: string | null
  departureDate: string | null
  accommodationName: string | null
  accommodationAddress: string | null
  notes: string | null
  journal: string | null
  mood: number | null
  weather: StepWeather | null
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
  budgetEur: number | null
}

export interface TripDetail extends Trip {
  steps: Step[]
  photos: Photo[]
  expenses: Expense[]
}

export interface TripSummary extends Trip {
  stepCount: number
  stepNames: string[]
  photoCount: number
  coverFile: string | null
  countries: string[]
}

// Libellés et icônes : les mêmes servent sur la carte, dans la liste des étapes et dans les stats.
export const transports: Record<Transport, { label: string; icon: string }> = {
  plane: { label: 'En avion', icon: 'i-lucide-plane' },
  train: { label: 'En train', icon: 'i-lucide-train-front' },
  bus: { label: 'En bus', icon: 'i-lucide-bus' },
  car: { label: 'En voiture', icon: 'i-lucide-car' },
  boat: { label: 'En bateau', icon: 'i-lucide-ship' },
  bike: { label: 'À vélo', icon: 'i-lucide-bike' },
  walk: { label: 'À pied', icon: 'i-lucide-footprints' },
  other: { label: 'Autre transport', icon: 'i-lucide-route' },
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

export const moodLabels = ['Pas terrible', 'Bof', 'Bien', 'Très bien', 'Génial'] as const

// Icône d'après le code météo WMO (Open-Meteo).
export function weatherIcon(code: number) {
  if (code <= 1) return 'i-lucide-sun'
  if (code === 2) return 'i-lucide-cloud-sun'
  if (code === 3) return 'i-lucide-cloud'
  if (code === 45 || code === 48) return 'i-lucide-cloud-fog'
  if (code >= 95) return 'i-lucide-cloud-lightning'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'i-lucide-snowflake'
  return 'i-lucide-cloud-rain'
}

export function weatherSummary(w: StepWeather) {
  const temps = w.tMin === w.tMax ? `${Math.round(w.tMax)} °C` : `${Math.round(w.tMin)} à ${Math.round(w.tMax)} °C`
  const rain = w.rainyDays === 0 ? 'pas de pluie' : `pluie ${w.rainyDays} jour${w.rainyDays > 1 ? 's' : ''} sur ${w.days}`
  return `${temps}, ${rain}`
}

export const formatMoney = (n: number, currency = 'EUR') =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency, maximumFractionDigits: n % 1 === 0 ? 0 : 2 }).format(n)
