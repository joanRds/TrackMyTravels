<script setup lang="ts">
import 'flag-icons/css/flag-icons.min.css'
import type { AtlasRoute } from '~/components/AtlasMap.client.vue'
import { continentsFr, type CountriesState } from '~/composables/useCountries'
import { formatDate, transports, type Transport } from '~/composables/useTravel'

useHead({ title: 'Mon atlas · TrackMyTravels' })

const { data: shapes } = useCountryShapes()
const { data: state, refresh } = await useFetch<CountriesState>('/api/countries', {
  default: () => ({ manual: [], fromTrips: [], planned: [] }),
})

const { data: routes } = await useFetch<AtlasRoute[]>('/api/routes', { default: () => [] })
// Afficher les trajets : activé par défaut, choix gardé dans le navigateur.
const showRoutes = ref(true)
// Détail des étapes : désactivé par défaut (un trait par voyage, de la première à la dernière étape).
const showDetail = ref(false)
onMounted(() => {
  showRoutes.value = localStorage.getItem('tmt-atlas-routes') !== '0'
  showDetail.value = localStorage.getItem('tmt-atlas-detail') === '1'
  watch(showRoutes, (v) => localStorage.setItem('tmt-atlas-routes', v ? '1' : '0'))
  watch(showDetail, (v) => localStorage.setItem('tmt-atlas-detail', v ? '1' : '0'))
})

const selected = ref<string | null>(null)

// Filtre par moyen de transport, venu des statistiques (/?transport=train).
const route = useRoute()
const transportFilter = computed(() => (typeof route.query.transport === 'string' ? route.query.transport : null))
const transportLabel = computed(() => {
  const m = transportFilter.value
  return m && m in transports ? transports[m as Transport].label : 'Transport non précisé'
})
const transportIcon = computed(() => {
  const m = transportFilter.value
  return m && m in transports ? transports[m as Transport].icon : 'i-lucide-route'
})
interface Leg { tripId: string; tripTitle: string; from: string; to: string; km: number; date: string | null; airline: string | null; flightNumber: string | null }
const { data: legs } = await useFetch<Leg[]>('/api/legs', {
  query: computed(() => ({ mode: transportFilter.value ?? '' })),
  default: () => [],
  immediate: !!transportFilter.value,
  watch: [transportFilter],
})
const legsOpen = ref(false)
const clearTransport = () => navigateTo({ path: '/', query: {} })
const toast = useToast()

const countryIndex = computed(() => {
  const m = new Map<string, { code: string; name: string; continent: string }>()
  for (const f of shapes.value?.features ?? []) m.set(f.properties.code, f.properties)
  return m
})
const allCountries = computed(() =>
  [...countryIndex.value.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr')),
)

const visitedSet = computed(() => new Set([...state.value.manual, ...state.value.fromTrips]))
const nameOf = (code: string) => countryIndex.value.get(code)?.name ?? code

const continentsVisited = computed(() => {
  const s = new Set<string>()
  for (const c of visitedSet.value) {
    const cont = countryIndex.value.get(c)?.continent
    if (cont) s.add(cont)
  }
  return s.size
})

const byContinent = computed(() => {
  const groups = new Map<string, string[]>()
  for (const code of visitedSet.value) {
    const cont = continentsFr[countryIndex.value.get(code)?.continent ?? ''] ?? 'Autres'
    groups.set(cont, [...(groups.get(cont) ?? []), code])
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'fr'))
    .map(([continent, codes]) => ({
      continent,
      codes: codes.sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'fr')),
    }))
})

const selectedInfo = computed(() => {
  const code = selected.value
  if (!code) return null
  return {
    code,
    name: nameOf(code),
    manual: state.value.manual.includes(code),
    fromTrips: state.value.fromTrips.includes(code),
    planned: state.value.planned.includes(code),
  }
})

const visitedLine = computed(() => {
  const n = visitedSet.value.size
  if (n === 0) return 'Aucun pays visité pour l’instant. Clique sur un pays de la carte pour le marquer.'
  const pays = n === 1 ? '1 pays' : `${n} pays`
  const cont = continentsVisited.value === 1 ? '1 continent' : `${continentsVisited.value} continents`
  return `Tu as visité ${pays} sur ${cont}.`
})
const plannedLine = computed(() => {
  const n = state.value.planned.length
  if (n === 0) return ''
  return n === 1 ? '1 autre pays est prévu.' : `${n} autres pays sont prévus.`
})

function failed(message: string) {
  toast.add({ title: message, description: 'Vérifie que le serveur tourne, puis réessaie.', color: 'error', icon: 'i-lucide-circle-alert' })
}
async function mark(code: string) {
  try {
    await $fetch(`/api/countries/${code}`, { method: 'PUT' })
    await refresh()
    toast.add({ title: `${nameOf(code)} ajouté à tes pays visités`, color: 'primary', icon: 'i-lucide-check' })
  } catch {
    failed(`Impossible de marquer ${nameOf(code)}`)
  }
}
async function unmark(code: string) {
  try {
    await $fetch(`/api/countries/${code}`, { method: 'DELETE' })
    await refresh()
    toast.add({ title: `${nameOf(code)} retiré de tes pays visités`, color: 'neutral', icon: 'i-lucide-undo-2' })
  } catch {
    failed(`Impossible de retirer ${nameOf(code)}`)
  }
}

// Liste des pays pour la recherche, avec leur drapeau
const countryItems = computed(() =>
  allCountries.value
    .filter((c, i, all) => all.findIndex((x) => x.code === c.code) === i)
    .map((c) => ({ label: c.name, value: c.code, visited: visitedSet.value.has(c.code) })),
)
const picked = ref<string | undefined>(undefined)
watch(picked, (code) => {
  if (!code) return
  selected.value = code
  if (!visitedSet.value.has(code)) mark(code)
  nextTick(() => (picked.value = undefined))
})
</script>

<template>
  <main class="atlas">
    <div class="map-stage">
      <AtlasMap
        v-if="shapes"
        :shapes="shapes"
        :state="state"
        :selected="selected"
        :routes="routes"
        :show-routes="showRoutes"
        :show-detail="showDetail"
        :transport="transportFilter"
        @select="selected = $event"
      />
      <div v-if="transportFilter" class="transport-filter" role="status">
        <UIcon :name="transportIcon" class="transport-filter-icon" aria-hidden="true" />
        <span><strong>{{ transportLabel }}</strong> · {{ legs.length }} {{ legs.length > 1 ? 'trajets' : 'trajet' }}</span>
        <UButton size="xs" color="neutral" variant="outline" label="Liste" icon="i-lucide-list" @click="legsOpen = true" />
        <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-x" aria-label="Retirer le filtre" @click="clearTransport" />
      </div>
      <div v-else-if="routes.length" class="map-options">
        <USwitch v-model="showRoutes" label="Afficher les trajets" size="sm" />
        <USwitch v-if="showRoutes" v-model="showDetail" label="Détail des étapes" size="sm" />
      </div>
    </div>

    <aside class="panel">
      <h1>Mon atlas</h1>
      <p class="summary">
        {{ visitedLine }}
        <span v-if="plannedLine" class="planned-line">{{ plannedLine }}</span>
      </p>

      <ul class="legend" aria-label="Légende de la carte">
        <li><span class="swatch swatch--visited" />Visité</li>
        <li><span class="swatch swatch--planned" />Prévu</li>
        <li><span class="swatch swatch--none" />Pas encore</li>
      </ul>

      <section v-if="selectedInfo" class="selection" aria-live="polite">
        <h2>{{ selectedInfo.name }}</h2>
        <p v-if="selectedInfo.fromTrips">Visité pendant un de tes voyages.</p>
        <p v-else-if="selectedInfo.manual">Tu l’as marqué comme visité.</p>
        <p v-else-if="selectedInfo.planned">Prévu dans un prochain voyage.</p>
        <p v-else>Pas encore visité.</p>
        <div class="selection-actions">
          <UButton
            v-if="!selectedInfo.manual && !selectedInfo.fromTrips"
            icon="i-lucide-map-pin-check"
            label="Marquer comme visité"
            @click="mark(selectedInfo.code)"
          />
          <UButton
            v-if="selectedInfo.manual"
            color="neutral"
            variant="outline"
            label="Retirer des pays visités"
            @click="unmark(selectedInfo.code)"
          />
          <UButton color="neutral" variant="ghost" label="Fermer" @click="selected = null" />
        </div>
      </section>

      <UFormField label="Ajouter un pays visité" class="add">
        <USelectMenu
          v-model="picked"
          :items="countryItems"
          value-key="value"
          placeholder="Japon, Pérou, Islande…"
          :search-input="{ placeholder: 'Tape le nom d’un pays…' }"
          icon="i-lucide-search"
          class="w-full"
        >
          <template #item-leading="{ item }">
            <span :class="`fi fi-${item.value.toLowerCase()}`" class="flag" aria-hidden="true" />
          </template>
          <template #item-trailing="{ item }">
            <UIcon v-if="item.visited" name="i-lucide-check" class="text-(--ui-primary)" />
          </template>
        </USelectMenu>
      </UFormField>

      <section v-if="byContinent.length" class="visited-list">
        <h2 class="visually-hidden">Pays visités par continent</h2>
        <div v-for="g in byContinent" :key="g.continent" class="continent">
          <h3>{{ g.continent }} <span class="count">{{ g.codes.length }}</span></h3>
          <ul>
            <li v-for="code in g.codes" :key="code">
              <button class="country" :aria-pressed="selected === code" @click="selected = code">
                {{ nameOf(code) }}
              </button>
            </li>
          </ul>
        </div>
      </section>
    </aside>

    <UModal v-model:open="legsOpen" :title="`Trajets · ${transportLabel}`" description="Tous les trajets de tes voyages terminés faits avec ce moyen de transport.">
      <template #body>
        <p v-if="!legs.length" class="legs-empty">Aucun trajet.</p>
        <ul v-else class="legs">
          <li v-for="(l, i) in legs" :key="i">
            <NuxtLink :to="`/voyages/${l.tripId}`" class="leg">
              <span class="leg-route">{{ l.from }} → {{ l.to }}</span>
              <span class="leg-meta">
                {{ l.tripTitle }}<template v-if="l.date"> · {{ formatDate(l.date) }}</template>
                <template v-if="l.airline || l.flightNumber"> · {{ [l.airline, l.flightNumber].filter(Boolean).join(' ') }}</template>
              </span>
              <span class="leg-km">{{ new Intl.NumberFormat('fr-FR').format(l.km) }} km</span>
            </NuxtLink>
          </li>
        </ul>
      </template>
    </UModal>
  </main>
</template>

<style scoped>
.transport-filter {
  position: absolute; left: 0.75rem; bottom: 0.75rem; z-index: 2;
  display: flex; align-items: center; gap: 0.6rem; padding: 0.4rem 0.6rem 0.4rem 0.8rem;
  background: rgb(7 28 38 / 0.85); border: 1px solid var(--glow); border-radius: 10px; backdrop-filter: blur(6px);
}
.transport-filter-icon { color: var(--gold); width: 1.1rem; height: 1.1rem; }
.legs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.legs-empty { color: var(--mist); margin: 0; }
.leg { display: grid; grid-template-columns: 1fr auto; gap: 0.1rem 1rem; padding: 0.6rem 0; border-bottom: 1px solid var(--shoal); color: inherit; text-decoration: none; }
.leg:hover .leg-route { text-decoration: underline; text-decoration-color: var(--glow); text-underline-offset: 4px; }
.leg-meta { grid-column: 1; color: var(--mist); font-size: 0.85rem; }
.leg-km { grid-column: 2; grid-row: 1 / span 2; align-self: center; font-variant-numeric: tabular-nums; }
.atlas {
  position: relative;
  flex: none;
  display: grid;
  grid-template-columns: minmax(300px, 380px) 1fr;
  min-height: 0;
  height: calc(100dvh - 3.4rem);
}

.map-options {
  position: absolute;
  left: 0.75rem;
  bottom: 0.75rem;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1rem;
  padding: 0.45rem 0.8rem;
  border-radius: 999px;
  background: rgb(7 28 35 / 0.85);
  border: 1px solid var(--shoal);
  font-size: var(--step--1);
}
.map-stage {
  position: relative;
  grid-column: 2;
  grid-row: 1;
  /* halo lumineux derrière le globe */
  background: radial-gradient(circle at 50% 50%, rgb(127 230 211 / 0.10), transparent 55%);
}

.panel {
  grid-column: 1;
  grid-row: 1;
  overflow-y: auto;
  padding: 1.5rem 1.5rem 3rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

h1 {
  font-size: var(--step-4);
  font-variation-settings: 'wdth' 80;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.summary { margin: -0.5rem 0 0; color: var(--ink); font-size: var(--step-1); line-height: 1.4; }
.planned-line { display: block; color: var(--mist); font-size: var(--step-0); margin-top: 0.25rem; }

.legend { list-style: none; margin: 0; padding: 0; display: flex; gap: 1.1rem; color: var(--mist); font-size: var(--step--1); }
.legend li { display: flex; align-items: center; gap: 0.45rem; }
.swatch { width: 14px; height: 14px; border-radius: 3px; display: inline-block; }
.swatch--visited { background: var(--sand); }
.swatch--planned {
  background: repeating-linear-gradient(-45deg, var(--sand) 0 1.5px, var(--shoal) 1.5px 4px);
}
.swatch--none { background: var(--shoal); box-shadow: inset 0 0 0 1px rgb(232 210 162 / 0.25); }

.selection {
  border-left: 2px solid var(--glow);
  padding: 0.25rem 0 0.25rem 1rem;
}
.selection h2 { font-size: var(--step-2); }
.selection p { margin: 0.35rem 0 0.9rem; color: var(--mist); }
.flag { width: 1.4em; line-height: 1em; border-radius: 2px; flex: none; }
.selection-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }



.continent + .continent { margin-top: 1.25rem; }
.continent h3 {
  font-size: var(--step-0);
  font-weight: 600;
  color: var(--mist);
  margin-bottom: 0.4rem;
  display: flex;
  justify-content: space-between;
  border-bottom: 1px solid var(--shoal);
  padding-bottom: 0.3rem;
}
.count { font-family: var(--font-body); font-variant-numeric: tabular-nums; }
.continent ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.35rem; }
.country {
  background: transparent;
  border: 1px solid rgb(232 210 162 / 0.35);
  color: var(--sand);
  border-radius: 999px;
  padding: 0.2rem 0.7rem;
  cursor: pointer;
}
.country:hover { border-color: var(--sand); }
.country[aria-pressed='true'] { border-color: var(--glow); color: var(--glow); }

@media (max-width: 760px) {
  .atlas { display: flex; flex-direction: column; height: auto; }
  .map-stage { height: 58vh; flex: none; }
  .panel { overflow: visible; }
}
</style>
