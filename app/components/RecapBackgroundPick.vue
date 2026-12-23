<script setup lang="ts">
import type { TripSummary } from '~/composables/useTravel'

// Choix du fond d'une image de récap : aucun, ou la couverture (floutée) d'un voyage. Vide = aucun fond.
const model = defineModel<string>({ default: '' })
const { t } = useI18n()
const { data: trips } = await useFetch<TripSummary[]>('/api/trips', { key: 'recap-bg-trips' })

const NONE = 'none'
const items = computed(() => [
  { label: t('recap.bgNone'), value: NONE },
  ...(trips.value ?? []).filter((x) => x.coverFile).map((x) => ({ label: x.title, value: x.coverFile as string })),
])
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
