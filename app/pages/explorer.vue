<script setup lang="ts">
import 'flag-icons/css/flag-icons.min.css'
import type { CountriesState } from '~/composables/useCountries'
import { apiError, type Trip } from '~/composables/useTravel'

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
  default: () => ({ manual: [], fromTrips: [], planned: [], wishlist: [] }),
})
const { data: wishes, refresh: refreshWishes } = await useFetch<{ code: string; note: string | null }[]>('/api/wishlist', { default: () => [] })
const toast = useToast()

const route = useRoute()
const router = useRouter()
const selected = ref<string | null>(typeof (route.query.country ?? route.query.pays) === 'string' ? String(route.query.country ?? route.query.pays).toUpperCase() : null)
watch(selected, (code) => router.replace({ query: code ? { country: code } : {} }))

const visitedSet = computed(() => new Set([...state.value.manual, ...state.value.fromTrips]))
const current = computed(() => (selected.value ? info.value?.[selected.value] ?? null : null))
const wishSet = computed(() => new Set(wishes.value.map((w) => w.code)))
const wish = computed(() => (selected.value ? wishes.value.find((w) => w.code === selected.value) ?? null : null))
const status = computed(() => {
  const code = selected.value
  if (!code) return null
  if (visitedSet.value.has(code)) return { label: t('explorer.status.visited'), tone: 'visited' as const }
  if (state.value.planned.includes(code)) return { label: t('explorer.status.planned'), tone: 'planned' as const }
  if (wishSet.value.has(code)) return { label: t('explorer.status.wish'), tone: 'wish' as const }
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

// Pays à visiter : liste d'envies, avec une note libre par pays.
const listOpen = ref(false)
const note = ref('')
const busy = ref(false)
watch([selected, wish], () => (note.value = wish.value?.note ?? ''), { immediate: true })
const canWish = computed(() => !!selected.value && !visitedSet.value.has(selected.value) && !state.value.planned.includes(selected.value))

async function refreshAll() {
  const fresh = await $fetch<CountriesState>('/api/countries')
  state.value = fresh
  await refreshWishes()
}
async function setWish(add: boolean, withNote = false) {
  const code = selected.value
  if (!code || busy.value) return
  busy.value = true
  try {
    if (add) await $fetch(`/api/wishlist/${code}`, { method: 'PUT', body: { note: withNote ? note.value : (wish.value?.note ?? null) } })
    else await $fetch(`/api/wishlist/${code}`, { method: 'DELETE' })
    await refreshAll()
    toast.add({ title: t(withNote ? 'explorer.wishSaved' : add ? 'explorer.wishAdded' : 'explorer.wishRemoved'), color: 'primary', icon: 'i-lucide-check' })
  } catch (e) {
    toast.add({ title: apiError(e, t('explorer.wishError')), color: 'error', icon: 'i-lucide-circle-alert' })
  } finally {
    busy.value = false
  }
}
// Transforme l'envie en voyage prévu : un voyage et une première étape dans ce pays, puis l'envie disparaît.
async function planTrip() {
  const code = selected.value
  if (!code || busy.value) return
  busy.value = true
  try {
    const name = nameOf(code)
    const trip = await $fetch<Trip>('/api/trips', { method: 'POST', body: { title: name, status: 'planned', description: wish.value?.note ?? null } })
    await $fetch(`/api/trips/${trip.id}/steps`, { method: 'POST', body: { name, countryCode: code } })
    if (wish.value) await $fetch(`/api/wishlist/${code}`, { method: 'DELETE' })
    toast.add({ title: t('explorer.wishTripCreated'), color: 'primary', icon: 'i-lucide-check' })
    await navigateTo(`/trips/${trip.id}`)
  } catch (e) {
    toast.add({ title: apiError(e, t('explorer.wishError')), color: 'error', icon: 'i-lucide-circle-alert' })
    busy.value = false
  }
}
function openFromList(code: string) {
  selected.value = code
}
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
      <UButton
        icon="i-lucide-heart"
        :aria-label="t('explorer.wishlistOpen')"
        :aria-pressed="listOpen"
        :color="listOpen ? 'primary' : 'neutral'"
        :variant="listOpen ? 'solid' : 'subtle'"
        class="wish-btn"
        @click="listOpen = !listOpen"
      >
        <span class="wish-label">{{ t('explorer.wishlist') }}</span>
      </UButton>
    </div>

    <section v-if="listOpen" class="wishlist" :class="{ 'wishlist--behind': selected }" :aria-label="t('explorer.wishlistTitle')">
      <header class="wl-head">
        <div>
          <h2>{{ t('explorer.wishlistTitle') }}</h2>
          <p class="note">{{ t('explorer.wishlistCount', wishes.length, { named: { n: wishes.length } }) }}</p>
        </div>
        <button class="close" type="button" :aria-label="t('explorer.wishlistClose')" @click="listOpen = false"><UIcon name="i-lucide-x" /></button>
      </header>
      <p v-if="!wishes.length" class="note">{{ t('explorer.wishlistEmpty') }}</p>
      <ul v-else>
        <li v-for="w in wishes" :key="w.code">
          <button type="button" :class="{ active: w.code === selected }" @click="openFromList(w.code)">
            <span :class="`fi fi-${w.code.toLowerCase()}`" class="flag" aria-hidden="true" />
            <span class="wl-text"><strong>{{ nameOf(w.code) }}</strong><small v-if="w.note">{{ w.note }}</small></span>
          </button>
        </li>
      </ul>
    </section>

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

      <section v-if="canWish" class="wish-box">
        <div class="wish-actions">
          <UButton
            v-if="!wish"
            icon="i-lucide-heart"
            :label="t('explorer.wishAdd')"
            :loading="busy"
            variant="subtle"
            @click="setWish(true)"
          />
          <UButton v-else icon="i-lucide-heart-off" :label="t('explorer.wishRemove')" color="neutral" variant="subtle" :loading="busy" @click="setWish(false)" />
          <UButton icon="i-lucide-map-plus" :label="t('explorer.wishToTrip')" :loading="busy" @click="planTrip" />
        </div>
        <div v-if="wish" class="wish-note">
          <UTextarea v-model="note" :rows="2" :maxlength="1000" :placeholder="t('explorer.wishNotePlaceholder')" :aria-label="t('explorer.wishNote')" class="w-full" />
          <UButton v-if="note !== (wish.note ?? '')" size="sm" :label="t('explorer.wishSave')" :loading="busy" @click="setWish(true, true)" />
        </div>
      </section>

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
.badge--wish { color: var(--glow); border-color: var(--glow); background: rgb(127 230 211 / 0.14); font-weight: 700; }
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

.wish-btn { flex: none; }
.wish-box { display: flex; flex-direction: column; gap: 0.6rem; }
.wish-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.wish-note { display: flex; flex-direction: column; gap: 0.4rem; align-items: flex-start; }
.wishlist {
  position: absolute;
  z-index: 3;
  top: 3.6rem;
  left: 0.75rem;
  width: min(22rem, calc(100% - 1.5rem));
  max-height: calc(100% - 5rem);
  overflow-y: auto;
  padding: 1rem 1rem 1.1rem;
  border-radius: 14px;
  background: rgb(7 28 35 / 0.92);
  backdrop-filter: blur(8px);
  border: 1px solid var(--shoal);
  box-shadow: 0 12px 40px rgb(0 0 0 / 0.5);
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}
.wl-head { align-items: flex-start; justify-content: space-between; }
.wishlist h2 { margin: 0; font-size: var(--step-1); }
.wishlist ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.3rem; }
.wishlist li button {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.7rem;
  text-align: left;
  background: transparent;
  border: 1px solid transparent;
  color: var(--ink);
  border-radius: 10px;
  padding: 0.45rem 0.55rem;
  cursor: pointer;
}
.wishlist li button:hover, .wishlist li button.active { border-color: var(--glow); background: rgb(127 230 211 / 0.08); }
.wl-text { display: flex; flex-direction: column; min-width: 0; }
.wl-text small { color: var(--mist); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

@media (max-width: 760px) {
  .wish-label { display: none; }
  /* La fiche d'un pays passe devant la liste sur petit écran. */
  .wishlist--behind { display: none; }
  .wishlist { max-height: 52%; }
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
