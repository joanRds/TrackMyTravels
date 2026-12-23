<script setup lang="ts">
import type { TripSummary } from '~/composables/useTravel'

const { t } = useI18n()
useHead(() => ({ title: `${t('trips.title')} · TrackMyTravels` }))

const { data: trips } = await useFetch<TripSummary[]>('/api/trips', { default: () => [] })
const { data: shapes } = useCountryShapes()

const names = computed(() => {
  const m = new Map<string, string>()
  for (const f of shapes.value?.features ?? []) m.set(f.properties.code, countryName(f.properties.code, f.properties.name))
  return m
})
const countryNames = (codes: string[]) => codes.map((c) => names.value.get(c) ?? c).join(', ')

// Prochains voyages : du plus proche au plus lointain, sans date à la fin.
const upcoming = computed(() =>
  trips.value
    .filter((t) => t.status === 'planned')
    .sort((a, b) => (a.startDate ?? '9999').localeCompare(b.startDate ?? '9999')),
)

// Carnet de bord : regroupé par année, du plus récent au plus ancien.
const pastByYear = computed(() => {
  const groups = new Map<string, TripSummary[]>()
  for (const t of trips.value.filter((t) => t.status === 'done')) {
    const year = t.startDate?.slice(0, 4) ?? t.endDate?.slice(0, 4) ?? 'none'
    groups.set(year, [...(groups.get(year) ?? []), t])
  }
  return [...groups.entries()].sort(([a], [b]) => (a === 'none' ? 1 : b === 'none' ? -1 : b.localeCompare(a)))
})
</script>

<template>
  <main class="trips">
    <header class="head">
      <h1>{{ t('trips.title') }}</h1>
      <UButton to="/trips/new" icon="i-lucide-plus" :label="t('trips.new')" />
    </header>

    <p v-if="!trips.length" class="empty">
      {{ t('trips.empty') }}
    </p>

    <section v-if="upcoming.length" class="group">
      <h2>{{ t('trips.upcoming') }}</h2>
      <ul class="list">
        <li v-for="t in upcoming" :key="t.id">
          <TripRow :trip="t" :countries="countryNames(t.countries)" />
        </li>
      </ul>
    </section>

    <section v-if="pastByYear.length" class="group">
      <h2>{{ t('trips.log') }}</h2>
      <div v-for="[year, list] in pastByYear" :key="year" class="year">
        <h3>{{ year === 'none' ? t('trips.noDate') : year }}</h3>
        <ul class="list">
          <li v-for="t in list" :key="t.id">
            <TripRow :trip="t" :countries="countryNames(t.countries)" />
          </li>
        </ul>
      </div>
    </section>
  </main>
</template>

<style scoped>
.trips {
  width: 100%;
  max-width: 60rem;
  margin: 0 auto;
  padding: 1.5rem 1.5rem 4rem;
}
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 2rem; }
h1 { font-size: var(--step-4); font-variation-settings: 'wdth' 80; font-weight: 700; letter-spacing: -0.02em; }
.empty { color: var(--mist); max-width: 34rem; font-size: var(--step-1); }
.group + .group { margin-top: 3rem; }
.group > h2 { font-size: var(--step-2); margin-bottom: 0.75rem; }
.year { display: grid; grid-template-columns: 5rem 1fr; gap: 1rem; }
.year + .year { margin-top: 1rem; }
.year h3 { font-size: var(--step-1); color: var(--mist); padding-top: 1.1rem; font-variant-numeric: tabular-nums; }
.list { list-style: none; margin: 0; padding: 0; }
@media (max-width: 600px) {
  .year { grid-template-columns: 1fr; gap: 0; }
  .year h3 { padding-top: 0.5rem; }
}
</style>
