import { resolve } from 'node:path'
import { migrate } from 'drizzle-orm/postgres-js/migrator'

// Applique les migrations SQL au démarrage, puis crée l'utilisateur par défaut.
export default defineNitroPlugin(async () => {
  const db = useDb()
  const migrationsFolder = process.env.MIGRATIONS_DIR ?? resolve('server/database/migrations')
  await migrate(db, { migrationsFolder })

  const existing = await db.select().from(schema.users).limit(1)
  if (existing.length === 0) {
    await db.insert(schema.users).values({ name: 'Voyageur' })
  }
  console.log('[db] migrations appliquées')

  if (process.env.DEMO_DATA === 'true') await seedDemoData()
})
