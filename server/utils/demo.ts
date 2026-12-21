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
    data: { title: string; description: string; status: 'planned' | 'done'; startDate: string; endDate: string; budgetEur?: number },
    steps: Array<{ name: string; countryCode: string; lat: number; lng: number; transport: 'plane' | 'train' | 'bus' | 'car' | 'boat'; airline?: string; flightNumber?: string; arrivalDate?: string; departureDate?: string; accommodationName?: string; places?: string[]; photo?: keyof typeof photos; journal?: string; mood?: number }>,
    costs: Array<{ label: string; category: 'lodging' | 'transport' | 'food' | 'activity' | 'shopping' | 'other'; amount: number; currency?: string; perEuro?: number; step?: string; on?: string }> = [],
  ) {
    const [t] = await db.insert(schema.trips).values({ ...data, userId }).returning()
    const stepIds = new Map<string, string>()
    for (const [position, s] of steps.entries()) {
      const { places, photo, ...step } = s
      const [created] = await db.insert(schema.steps).values({ ...step, userId, tripId: t!.id, position }).returning()
      stepIds.set(s.name, created!.id)
      weatherQueue.push(created!.id)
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
    for (const c of costs) {
      const rateToEur = c.perEuro ? +(1 / c.perEuro).toFixed(8) : 1
      await db.insert(schema.expenses).values({
        userId,
        tripId: t!.id,
        stepId: c.step ? stepIds.get(c.step) : null,
        label: c.label,
        category: c.category,
        amount: c.amount,
        currency: c.currency ?? 'EUR',
        rateToEur,
        amountEur: Math.round(c.amount * rateToEur * 100) / 100,
        spentOn: c.on ?? null,
      })
    }
  }
  const weatherQueue: string[] = []

  await trip(
    { title: 'Norvège jusqu’au cap Nord', description: 'Trois semaines vers le nord, des fjords au soleil de minuit.', status: 'done', startDate: '2024-07-05', endDate: '2024-07-26', budgetEur: 2400 },
    [
      { name: 'Oslo', countryCode: 'NO', lat: 59.91, lng: 10.75, transport: 'plane', airline: 'SK', flightNumber: 'SK562', arrivalDate: '2024-07-05', departureDate: '2024-07-07', accommodationName: 'Hôtel Bondeheimen', mood: 3, journal: 'Arrivée tard, balade au bord du fjord et premier vrai repas norvégien. Tout est cher, on prend vite le pli.' },
      { name: 'Bergen', countryCode: 'NO', lat: 60.39, lng: 5.32, transport: 'train', arrivalDate: '2024-07-07', departureDate: '2024-07-10', places: ['Bryggen', 'Mont Fløyen'], photo: 'fjord', mood: 4, journal: 'Sept heures de train magnifiques entre montagnes et lacs.\nIl a plu presque tout le séjour, mais la vue depuis le Fløyen valait largement le détour.\nDîner de poisson sur le port, le meilleur du voyage.' },
      { name: 'Lofoten', countryCode: 'NO', lat: 68.2, lng: 13.6, transport: 'boat', arrivalDate: '2024-07-12', departureDate: '2024-07-16', places: ['Reine'], mood: 5, journal: 'Le soleil ne se couche jamais : on a marché jusqu’à une heure du matin sans s’en rendre compte.' },
      { name: 'Cap Nord', countryCode: 'NO', lat: 71.17, lng: 25.78, transport: 'car', arrivalDate: '2024-07-18', departureDate: '2024-07-19', photo: 'north', mood: 4 },
      { name: 'Rovaniemi', countryCode: 'FI', lat: 66.5, lng: 25.73, transport: 'bus', arrivalDate: '2024-07-21', departureDate: '2024-07-23' },
    ],
    [
      { label: 'Vols Paris - Oslo', category: 'transport', amount: 238, on: '2024-06-01' },
      { label: 'Hôtel Bondeheimen', category: 'lodging', amount: 1450, currency: 'NOK', perEuro: 11.6, step: 'Oslo', on: '2024-07-05' },
      { label: 'Train Oslo - Bergen', category: 'transport', amount: 899, currency: 'NOK', perEuro: 11.6, step: 'Bergen', on: '2024-07-07' },
      { label: 'Dîner de poisson sur le port', category: 'food', amount: 1180, currency: 'NOK', perEuro: 11.6, step: 'Bergen', on: '2024-07-09' },
      { label: 'Ferry vers les Lofoten', category: 'transport', amount: 640, currency: 'NOK', perEuro: 11.6, step: 'Lofoten', on: '2024-07-12' },
      { label: 'Location de voiture, 1 semaine', category: 'transport', amount: 520, step: 'Cap Nord', on: '2024-07-17' },
      { label: 'Courses pour le pique-nique', category: 'shopping', amount: 74.5, step: 'Lofoten', on: '2024-07-13' },
      { label: 'Cabane à Reine', category: 'lodging', amount: 390, step: 'Lofoten', on: '2024-07-12' },
    ],
  )
  await trip(
    { title: 'Rome et Lisbonne', description: 'Deux capitales, une semaine chacune.', status: 'done', startDate: '2025-09-02', endDate: '2025-09-15', budgetEur: 1500 },
    [
      { name: 'Rome', countryCode: 'IT', lat: 41.9, lng: 12.5, transport: 'plane', airline: 'AZ', flightNumber: 'AZ331', arrivalDate: '2025-09-02', departureDate: '2025-09-08', places: ['Colisée', 'Trastevere'], photo: 'dusk', mood: 5, journal: 'Pasta cacio e pepe tous les soirs, glaces à chaque coin de rue. Le Colisée au coucher du soleil, sans la foule.' },
      { name: 'Lisbonne', countryCode: 'PT', lat: 38.72, lng: -9.14, transport: 'plane', airline: 'TP', flightNumber: 'TP837', arrivalDate: '2025-09-08', departureDate: '2025-09-15', places: ['Alfama'], mood: 4 },
    ],
    [
      { label: 'Vols Paris - Rome', category: 'transport', amount: 142, on: '2025-07-20' },
      { label: 'Appartement à Trastevere', category: 'lodging', amount: 640, step: 'Rome', on: '2025-09-02' },
      { label: 'Visites et musées', category: 'activity', amount: 96, step: 'Rome', on: '2025-09-04' },
      { label: 'Vol Rome - Lisbonne', category: 'transport', amount: 118, step: 'Lisbonne', on: '2025-09-08' },
      { label: 'Pastéis de nata et dîners', category: 'food', amount: 215, step: 'Lisbonne', on: '2025-09-12' },
    ],
  )
  await trip(
    { title: 'Japon au printemps', description: 'Les cerisiers en fleur, de Tokyo à Osaka.', status: 'planned', startDate: '2027-04-02', endDate: '2027-04-16', budgetEur: 3500 },
    [
      { name: 'Tokyo', countryCode: 'JP', lat: 35.68, lng: 139.69, transport: 'plane', arrivalDate: '2027-04-02', departureDate: '2027-04-06', accommodationName: 'Hotel Gracery', places: ['Senso-ji', 'Shibuya'], photo: 'spring' },
      { name: 'Kyoto', countryCode: 'JP', lat: 35.01, lng: 135.77, transport: 'train', arrivalDate: '2027-04-06', departureDate: '2027-04-10', places: ['Fushimi Inari'] },
      { name: 'Nara', countryCode: 'JP', lat: 34.68, lng: 135.83, transport: 'bus', arrivalDate: '2027-04-10', departureDate: '2027-04-11' },
      { name: 'Osaka', countryCode: 'JP', lat: 34.69, lng: 135.5, transport: 'train', arrivalDate: '2027-04-11', departureDate: '2027-04-16' },
    ],
    [
      { label: 'Vols Paris - Tokyo', category: 'transport', amount: 780 },
      { label: 'Hotel Gracery, 4 nuits', category: 'lodging', amount: 96000, currency: 'JPY', perEuro: 162.4, step: 'Tokyo' },
      { label: 'Japan Rail Pass', category: 'transport', amount: 50000, currency: 'JPY', perEuro: 162.4 },
    ],
  )
  // Météo des étapes en arrière-plan : le démarrage n'attend pas le service.
  void Promise.allSettled(weatherQueue.map((id) => refreshStepWeather(undefined, id)))
  for (const code of ['FR', 'ES', 'PE', 'MA']) {
    await db.insert(schema.visitedCountries).values({ userId, countryCode: code }).onConflictDoNothing()
  }
  console.log('[demo] données d’exemple créées')
}
