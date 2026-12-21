import { asc, count, eq, isNotNull } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const db = useDb()
  const trips = db
    .select({ userId: schema.trips.userId, n: count().as('n') })
    .from(schema.trips)
    .groupBy(schema.trips.userId)
    .as('t')
  return db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      role: schema.users.role,
      createdAt: schema.users.createdAt,
      trips: trips.n,
    })
    .from(schema.users)
    .leftJoin(trips, eq(trips.userId, schema.users.id))
    .where(isNotNull(schema.users.passwordHash))
    .orderBy(asc(schema.users.createdAt))
})
