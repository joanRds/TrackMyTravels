<script setup lang="ts">
import 'flag-icons/css/flag-icons.min.css'
import type { CountriesState } from '~/composables/useCountries'

const { t, locale } = useI18n()
useHead(() => ({ title: `${t('explorer.title')} · TrackMyTravels` }))

interface CountryInfo {
  name: string
  official: string
  capital: string | null
  languages: string[]
  currencies: { code: string; name: string; symbol: string | null }[]
  population: number | null
  area: number | null
  region: string
  subregion: string | null
  landlocked: boolean
  borders: string[]
  demonym: string | null
  phone: string | null
  tld: string | null
  independent: boolean
  facts: string[]
}

const { data: shapes } = useCountryShapes()
// Fiches des pays : un fichier de l'app (scripts/build-countries.mjs), aucun appel externe.
const { data: info } = useFetch<Record<string, CountryInfo>>(() => (locale.value === 'en' ? '/countries-info.en.json' : '/countries-info.json'), { server: false, key: 'country-info' })
const { data: state } = await useFetch<CountriesState>('/api/countries', {
  default: () => ({ manual: [], fromTrips: [], planned: [] }),
})

const route = useRoute()
const router = useRouter()
const selected = ref<string | null>(typeof (route.query.country ?? route.query.pays) === 'string' ? String(route.query.country ?? route.query.pays).toUpperCase() : null)
watch(selected, (code) => router.replace({ query: code ? { country: code } : {} }))

const visitedSet = computed(() => new Set([...state.value.manual, ...state.value.fromTrips]))
const current = computed(() => (selected.value ? info.value?.[selected.value] ?? null : null))
const status = computed(() => {
  const code = selected.value
  if (!code) return null
  if (visitedSet.value.has(code)) return { label: t('explorer.status.visited'), tone: 'visited' as const }
  if (state.value.planned.includes(code)) return { label: t('explorer.status.planned'), tone: 'planned' as const }
  return { label: t('explorer.status.none'), tone: 'none' as const }
})

const population = computed(() => {
  const n = current.value?.population
  if (!n) return null
  if (n >= 1e6) {
    const m = n / 1e6
    return t('explorer.millions', { n: numFmt({ maximumFractionDigits: n >= 1e7 ? 0 : 1 }).format(m) })
  }
  return numFmt().format(n)
})
const rows = computed(() => {
  const c = current.value
  if (!c) return []
  return [
    { label: t('explorer.capital'), value: c.capital },
    { label: t('explorer.language', c.languages.length > 1 ? 2 : 1), value: c.languages.join(', ') },
    { label: t('explorer.currency', c.currencies.length > 1 ? 2 : 1), value: c.currencies.map((m) => (m.symbol ? `${m.name} (${m.symbol})` : m.name)).join(', ') },
    { label: t('explorer.population'), value: population.value ? t('explorer.pop', { pop: population.value }) : null },
    { label: t('explorer.area'), value: c.area ? `${numFmt().format(c.area)} km²` : null },
    { label: t('explorer.demonym'), value: c.demonym },
    { label: t('explorer.phone'), value: c.phone },
  ].filter((r) => r.value)
})

// Liste pour la recherche
const items = computed(() =>
  Object.entries(info.value ?? {})
    .map(([code, c]) => ({ label: c.name, value: code, visited: visitedSet.value.has(code) }))
    .sort((a, b) => localeSort(a.label, b.label)),
)
const picked = ref<string | undefined>(undefined)
watch(picked, (code) => {
  if (!code) return
  selected.value = code
  nextTick(() => (picked.value = undefined))
})

// Pays au hasard : on privilégie ceux que tu n'as pas encore visités.
function randomCountry() {
  const codes = Object.keys(info.value ?? {}).filter((c) => c !== selected.value && info.value![c]!.independent)
  const fresh = codes.filter((c) => !visitedSet.value.has(c))
  const pool = fresh.length ? fresh : codes
  if (pool.length) selected.value = pool[Math.floor(Math.random() * pool.length)]!
}

const nameOf = (code: string) => info.value?.[code]?.name ?? code
</script>

<template>
  <main class="explorer">
    <ExplorerMap v-if="shapes" :shapes="shapes" :state="state" :selected="selected" @select="selected = $event" />

    <div class="toolbar">
      <USelectMenu
        v-model="picked"
        :items="items"
        value-key="value"
        :placeholder="t('explorer.search')"
        :search-input="{ placeholder: t('explorer.searchInput') }"
        icon="i-lucide-search"
        class="search"
      >
        <template #item-leading="{ item }">
          <span :class="`fi fi-${item.value.toLowerCase()}`" class="flag" aria-hidden="true" />
        </template>
        <template #item-trailing="{ item }">
          <UIcon v-if="item.visited" name="i-lucide-check" class="text-(--ui-primary)" />
        </template>
      </USelectMenu>
      <UButton icon="i-lucide-dices" :label="t('explorer.random')" color="primary" @click="randomCountry" />
    </div>

    <p v-if="!selected" class="hint">{{ t('explorer.hint') }}</p>

    <section v-if="selected && current" class="card" aria-live="polite">
      <header>
        <span :class="`fi fi-${selected.toLowerCase()}`" class="flag-big" aria-hidden="true" />
        <div class="title">
          <h1>{{ current.name }}</h1>
          <p v-if="current.official && current.official !== current.name" class="official">{{ current.official }}</p>
          <p class="region">{{ current.subregion ?? current.region }}</p>
        </div>
        <button class="close" type="button" :aria-label="t('explorer.closeCard')" @click="selected = null">
          <UIcon name="i-lucide-x" />
        </button>
      </header>
      <span v-if="status" class="badge" :class="`badge--${status.tone}`">{{ status.label }}</span>

      <dl class="facts-grid">
        <div v-for="r in rows" :key="r.label">
          <dt>{{ r.label }}</dt>
          <dd>{{ r.value }}</dd>
        </div>
      </dl>

      <section v-if="current.facts.length" class="fun">
        <h2>{{ t('explorer.didYouKnow') }}</h2>
        <ul>
          <li v-for="f in current.facts" :key="f">{{ f }}</li>
        </ul>
      </section>

      <section v-if="current.borders.length" class="neighbours">
        <h2>{{ t('explorer.neighbours') }}</h2>
        <ul>
          <li v-for="b in current.borders" :key="b">
            <button type="button" @click="selected = b">
              <span :class="`fi fi-${b.toLowerCase()}`" class="flag" aria-hidden="true" /> {{ nameOf(b) }}
            </button>
          </li>
        </ul>
      </section>
      <p v-else-if="current.independent" class="note">{{ t('explorer.noBorders') }}</p>
    </section>
    <section v-else-if="selected && info" class="card">
      <p class="note">{{ t('explorer.noCard') }}</p>
      <UButton color="neutral" variant="ghost" :label="t('explorer.close')" @click="selected = null" />
    </section>
  </main>
</template>

<style scoped>
.explorer {
  position: relative;
  flex: none;
  height: calc(100dvh - 3.4rem);
  overflow: hidden;
  background: radial-gradient(circle at 50% 50%, rgb(127 230 211 / 0.10), transparent 55%);
}
.toolbar {
  position: absolute;
  top: 0.75rem;
  left: 0.75rem;
  right: 0.75rem;
  z-index: 3;
  display: flex;
  gap: 0.5rem;
  max-width: 28rem;
}
.search { flex: 1; min-width: 0; }
.hint {
  position: absolute;
  left: 0.75rem;
  bottom: 1rem;
  z-index: 2;
  margin: 0;
  padding: 0.45rem 0.9rem;
  border-radius: 999px;
  background: rgb(7 28 35 / 0.85);
  border: 1px solid var(--shoal);
  color: var(--mist);
  font-size: var(--step--1);
  max-width: calc(100% - 4.5rem);
}
.flag { width: 1.4em; line-height: 1em; border-radius: 2px; flex: none; }
.flag-big { width: 3rem; height: 2.25rem; border-radius: 4px; flex: none; background-size: cover; box-shadow: 0 0 0 1px rgb(232 210 162 / 0.3); }

.card {
  position: absolute;
  z-index: 3;
  top: 0.75rem;
  right: 0.75rem;
  bottom: 0.75rem;
  width: min(25rem, calc(100% - 1.5rem));
  overflow-y: auto;
  padding: 1.25rem 1.25rem 1.5rem;
  border-radius: 14px;
  background: rgb(7 28 35 / 0.92);
  backdrop-filter: blur(8px);
  border: 1px solid var(--shoal);
  box-shadow: 0 12px 40px rgb(0 0 0 / 0.5);
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}
header { display: flex; align-items: center; gap: 0.85rem; }
.title { flex: 1; min-width: 0; }
h1 { font-size: var(--step-2); font-variation-settings: 'wdth' 80; letter-spacing: -0.02em; }
.official, .region { margin: 0.2rem 0 0; color: var(--mist); font-size: var(--step--1); }
.close {
  align-self: flex-start;
  background: transparent;
  border: 1px solid var(--shoal);
  color: var(--mist);
  border-radius: 50%;
  width: 2rem;
  height: 2rem;
  display: grid;
  place-items: center;
  cursor: pointer;
}
.close:hover { color: var(--ink); border-color: var(--mist); }

.badge { align-self: flex-start; font-size: var(--step--1); padding: 0.15rem 0.7rem; border-radius: 999px; border: 1px solid; margin-top: -0.3rem; }
.badge--visited { color: var(--abyss); background: var(--sand); border-color: var(--sand); font-weight: 700; }
.badge--planned { color: var(--sand); border-color: var(--sand); border-style: dashed; }
.badge--none { color: var(--glow); border-color: var(--glow); }

.facts-grid { margin: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 0.85rem 1rem; }
.facts-grid div { min-width: 0; }
.facts-grid div:nth-child(3) { grid-column: 1 / -1; }
dt { color: var(--mist); font-size: var(--step--1); }
dd { margin: 0.1rem 0 0; font-weight: 700; overflow-wrap: anywhere; }

h2 { font-size: var(--step-0); color: var(--glow); margin-bottom: 0.5rem; }
.fun ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 0.6rem; }
.fun li { border-left: 2px solid var(--glow); padding-left: 0.8rem; line-height: 1.4; }
.neighbours ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.35rem; }
.neighbours button {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  background: transparent;
  border: 1px solid rgb(232 210 162 / 0.35);
  color: var(--sand);
  border-radius: 999px;
  padding: 0.2rem 0.7rem;
  cursor: pointer;
}
.neighbours button:hover { border-color: var(--sand); }
.note { margin: 0; color: var(--mist); font-size: var(--step--1); }

@media (max-width: 760px) {
  .toolbar { max-width: none; }
  .hint { bottom: 0.75rem; }
  /* Fiche en bas de l'écran, sous le globe, au-dessus de la zone du geste d'accueil de l'iPhone */
  .card {
    top: auto;
    left: 0.5rem;
    right: 0.5rem;
    bottom: calc(0.5rem + env(safe-area-inset-bottom));
    width: auto;
    max-height: 46%;
  }
  .flag-big { width: 2.4rem; height: 1.8rem; }
}
</style>
