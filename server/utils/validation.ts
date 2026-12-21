import { z } from 'zod'

// Pas de .default() ici : ces schémas servent aussi en .partial() pour les modifications,
// les valeurs par défaut viennent de la base.

// Champs texte facultatifs : une chaîne vide devient null.
const optionalText = z
  .string()
  .trim()
  .max(5000)
  .nullish()
  .transform((v) => (v ? v : null))
const optionalDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date attendue au format AAAA-MM-JJ')
  .nullish()
  .or(z.literal(''))
  .transform((v) => (v ? v : null))

export const tripInput = z.object({
  title: z.string().trim().min(1, 'Donne un titre au voyage').max(200),
  description: optionalText,
  status: z.enum(['planned', 'done']).optional(),
  startDate: optionalDate,
  endDate: optionalDate,
  coverPhotoId: z.string().uuid().nullish(),
  budgetEur: z.number().min(0).max(1e9).nullish(),
})

export const stepInput = z.object({
  name: z.string().trim().min(1, 'Donne un nom à l’étape').max(200),
  countryCode: z
    .string()
    .regex(/^[A-Za-z]{2}$/)
    .nullish()
    .or(z.literal(''))
    .transform((v) => (v ? v.toUpperCase() : null)),
  lat: z.number().min(-90).max(90).nullish(),
  lng: z.number().min(-180).max(180).nullish(),
  transport: z.enum(['plane', 'train', 'bus', 'car', 'boat', 'bike', 'walk', 'other']).nullish(),
  airline: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{2}$/, 'Compagnie inconnue')
    .nullish()
    .or(z.literal(''))
    .transform((v) => (v ? v.toUpperCase() : null)),
  flightNumber: z
    .string()
    .trim()
    .max(12, 'Numéro de vol trop long')
    .nullish()
    .transform((v) => (v ? v.toUpperCase() : null)),
  arrivalDate: optionalDate,
  departureDate: optionalDate,
  accommodationName: optionalText,
  accommodationAddress: optionalText,
  notes: optionalText,
  journal: z
    .string()
    .trim()
    .max(20000, 'Le journal est trop long (20 000 caractères au plus)')
    .nullish()
    .transform((v) => (v ? v : null)),
  mood: z.number().int().min(1, 'L’humeur va de 1 à 5').max(5, 'L’humeur va de 1 à 5').nullish(),
})

export const expenseInput = z.object({
  label: z.string().trim().min(1, 'Décris la dépense').max(200),
  category: z.enum(['lodging', 'transport', 'food', 'activity', 'shopping', 'other']).optional(),
  amount: z.number({ error: 'Indique un montant' }).positive('Le montant doit être supérieur à zéro').max(1e9),
  currency: z
    .string()
    .regex(/^[A-Za-z]{3}$/, 'Monnaie invalide')
    .transform((v) => v.toUpperCase())
    .optional(),
  rateToEur: z.number().positive('Le taux doit être supérieur à zéro').max(1e9).optional(),
  spentOn: optionalDate,
  stepId: z.string().uuid().nullish(),
})

export const placeInput = z.object({
  name: z.string().trim().min(1, 'Donne un nom au lieu').max(200),
  kind: z.enum(['visit', 'restaurant', 'activity', 'other']).optional(),
  done: z.boolean().optional(),
  notes: optionalText,
})

export function parseBody<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body)
  if (!result.success) {
    throw createError({
      statusCode: 400,
      statusMessage: result.error.issues[0]?.message ?? 'Données invalides',
    })
  }
  return result.data
}

export function parseId(value: string | undefined): string {
  if (!value || !/^[0-9a-f-]{36}$/i.test(value)) {
    throw createError({ statusCode: 404, statusMessage: 'Introuvable' })
  }
  return value
}
