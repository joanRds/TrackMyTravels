<script setup lang="ts">
import { continentsFr, type CountriesState } from '~/composables/useCountries'

useHead({ title: 'Mon atlas · FollowMyTravels' })

const { data: shapes } = useCountryShapes()
const { data: state, refresh } = await useFetch<CountriesState>('/api/countries', {
  default: () => ({ manual: [], fromTrips: [], planned: [] }),
})

const selected = ref<string | null>(null)
const search = ref('')
const error = ref('')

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

async function mark(code: string) {
  error.value = ''
  try {
    await $fetch(`/api/countries/${code}`, { method: 'PUT' })
    await refresh()
  } catch {
    error.value = `Impossible de marquer ${nameOf(code)}. Vérifie que le serveur tourne, puis réessaie.`
  }
}
async function unmark(code: string) {
  error.value = ''
  try {
    await $fetch(`/api/countries/${code}`, { method: 'DELETE' })
    await refresh()
  } catch {
    error.value = `Impossible de retirer ${nameOf(code)}. Vérifie que le serveur tourne, puis réessaie.`
  }
}

function addFromSearch() {
  const q = search.value.trim().toLocaleLowerCase('fr')
  const match = allCountries.value.find((c) => c.name.toLocaleLowerCase('fr') === q)
  if (!match) {
    error.value = search.value ? `Aucun pays ne s’appelle « ${search.value} ». Choisis un nom dans la liste.` : ''
    return
  }
  selected.value = match.code
  search.value = ''
  if (!visitedSet.value.has(match.code)) mark(match.code)
}
</script>

<template>
  <main class="atlas">
    <div class="map-stage">
      <AtlasMap
        v-if="shapes"
        :shapes="shapes"
        :state="state"
        :selected="selected"
        @select="selected = $event"
      />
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
          <button
            v-if="!selectedInfo.manual && !selectedInfo.fromTrips"
            class="btn btn--primary"
            @click="mark(selectedInfo.code)"
          >
            Marquer comme visité
          </button>
          <button v-if="selectedInfo.manual" class="btn" @click="unmark(selectedInfo.code)">
            Retirer des pays visités
          </button>
          <button class="btn btn--quiet" @click="selected = null">Fermer</button>
        </div>
      </section>

      <form class="add" @submit.prevent="addFromSearch">
        <label for="country-search">Ajouter un pays visité</label>
        <div class="add-row">
          <input
            id="country-search"
            v-model="search"
            list="country-names"
            autocomplete="off"
            placeholder="Japon, Pérou, Islande…"
          >
          <button class="btn btn--primary" type="submit">Ajouter</button>
        </div>
        <datalist id="country-names">
          <option v-for="c in allCountries" :key="c.code" :value="c.name" />
        </datalist>
      </form>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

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
  </main>
</template>

<style scoped>
.atlas {
  position: relative;
  flex: 1;
  display: grid;
  grid-template-columns: minmax(300px, 380px) 1fr;
  min-height: 0;
  height: calc(100dvh - 3.4rem);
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
.selection-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }

.add label { display: block; font-weight: 700; margin-bottom: 0.4rem; }
.add-row { display: flex; gap: 0.5rem; }
.add input {
  flex: 1;
  min-width: 0;
  background: var(--ocean);
  border: 1px solid var(--shoal);
  border-radius: 6px;
  padding: 0.55rem 0.75rem;
}
.add input::placeholder { color: var(--mist); opacity: 0.7; }

.btn {
  border: 1px solid var(--shoal);
  background: transparent;
  border-radius: 6px;
  padding: 0.5rem 0.9rem;
  cursor: pointer;
}
.btn:hover { border-color: var(--mist); }
.btn--primary { background: var(--sand); border-color: var(--sand); color: var(--abyss); font-weight: 700; }
.btn--primary:hover { background: #f3e2bb; border-color: #f3e2bb; }
.btn--quiet { border-color: transparent; color: var(--mist); }

.error { margin: 0; color: #ffb4a2; }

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
