import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

// Toutes les données de l'app porteront un user_id vers cette table,
// pour pouvoir ajouter des comptes plus tard sans migration lourde.
// Pour l'instant, un seul utilisateur « par défaut » est créé au démarrage.
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})
