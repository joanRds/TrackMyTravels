<script setup lang="ts">
import type { CountryCollection } from '~/composables/useCountries'
import type { YearRecapData } from '~/utils/yearRecap'

const props = defineProps<{ years: string[]; shapes: CountryCollection | null | undefined }>()
const open = defineModel<boolean>('open', { default: false })
const year = defineModel<string>('year', { default: '' })

const { t } = useI18n()
const yearItems = computed(() => [...props.years].reverse().map((y) => ({ label: y, value: y })))

const background = ref('')
const loading = ref(false)
const error = ref('')
const blob = shallowRef<Blob | null>(null)
const url = ref('')
const canShare = ref(false)
const empty = ref(false)
let run = 0

async function generate() {
  if (!props.shapes || !year.value) return
  const mine = ++run
  loading.value = true
  error.value = ''
  empty.value = false
  try {
    const data = await $fetch<YearRecapData>('/api/wrapped', { query: { year: year.value } })
    if (!data.trips) {
      empty.value = true
      blob.value = null
      return
    }
    const { renderYearRecap } = await import('~/utils/yearRecap')
    const img = await renderYearRecap(data, props.shapes, { background: background.value })
    if (mine !== run) return
    blob.value = img
    if (url.value) URL.revokeObjectURL(url.value)
    url.value = URL.createObjectURL(img)
    const file = new File([img], `trackmytravels-${year.value}.png`, { type: 'image/png' })
    canShare.value = !!navigator.canShare?.({ files: [file] })
  } catch {
    if (mine === run) error.value = t('wrapped.error')
  } finally {
    if (mine === run) loading.value = false
  }
}

watch([open, year, background], () => open.value && generate(), { immediate: true })
onBeforeUnmount(() => url.value && URL.revokeObjectURL(url.value))

function download() {
  if (!blob.value) return
  const a = document.createElement('a')
  a.href = url.value
  a.download = `trackmytravels-${year.value}.png`
  a.click()
}

async function share() {
  if (!blob.value) return
  const file = new File([blob.value], `trackmytravels-${year.value}.png`, { type: 'image/png' })
  try {
    await navigator.share({ files: [file], title: t('wrapped.shareTitle', { year: year.value }) })
  } catch {
    // Partage annulé : rien à faire.
  }
}
</script>

<template>
  <UModal v-model:open="open" :title="t('wrapped.title')" :description="t('wrapped.desc')" :ui="{ content: 'max-w-md' }">
    <template #body>
      <div class="pick">
        <label for="wrapped-year">{{ t('wrapped.year') }}</label>
        <USelect id="wrapped-year" v-model="year" :items="yearItems" size="sm" class="w-28" />
      </div>
      <RecapBackgroundPick v-model="background" :year="year" />
      <div class="preview">
        <img v-if="url && !loading && !empty" :src="url" :alt="t('wrapped.alt', { year })" class="story">
        <div v-else-if="empty" class="state">{{ t('wrapped.empty', { year }) }}</div>
        <div v-else-if="error" class="state">{{ error }}</div>
        <div v-else class="state"><UIcon name="i-lucide-loader-circle" class="spin" /> {{ t('recap.creating') }}</div>
      </div>
    </template>
    <template #footer>
      <UButton icon="i-lucide-download" :label="t('recap.download')" :disabled="!blob || loading" @click="download" />
      <UButton v-if="canShare" color="neutral" variant="outline" icon="i-lucide-share-2" :label="t('recap.share')" :disabled="!blob || loading" @click="share" />
      <UButton v-if="error" color="neutral" variant="outline" :label="t('recap.retry')" @click="generate" />
      <UButton color="neutral" variant="ghost" :label="t('recap.close')" @click="open = false" />
    </template>
  </UModal>
</template>

<style scoped>
.pick { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.9rem; font-size: var(--step--1); color: var(--mist); }
.preview { display: grid; place-items: center; }
.story { width: min(100%, 22rem); aspect-ratio: 9 / 16; border-radius: 12px; box-shadow: 0 8px 30px rgb(0 0 0 / 0.45); }
.state { aspect-ratio: 9 / 16; width: min(100%, 22rem); display: grid; place-items: center; color: var(--mist); text-align: center; padding: 1rem; }
.spin { animation: spin 1s linear infinite; margin-right: 0.4rem; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
</style>
