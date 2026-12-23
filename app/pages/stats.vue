<script setup lang="ts">
import 'flag-icons/css/flag-icons.min.css'
import { continentName } from '~/composables/useCountries'
import { formatDate, transports, type Transport } from '~/composables/useTravel'

const { t } = useI18n()
useHead(() => ({ title: `${t('stats.title')} · TrackMyTravels` }))

interface Stats {
  countries: string[]
  tripsPerCountry: Record<string, number>
  mostVisitedCountry: { code: string; trips: number } | null
  trips: { done: number; planned: number }
  tripsPerYear: { year: string; trips: number }[]
  tripWithMostCountries: { id: string; title: string; countries: number } | null
  longestTrip: { id: string; title: string; days: number } | null
  totalDays: number
  totalKm: number
  earthLaps: number
  distanceByTransport: { mode: Transport | 'unknown'; km: number; legs: number }[]
  airlines: { code: string; name: string; flights: number; km: number }[]
  places: number
  photos: number
  extremes: {
    north: { name: string; lat: number; countryCode: string | null } | null
    south: { name: string; lat: number; countryCode: string | null } | null
  }
  nextTrip: { id: string; title: string; startDate: string; daysUntil: number } | null
}

const { data: stats } = await useFetch<Stats>('/api/stats')
const { data: shapes } = useCountryShapes()

// Bilan annuel : année choisie (la plus récente par défaut), image ouverte depuis le bandeau ou une colonne du graphique.
const wrappedOpen = ref(false)
const wrappedYear = ref('')
const yearsWithTrips = computed(() => (stats.value?.tripsPerYear ?? []).map((y) => y.year))
watchEffect(() => {
  if (!wrappedYear.value) wrappedYear.value = yearsWithTrips.value[yearsWithTrips.value.length - 1] ?? ''
})
function openWrapped(year?: string) {
  if (year) wrappedYear.value = year
  wrappedOpen.value = true
}

// Pays reconnus par l'ONU (193 membres + 2 observateurs), base du pourcentage.
const WORLD_COUNTRIES = 195

const index = computed(() => {
  const m = new Map<string, { name: string; continent: string }>()
  for (const f of shapes.value?.features ?? []) m.set(f.properties.code, f.properties)
  return m
})
const nameOf = (code: string) => countryName(code, index.value.get(code)?.name)
const fmt = (n: number) => numFmt().format(n)
const fmt1 = (n: number) => numFmt({ maximumFractionDigits: 1 }).format(n)

const worldShare = computed(() =>
  Math.min(100, Math.round(((stats.value?.countries.length ?? 0) / WORLD_COUNTRIES) * 1000) / 10),
)

const countriesSorted = computed(() =>
  [...(stats.value?.countries ?? [])].sort((a, b) => localeSort(nameOf(a), nameOf(b))),
)

// Continents : pays visités sur le nombre de pays de la carte pour chaque continent.
const continents = computed(() => {
  const total = new Map<string, number>()
  const seen = new Set<string>()
  for (const [code, p] of index.value) {
    if (seen.has(code) || p.continent === 'Seven seas (open ocean)') continue
    seen.add(code)
    total.set(p.continent, (total.get(p.continent) ?? 0) + 1)
  }
  const visited = new Map<string, number>()
  for (const code of stats.value?.countries ?? []) {
    const c = index.value.get(code)?.continent
    if (c) visited.set(c, (visited.get(c) ?? 0) + 1)
  }
  return [...total.entries()]
    .filter(([c]) => c !== 'Antarctica' || visited.has(c))
    .map(([c, n]) => ({ name: continentName(c), visited: visited.get(c) ?? 0, total: n }))
    .sort((a, b) => b.visited / b.total - a.visited / a.total || localeSort(a.name, b.name))
})
const continentsVisited = computed(() => continents.value.filter((c) => c.visited > 0).length)

// Années continues, même sans voyage, pour garder une échelle de temps honnête.
const years = computed(() => {
  const list = stats.value?.tripsPerYear ?? []
  if (!list.length) return []
  const byYear = new Map(list.map((y) => [Number(y.year), y.trips]))
  const first = Number(list[0]!.year)
  const last = Number(list[list.length - 1]!.year)
  return Array.from({ length: last - first + 1 }, (_, i) => ({ year: String(first + i), trips: byYear.get(first + i) ?? 0 }))
})
const maxYear = computed(() => Math.max(1, ...(stats.value?.tripsPerYear ?? []).map((y) => y.trips)))
const maxKm = computed(() => Math.max(1, ...(stats.value?.distanceByTransport ?? []).map((r) => r.km)))
const maxFlights = computed(() => Math.max(1, ...(stats.value?.airlines ?? []).map((a) => a.flights)))
const transportLabel = (mode: string) => (mode in transports ? transports[mode as Transport].label : t('transport.unknown'))
const transportIcon = (mode: string) => (mode in transports ? transports[mode as Transport].icon : 'i-lucide-route')
</script>

<template>
  <main v-if="stats" class="stats">
    <h1>{{ t('stats.title') }}</h1>

    <section v-if="yearsWithTrips.length" class="wrapped" :aria-label="t('wrapped.title')">
      <div>
        <h2>{{ t('wrapped.title') }}</h2>
        <p>{{ t('wrapped.bandDesc') }}</p>
      </div>
      <div class="wrapped-actions">
        <USelect v-model="wrappedYear" :items="[...yearsWithTrips].reverse()" :aria-label="t('wrapped.year')" class="w-28" />
        <UButton icon="i-lucide-sparkles" :label="t('wrapped.open')" @click="openWrapped()" />
      </div>
    </section>

    <!-- Bandeau : le chiffre principal et les compteurs -->
    <section class="band" :aria-label="t('stats.key')">
      <div class="hero">
        <p class="hero-value">{{ fmt(stats.countries.length) }}</p>
        <p class="hero-label">{{ t('stats.countriesVisited', { n: stats.countries.length }, stats.countries.length) }}</p>
        <div class="meter" role="meter" :aria-valuenow="worldShare" aria-valuemin="0" aria-valuemax="100" :aria-label="t('stats.worldAria', { pct: fmt1(worldShare) })">
          <span :style="{ width: `${worldShare}%` }" />
        </div>
        <p class="hero-note">{{ t('stats.worldPct', { pct: fmt1(worldShare), world: WORLD_COUNTRIES, continents: t('stats.continentsN', { n: continentsVisited }, continentsVisited) }) }}</p>
      </div>

      <dl class="tiles">
        <div class="tile">
          <dt>{{ t('stats.tripsDone') }}</dt>
          <dd>{{ fmt(stats.trips.done) }}</dd>
          <p v-if="stats.trips.planned">{{ t('stats.planningN', { n: stats.trips.planned }) }}</p>
        </div>
        <div class="tile">
          <dt>{{ t('stats.days') }}</dt>
          <dd>{{ fmt(stats.totalDays) }}</dd>
        </div>
        <div class="tile">
          <dt>{{ t('stats.distance') }}</dt>
          <dd>{{ t('units.km', { n: fmt(stats.totalKm) }) }}</dd>
          <p>{{ t('stats.laps', { n: fmt1(stats.earthLaps) }) }}</p>
        </div>
        <div class="tile">
          <dt>{{ t('stats.places') }}</dt>
          <dd>{{ fmt(stats.places) }}</dd>
          <p>{{ t('stats.differentSteps') }}</p>
        </div>
        <div class="tile">
          <dt>{{ t('stats.photos') }}</dt>
          <dd>{{ fmt(stats.photos) }}</dd>
        </div>
      </dl>
    </section>

    <NuxtLink v-if="stats.nextTrip" :to="`/trips/${stats.nextTrip.id}`" class="next">
      <span class="next-days">{{ stats.nextTrip.daysUntil === 0 ? t('stats.today') : `${t('stats.dPrefix')}${fmt(stats.nextTrip.daysUntil)}` }}</span>
      <span>
        {{ t('stats.nextTrip') }} <strong>{{ stats.nextTrip.title }}</strong>{{ t('stats.on', { date: formatDate(stats.nextTrip.startDate) }) }}
      </span>
    </NuxtLink>

    <div class="grid">
      <section class="panel">
        <h2>{{ t('stats.perYear') }}</h2>
        <p v-if="!stats.tripsPerYear.length" class="empty">{{ t('stats.perYearEmpty') }}</p>
        <div v-else class="columns" role="list">
          <component
            :is="y.trips ? 'button' : 'div'"
            v-for="y in years"
            :key="y.year"
            class="col"
            :class="{ 'col--link': y.trips }"
            role="listitem"
            :aria-label="t('stats.yearAria', { year: y.year, n: t('stats.trips', { n: y.trips }, y.trips) }) + (y.trips ? ` · ${t('wrapped.open')}` : '')"
            :title="y.trips ? t('wrapped.open') : undefined"
            :type="y.trips ? 'button' : undefined"
            :tabindex="y.trips ? undefined : 0"
            @click="y.trips && openWrapped(y.year)"
          >
            <span class="col-value">{{ y.trips }}</span>
            <span class="col-bar" :style="{ height: `${(y.trips / maxYear) * 100}%` }" />
            <span class="col-label">{{ y.year }}</span>
          </component>
        </div>
      </section>

      <section class="panel">
        <h2>{{ t('stats.byTransport') }}</h2>
        <p v-if="!stats.distanceByTransport.length" class="empty">
          {{ t('stats.byTransportEmpty') }}
        </p>
        <ul v-else class="bars">
          <li v-for="row in stats.distanceByTransport" :key="row.mode">
            <NuxtLink :to="{ path: '/', query: { transport: row.mode } }" class="bar-link" :title="t('stats.seeOnMap', { journeys: t('stats.journeys', { n: row.legs }, row.legs) })">
              <span class="bar-name">
                <UIcon :name="transportIcon(row.mode)" class="bar-icon" aria-hidden="true" />
                {{ transportLabel(row.mode) }}
              </span>
              <span class="bar-track"><span class="bar bar--glow" :style="{ width: `${Math.max(1, (row.km / maxKm) * 100)}%` }" /></span>
              <span class="bar-value">{{ t('units.km', { n: fmt(row.km) }) }}</span>
            </NuxtLink>
          </li>
        </ul>
        <p v-if="stats.distanceByTransport.length" class="note">{{ t('stats.tapHint') }}</p>
        <p class="note">
          {{ t('stats.note') }}
        </p>
      </section>

      <section v-if="stats.airlines.length" class="panel">
        <h2>{{ t('stats.airlines') }}</h2>
        <ul class="bars">
          <li v-for="a in stats.airlines" :key="a.code" :title="t('stats.kmCrow', { km: fmt(a.km) })">
            <span class="bar-name">
              <UIcon name="i-lucide-plane" class="bar-icon" aria-hidden="true" />
              {{ a.name }}
            </span>
            <span class="bar-track"><span class="bar bar--glow" :style="{ width: `${Math.max(1, (a.flights / maxFlights) * 100)}%` }" /></span>
            <span class="bar-value">{{ t('stats.flights', { n: fmt(a.flights) }, a.flights) }}</span>
          </li>
        </ul>
      </section>

      <section class="panel">
        <h2>{{ t('stats.continents') }}</h2>
        <ul class="bars">
          <li v-for="c in continents" :key="c.name">
            <span class="bar-name">{{ c.name }}</span>
            <span class="bar-track bar-track--meter"><span class="bar" :style="{ width: `${(c.visited / c.total) * 100}%` }" /></span>
            <span class="bar-value">{{ t('stats.outOf', { a: c.visited, b: c.total }) }}</span>
          </li>
        </ul>
      </section>

      <section class="panel">
        <h2>{{ t('stats.records') }}</h2>
        <dl class="records">
          <div v-if="stats.tripWithMostCountries">
            <dt>{{ t('stats.mostCountries') }}</dt>
            <dd>
              <NuxtLink :to="`/trips/${stats.tripWithMostCountries.id}`">{{ stats.tripWithMostCountries.title }}</NuxtLink>,
              {{ t('stats.countriesN', { n: stats.tripWithMostCountries.countries }, stats.tripWithMostCountries.countries) }}
            </dd>
          </div>
          <div v-if="stats.longestTrip">
            <dt>{{ t('stats.longest') }}</dt>
            <dd>
              <NuxtLink :to="`/trips/${stats.longestTrip.id}`">{{ stats.longestTrip.title }}</NuxtLink>,
              {{ t('stats.daysN', { n: fmt(stats.longestTrip.days) }, stats.longestTrip.days) }}
            </dd>
          </div>
          <div v-if="stats.mostVisitedCountry">
            <dt>{{ t('stats.mostVisited') }}</dt>
            <dd>
              <span :class="`fi fi-${stats.mostVisitedCountry.code.toLowerCase()}`" aria-hidden="true" />
              {{ t('stats.mostVisitedValue', { name: nameOf(stats.mostVisitedCountry.code), n: stats.mostVisitedCountry.trips }, stats.mostVisitedCountry.trips) }}
            </dd>
          </div>
          <div v-if="stats.extremes.north">
            <dt>{{ t('stats.north') }}</dt>
            <dd>{{ stats.extremes.north.name }}, {{ fmt1(stats.extremes.north.lat) }}° N</dd>
          </div>
          <div v-if="stats.extremes.south && stats.extremes.south.name !== stats.extremes.north?.name">
            <dt>{{ t('stats.south') }}</dt>
            <dd>
              {{ stats.extremes.south.name }},
              {{ fmt1(Math.abs(stats.extremes.south.lat)) }}° {{ stats.extremes.south.lat >= 0 ? 'N' : 'S' }}
            </dd>
          </div>
        </dl>
        <p v-if="!stats.tripWithMostCountries && !stats.longestTrip" class="empty">
          {{ t('stats.recordsEmpty') }}
        </p>
      </section>

      <section class="panel panel--wide">
        <h2>{{ t('stats.myCountries') }}</h2>
        <p v-if="!countriesSorted.length" class="empty">
          <i18n-t keypath="stats.myCountriesEmpty" tag="span"><template #link><NuxtLink to="/">{{ t('stats.yourAtlas') }}</NuxtLink></template></i18n-t>
        </p>
        <ul v-else class="flags">
          <li v-for="code in countriesSorted" :key="code">
            <span :class="`fi fi-${code.toLowerCase()}`" aria-hidden="true" />
            <span>{{ nameOf(code) }}</span>
          </li>
        </ul>
      </section>
    </div>
    <YearRecap v-model:open="wrappedOpen" v-model:year="wrappedYear" :years="yearsWithTrips" :shapes="shapes" />
  </main>
</template>

<style scoped>
.stats { width: 100%; max-width: 72rem; margin: 0 auto; padding: 1.5rem 1.5rem 4rem; }
h1 { font-size: var(--step-4); font-variation-settings: 'wdth' 80; font-weight: 700; letter-spacing: -0.02em; margin-bottom: 2rem; }
h2 { font-size: var(--step-1); margin-bottom: 1.25rem; }
.empty { color: var(--mist); margin: 0; }

/* Bilan annuel */
.wrapped { display: flex; align-items: center; justify-content: space-between; gap: 1rem 1.5rem; flex-wrap: wrap; margin: -0.5rem 0 2rem; padding: 1rem 1.25rem; background: var(--ocean); border: 1px solid var(--shoal); border-radius: 10px; }
.wrapped h2 { margin: 0 0 0.15rem; }
.wrapped p { margin: 0; color: var(--mist); font-size: var(--step--1); }
.wrapped-actions { display: flex; gap: 0.5rem; align-items: center; }

/* Bandeau */
.band { display: grid; grid-template-columns: minmax(16rem, 1fr) 2fr; gap: 2rem; align-items: end; padding-bottom: 2rem; border-bottom: 1px solid var(--shoal); }
.hero-value {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: clamp(4.5rem, 10vw, 7.5rem);
  line-height: 0.85;
  letter-spacing: -0.04em;
  color: var(--sand);
}
.hero-label { margin: 0.4rem 0 1rem; font-family: var(--font-display); font-size: var(--step-2); }
.meter { height: 8px; border-radius: 999px; background: var(--shoal); overflow: hidden; max-width: 22rem; }
.meter span { display: block; height: 100%; background: var(--sand); border-radius: 999px; }
.hero-note { margin: 0.5rem 0 0; color: var(--mist); }

.tiles { margin: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.5rem 1.25rem; }
.tile { border-left: 1px solid var(--shoal); padding-left: 1rem; }
.tile dt { color: var(--mist); font-size: var(--step--1); }
.tile dd { margin: 0.15rem 0 0; font-family: var(--font-display); font-weight: 600; font-size: var(--step-3); line-height: 1.1; }
.tile p { margin: 0.25rem 0 0; color: var(--mist); font-size: var(--step--1); }

/* Prochain départ */
.next {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  margin: 2rem 0;
  padding: 1rem 1.25rem;
  border: 1px solid var(--glow);
  border-radius: 10px;
  color: var(--ink);
  text-decoration: none;
  box-shadow: 0 0 24px rgb(127 230 211 / 0.12);
}
.next-days { font-family: var(--font-display); font-weight: 700; font-size: var(--step-3); color: var(--glow); white-space: nowrap; }
.next:hover { background: rgb(127 230 211 / 0.05); }

/* Grille */
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.25rem; margin-top: 2rem; }
.next + .grid { margin-top: 0; }
.panel { background: var(--ocean); border-radius: 10px; padding: 1.25rem 1.5rem 1.5rem; }
.panel--wide { grid-column: 1 / -1; }

/* Colonnes : voyages par année */
.columns { display: flex; align-items: flex-end; gap: 0.75rem; height: 11rem; padding-top: 1.5rem; border-bottom: 1px solid var(--shoal); }
.col { flex: 1; max-width: 3rem; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; position: relative; }
.col-bar { width: 100%; max-width: 24px; background: var(--sand); border-radius: 4px 4px 0 0; min-height: 2px; }
.col-value { font-size: var(--step--1); margin-bottom: 0.3rem; font-variant-numeric: tabular-nums; }
.col-label { position: absolute; bottom: -1.6rem; color: var(--mist); font-size: var(--step--1); font-variant-numeric: tabular-nums; }
.col { background: none; border: 0; padding: 0; font: inherit; color: inherit; }
.col--link { cursor: pointer; }
.col:hover .col-bar, .col:focus-visible .col-bar { background: #f3e2bb; }
.panel:has(.columns) { padding-bottom: 2.5rem; }

/* Barres horizontales */
.bars { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.7rem; }
.bars li, .bar-link { display: grid; grid-template-columns: 9.5rem 1fr 5.5rem; align-items: center; gap: 0.75rem; }
.bars li:has(> .bar-link) { display: block; }
.bar-link { color: inherit; text-decoration: none; border-radius: 6px; margin: -0.25rem -0.4rem; padding: 0.25rem 0.4rem; }
.bar-link:hover, .bar-link:focus-visible { background: rgb(127 230 211 / 0.07); }
.bar-link:hover .bar-name { text-decoration: underline; text-decoration-color: var(--glow); text-underline-offset: 4px; }
.note { color: var(--mist); font-size: var(--step--1); margin: 1rem 0 0; max-width: 60ch; }
.bar-name { display: flex; align-items: center; gap: 0.5rem; }
.bar-icon { color: var(--gold); width: 1.1rem; height: 1.1rem; flex: none; filter: drop-shadow(0 0 3px rgb(255 209 102 / 0.5)); }
.bar-track { height: 12px; display: block; }
.bar-track--meter { background: var(--shoal); border-radius: 4px; overflow: hidden; }
.bar { display: block; height: 100%; background: var(--sand); border-radius: 0 4px 4px 0; }
.bar--glow { background: var(--glow); }
.bar-value { text-align: right; font-variant-numeric: tabular-nums; color: var(--ink); font-size: var(--step--1); }

/* Records */
.records { margin: 0; display: flex; flex-direction: column; gap: 1rem; }
.records dt { color: var(--mist); font-size: var(--step--1); }
.records dd { margin: 0.15rem 0 0; font-size: var(--step-1); }
.records a { color: var(--ink); text-decoration-color: var(--glow); text-underline-offset: 4px; }

/* Drapeaux */
.flags { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); gap: 0.6rem 1.25rem; }
.flags li { display: flex; align-items: center; gap: 0.6rem; }
.fi { width: 1.6em; line-height: 1.2em; border-radius: 2px; box-shadow: 0 0 0 1px rgb(241 233 216 / 0.15); flex: none; }

@media (max-width: 860px) {
  .band { grid-template-columns: 1fr; }
  .grid { grid-template-columns: 1fr; }
}
@media (max-width: 560px) {
  .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 480px) {
  .bars li, .bar-link { grid-template-columns: 1fr auto; }
  .bars .bar-track { grid-column: 1 / -1; grid-row: 2; }
  .bars .bar-value { grid-column: 2; grid-row: 1; }
  .next { flex-direction: column; align-items: flex-start; gap: 0.25rem; }
}
</style>
