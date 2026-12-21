<script setup lang="ts">
import 'flag-icons/css/flag-icons.min.css'

export interface PlaceSuggestion {
  name: string
  detail: string | null
  countryCode: string | null
  lat: number
  lng: number
  source: 'local' | 'online'
}

const props = defineProps<{ countries: { code: string; name: string }[] }>()
const name = defineModel<string>({ required: true })
const emit = defineEmits<{ choose: [place: PlaceSuggestion] }>()

const suggestions = ref<PlaceSuggestion[]>([])
const loading = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
let lastQuery = ''
// Évite de relancer une recherche quand le texte vient d'une suggestion choisie.
let chosenName: string | null = null

watch(name, (q) => {
  clearTimeout(timer)
  const query = q.trim()
  if (chosenName !== null && q === chosenName) return
  chosenName = null
  if (query.length < 2) {
    suggestions.value = []
    return
  }
  timer = setTimeout(() => search(query), 220)
})

async function search(query: string) {
  lastQuery = query
  loading.value = true
  try {
    const res = await $fetch<PlaceSuggestion[]>('/api/geo/search', { query: { q: query } })
    if (query === lastQuery) suggestions.value = res
  } catch {
    if (query === lastQuery) suggestions.value = []
  } finally {
    if (query === lastQuery) loading.value = false
  }
}

const countryName = (code: string | null) => props.countries.find((c) => c.code === code)?.name ?? code ?? ''

const items = computed(() =>
  suggestions.value.map((s) => ({
    label: s.name,
    description: [s.detail, countryName(s.countryCode)].filter(Boolean).join(', '),
    countryCode: s.countryCode,
    online: s.source === 'online',
    onSelect: () => {
      chosenName = s.name
      emit('choose', s)
      suggestions.value = []
    },
  })),
)
</script>

<template>
  <UInputMenu
    v-model="name"
    mode="autocomplete"
    :items="items"
    value-key="label"
    ignore-filter
    :loading="loading"
    :ui="{ trailing: 'hidden' }"
    icon="i-lucide-search"
    placeholder="Tape les premières lettres : Kyo, Cinque Terre, Refuge du Goûter…"
    required
    maxlength="200"
    class="w-full"
  >
    <template #item-leading="{ item }">
      <span v-if="item.countryCode" :class="`fi fi-${item.countryCode.toLowerCase()}`" class="flag" aria-hidden="true" />
      <UIcon v-else name="i-lucide-map-pin" class="flag" />
    </template>
    <template #item-trailing="{ item }">
      <UIcon v-if="item.online" name="i-lucide-globe" class="text-dimmed size-4" aria-label="Trouvé en ligne" />
    </template>
    <template #empty>
      {{ name.trim().length < 2 ? 'Tape au moins deux lettres.' : 'Aucun lieu trouvé. Tu peux garder ce nom et cliquer sur la carte.' }}
    </template>
  </UInputMenu>
</template>

<style scoped>
.flag { width: 1.4em; line-height: 1em; border-radius: 2px; flex: none; }
</style>
