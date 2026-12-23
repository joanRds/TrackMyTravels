import {
  boolean,
  char,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  smallint,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

export const roleEnum = pgEnum('user_role', ['admin', 'user'])

// Toutes les données portent un user_id vers cette table : chaque compte ne voit que les siennes.
// email et password_hash sont vides tant que le compte du premier lancement n'est pas créé.
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  email: text('email').unique(),
  passwordHash: text('password_hash'),
  role: roleEnum('role').notNull().default('user'),
  // Incrémenté à chaque changement de mot de passe : les sessions ouvertes avant sont refusées.
  sessionVersion: integer('session_version').notNull().default(1),
  // Langue de l'interface choisie (fr ou en) ; null tant qu'elle n'a pas été choisie.
  locale: text('locale'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const authTokenKindEnum = pgEnum('auth_token_kind', ['invite', 'reset'])

// Liens d'invitation et de réinitialisation, à usage unique. On ne garde que l'empreinte SHA-256 du jeton.
export const authTokens = pgTable('auth_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  kind: authTokenKindEnum('kind').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  // Compte visé par une réinitialisation ; vide pour une invitation.
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
const userId = () =>
  uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' })

// « prévu » : voyage planifié ; « terminé » : voyage effectué (carnet de bord).
export const tripStatus = pgEnum('trip_status', ['planned', 'done'])

export const trips = pgTable(
  'trips',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    title: text('title').notNull(),
    description: text('description'),
    status: tripStatus('status').notNull().default('planned'),
    startDate: date('start_date'),
    endDate: date('end_date'),
    // Budget prévu en euros (facultatif), à comparer aux dépenses.
    budgetEur: numeric('budget_eur', { precision: 12, scale: 2, mode: 'number' }),
    coverPhotoId: uuid('cover_photo_id'),
    // Identifiant dans l'export d'origine (Polarsteps) : un nouvel import ne crée pas de doublon.
    sourceRef: text('source_ref'),
    createdAt: createdAt(),
  },
  (t) => [index('trips_user_idx').on(t.userId), uniqueIndex('trips_source_idx').on(t.userId, t.sourceRef)],
)

// Moyen de transport utilisé pour arriver à une étape (depuis l'étape précédente).
export const transportMode = pgEnum('transport_mode', [
  'plane',
  'train',
  'bus',
  'car',
  'boat',
  'bike',
  'walk',
  'other',
])

// Étape d'un voyage : une ville ou un lieu, dans l'ordre du parcours.
export const steps = pgTable(
  'steps',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    tripId: uuid('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    position: integer('position').notNull().default(0),
    name: text('name').notNull(),
    countryCode: char('country_code', { length: 2 }), // ISO 3166-1 alpha-2
    lat: doublePrecision('lat'),
    lng: doublePrecision('lng'),
    transport: transportMode('transport'),
    // Vol : code IATA de la compagnie (liste dans shared/utils/airlines.ts) et numéro de vol.
    airline: char('airline', { length: 2 }),
    flightNumber: text('flight_number'),
    arrivalDate: date('arrival_date'),
    departureDate: date('departure_date'),
    accommodationName: text('accommodation_name'),
    accommodationAddress: text('accommodation_address'),
    notes: text('notes'),
    // Journal de l'étape (texte simple) et humeur de 1 (bof) à 5 (génial).
    journal: text('journal'),
    mood: smallint('mood'),
    // Météo du lieu pendant le séjour, voir server/utils/weather.ts.
    weather: jsonb('weather').$type<StepWeather>(),
    sourceRef: text('source_ref'),
    createdAt: createdAt(),
  },
  (t) => [index('steps_trip_idx').on(t.tripId), uniqueIndex('steps_source_idx').on(t.userId, t.sourceRef)],
)

export const placeKind = pgEnum('place_kind', ['visit', 'restaurant', 'activity', 'other'])

// Lieu à voir / à faire pendant une étape, coché une fois fait.
export const places = pgTable(
  'places',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    stepId: uuid('step_id')
      .notNull()
      .references(() => steps.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    kind: placeKind('kind').notNull().default('visit'),
    done: boolean('done').notNull().default(false),
    notes: text('notes'),
    createdAt: createdAt(),
  },
  (t) => [index('places_step_idx').on(t.stepId)],
)

// Photo rattachée à un voyage, et éventuellement à une étape précise.
export const photos = pgTable(
  'photos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    tripId: uuid('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    stepId: uuid('step_id').references(() => steps.id, { onDelete: 'set null' }),
    // Nom de base des fichiers : <fileName>.webp (grande) et <fileName>-thumb.webp (miniature)
    fileName: text('file_name').notNull(),
    caption: text('caption'),
    // Position GPS lue dans les métadonnées de la photo, si présente
    lat: doublePrecision('lat'),
    lng: doublePrecision('lng'),
    width: integer('width'),
    height: integer('height'),
    takenAt: timestamp('taken_at', { withTimezone: true }),
    sourceRef: text('source_ref'),
    createdAt: createdAt(),
  },
  (t) => [index('photos_trip_idx').on(t.tripId), uniqueIndex('photos_source_idx').on(t.userId, t.sourceRef)],
)

// Pays cochés à la main (anciens voyages non saisis en détail).
// Les pays des voyages terminés sont ajoutés automatiquement à l'affichage.
export const visitedCountries = pgTable(
  'visited_countries',
  {
    userId: userId(),
    countryCode: char('country_code', { length: 2 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.countryCode] })],
)

// Pays à visiter (liste d'envies de l'onglet Explorer), avec une note libre.
export const wishlistCountries = pgTable(
  'wishlist_countries',
  {
    userId: userId(),
    countryCode: char('country_code', { length: 2 }).notNull(),
    note: text('note'),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.countryCode] })],
)

// Bases du voyageur (aéroports de départ, ville où il habite…) : elles ne comptent pas dans le « pays le plus visité ».
export const bases = pgTable('bases', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  name: text('name').notNull(),
  countryCode: char('country_code', { length: 2 }),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  createdAt: createdAt(),
})

export interface StepWeather {
  // observed : relevés réels des dates ; normal : moyenne des années précédentes (voyage à venir ou trop récent)
  kind: 'observed' | 'normal'
  tMin: number
  tMax: number
  rainMm: number
  rainyDays: number
  days: number
  // Code météo WMO du jour le plus fréquent, pour choisir l'icône.
  code: number
  from: string
  to: string
}

export const expenseCategory = pgEnum('expense_category', ['lodging', 'transport', 'food', 'activity', 'shopping', 'other'])

// Dépense d'un voyage, saisie dans sa monnaie ; amountEur est le montant converti avec rateToEur.
export const expenses = pgTable(
  'expenses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userId(),
    tripId: uuid('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    stepId: uuid('step_id').references(() => steps.id, { onDelete: 'set null' }),
    label: text('label').notNull(),
    category: expenseCategory('category').notNull().default('other'),
    amount: numeric('amount', { precision: 12, scale: 2, mode: 'number' }).notNull(),
    currency: char('currency', { length: 3 }).notNull().default('EUR'),
    // 1 unité de la monnaie = rateToEur euros
    rateToEur: numeric('rate_to_eur', { precision: 18, scale: 8, mode: 'number' }).notNull().default(1),
    amountEur: numeric('amount_eur', { precision: 12, scale: 2, mode: 'number' }).notNull(),
    spentOn: date('spent_on'),
    createdAt: createdAt(),
  },
  (t) => [index('expenses_trip_idx').on(t.tripId)],
)
