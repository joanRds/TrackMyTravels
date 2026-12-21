import { count, eq } from 'drizzle-orm'
import sharp from 'sharp'

// Données d'exemple pour une démo (DEMO_DATA=true), créées seulement si l'app n'a encore aucun voyage.
// Les photos sont des paysages dessinés à la volée, pour ne rien embarquer de lourd dans le dépôt.

function landscape(top: string, bottom: string, hills: string[]) {
  const layers = hills
    .map((c, i) => {
      const y = 360 + i * 70
      const pts = Array.from({ length: 17 }, (_, k) => `${k * 75},${y + Math.round(Math.sin(k * 0.9 + i * 2) * 40)}`).join(' ')
      return `<polygon fill="${c}" points="0,800 ${pts} 1200,800" />`
    })
    .join('')
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs><rect width="1200" height="800" fill="url(#s)"/>${layers}</svg>`,
  )
}

const photos: Record<string, Buffer> = {
  dusk: landscape('#f7a98b', '#5a3c6e', ['#2b2b48', '#1a1a33', '#0c0c1c']),
  spring: landscape('#f3c6d0', '#c77d90', ['#4f7a4a', '#355a33', '#1f3a1f']),
  fjord: landscape('#b9d6ea', '#6d9bc3', ['#476b6b', '#2f4f55', '#1b3238']),
  north: landscape('#2a2350', '#7fe6d3', ['#1b2b3a', '#122030', '#0a1520']),
}

export const DEMO_EMAIL = 'demo@trackmytravels.app'
export const DEMO_PASSWORD = 'carnet-de-demo'

// Compte de démonstration (identifiants affichés sur la page de connexion) et ses voyages d'exemple.
export async function seedDemoData() {
  const db = useDb()
  let [demo] = await db.select().from(schema.users).where(eq(schema.users.email, DEMO_EMAIL))
  if (!demo) {
    const unclaimed = await findUnclaimedUser()
    const values = { name: 'Voyageur', email: DEMO_EMAIL, passwordHash: await hashPassword(DEMO_PASSWORD), role: 'user' as const }
    ;[demo] = unclaimed
      ? await db.update(schema.users).set(values).where(eq(schema.users.id, unclaimed.id)).returning()
      : await db.insert(schema.users).values(values).returning()
  }
  const userId = demo!.id
  const [row] = await db.select({ n: count() }).from(schema.trips).where(eq(schema.trips.userId, userId))
  if ((row?.n ?? 0) > 0) return

  async function trip(
    data: { title: string; description: string; status: 'planned' | 'done'; startDate: string; endDate: string },
    steps: Array<{ name: string; countryCode: string; lat: number; lng: number; transport: 'plane' | 'train' | 'bus' | 'car' | 'boat'; arrivalDate?: string; departureDate?: string; accommodationName?: string; places?: string[]; photo?: keyof typeof photos }>,
  ) {
    const [t] = await db.insert(schema.trips).values({ ...data, userId }).returning()
    for (const [position, s] of steps.entries()) {
      const { places, photo, ...step } = s
      const [created] = await db.insert(schema.steps).values({ ...step, userId, tripId: t!.id, position }).returning()
      for (const name of places ?? []) {
        await db.insert(schema.places).values({ userId, stepId: created!.id, name, done: data.status === 'done' })
      }
      if (photo) {
        const p = await processPhoto(await sharp(photos[photo]!).jpeg().toBuffer())
        const [ph] = await db
          .insert(schema.photos)
          .values({ ...p, userId, tripId: t!.id, stepId: created!.id, caption: `${s.name}` })
          .returning()
        if (!t!.coverPhotoId) {
          await db.update(schema.trips).set({ coverPhotoId: ph!.id }).where(eq(schema.trips.id, t!.id))
          t!.coverPhotoId = ph!.id
        }
      }
    }
  }

  await trip(
    { title: 'Norvège jusqu’au cap Nord', description: 'Trois semaines vers le nord, des fjords au soleil de minuit.', status: 'done', startDate: '2024-07-05', endDate: '2024-07-26' },
    [
      { name: 'Oslo', countryCode: 'NO', lat: 59.91, lng: 10.75, transport: 'plane', accommodationName: 'Hôtel Bondeheimen' },
      { name: 'Bergen', countryCode: 'NO', lat: 60.39, lng: 5.32, transport: 'train', places: ['Bryggen', 'Mont Fløyen'], photo: 'fjord' },
      { name: 'Lofoten', countryCode: 'NO', lat: 68.2, lng: 13.6, transport: 'boat', places: ['Reine'] },
      { name: 'Cap Nord', countryCode: 'NO', lat: 71.17, lng: 25.78, transport: 'car', photo: 'north' },
      { name: 'Rovaniemi', countryCode: 'FI', lat: 66.5, lng: 25.73, transport: 'bus' },
    ],
  )
  await trip(
    { title: 'Rome et Lisbonne', description: 'Deux capitales, une semaine chacune.', status: 'done', startDate: '2025-09-02', endDate: '2025-09-15' },
    [
      { name: 'Rome', countryCode: 'IT', lat: 41.9, lng: 12.5, transport: 'plane', places: ['Colisée', 'Trastevere'], photo: 'dusk' },
      { name: 'Lisbonne', countryCode: 'PT', lat: 38.72, lng: -9.14, transport: 'plane', places: ['Alfama'] },
    ],
  )
  await trip(
    { title: 'Japon au printemps', description: 'Les cerisiers en fleur, de Tokyo à Osaka.', status: 'planned', startDate: '2027-04-02', endDate: '2027-04-16' },
    [
      { name: 'Tokyo', countryCode: 'JP', lat: 35.68, lng: 139.69, transport: 'plane', accommodationName: 'Hotel Gracery', places: ['Senso-ji', 'Shibuya'], photo: 'spring' },
      { name: 'Kyoto', countryCode: 'JP', lat: 35.01, lng: 135.77, transport: 'train', places: ['Fushimi Inari'] },
      { name: 'Nara', countryCode: 'JP', lat: 34.68, lng: 135.83, transport: 'bus' },
      { name: 'Osaka', countryCode: 'JP', lat: 34.69, lng: 135.5, transport: 'train' },
    ],
  )
  for (const code of ['FR', 'ES', 'PE', 'MA']) {
    await db.insert(schema.visitedCountries).values({ userId, countryCode: code }).onConflictDoNothing()
  }
  console.log('[demo] données d’exemple créées')
}
