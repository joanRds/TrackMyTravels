<script setup lang="ts">
import type { TripSummary } from '~/composables/useTravel'

// Choix du fond d'une image de récap : aucun, ou la couverture (floutée) d'un voyage. Vide = aucun fond.
const model = defineModel<string>({ default: '' })
// Année du bilan : seuls les voyages réalisés cette année-là (date de départ, comme le Wrapped) proposent leur couverture.
const props = defineProps<{ year?: string | number | null }>()
const { t } = useI18n()
const { data: trips } = await useFetch<TripSummary[]>('/api/trips', { key: 'recap-bg-trips' })

const NONE = 'none'
const items = computed(() => [
  { label: t('recap.bgNone'), value: NONE },
  ...(trips.value ?? []).filter((x) => x.coverFile && (!props.year || (x.status === 'done' && (x.startDate ?? x.endDate)?.startsWith(String(props.year))))).map((x) => ({ label: x.title, value: x.coverFile as string })),
])
// Le fond choisi doit rester dans la liste : on le retire si l'année change.
watch(items, (list) => {
  if (model.value && !list.some((i) => i.value === model.value)) model.value = ''
})
const value = computed({
  get: () => model.value || NONE,
  set: (v: string) => (model.value = v === NONE ? '' : v),
})
</script>

<template>
  <div v-if="items.length > 1" class="bg-pick">
    <label for="recap-bg">{{ t('recap.bg') }}</label>
    <USelect id="recap-bg" v-model="value" :items="items" size="sm" class="bg-select" />
  </div>
</template>

<style scoped>
.bg-pick { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.9rem; font-size: var(--step--1); color: var(--mist); }
.bg-select { flex: 1; min-width: 0; }
</style>
