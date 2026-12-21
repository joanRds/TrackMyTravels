import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from '../database/schema'

let _db: ReturnType<typeof drizzle<typeof schema>> | undefined

export function useDb() {
  if (!_db) {
    const { databaseUrl } = useRuntimeConfig()
    _db = drizzle(postgres(databaseUrl, { onnotice: () => {} }), { schema })
  }
  return _db
}

export { schema }
