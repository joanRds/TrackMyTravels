<script setup lang="ts">
import type { CountryCollection } from '~/composables/useCountries'
import type { TripDetail } from '~/composables/useTravel'

const props = defineProps<{ trip: TripDetail; shapes: CountryCollection | null | undefined }>()
const open = defineModel<boolean>('open', { default: false })

const { t } = useI18n()
const options = useLabelPrefs('recap')
// Étapes retirées de l'image (toutes incluses par défaut).
const background = ref('')
const excluded = ref(new Set<string>())
const includedCount = computed(() => props.trip.steps.length - excluded.value.size)
function toggleStep(id: string, on: boolean) {
  const next = new Set(excluded.value)
  if (on) next.delete(id)
  else next.add(id)
  excluded.value = next
}
const tripForImage = computed<TripDetail>(() => ({ ...props.trip, steps: props.trip.steps.filter((s) => !excluded.value.has(s.id)) }))

const loading = ref(false)
const error = ref('')
const blob = shallowRef<Blob | null>(null)
const url = ref('')
const canShare = ref(false)

async function generate() {
  if (!props.shapes) return
  loading.value = true
  error.value = ''
  try {
    const { renderTripRecap } = await import('~/utils/tripRecap')
    blob.value = await renderTripRecap(tripForImage.value, props.shapes, { numbers: options.numbers, names: options.names, background: background.value })
    if (url.value) URL.revokeObjectURL(url.value)
    url.value = URL.createObjectURL(blob.value)
  } catch {
    error.value = t('recap.error')
  } finally {
    loading.value = false
  }
}

watch(open, async (v) => {
  if (!v) return
  await generate()
  const { recapFileName } = await import('~/utils/tripRecap')
  const file = new File([blob.value!], recapFileName(props.trip.title), { type: 'image/png' })
  canShare.value = !!navigator.canShare?.({ files: [file] })
})
// Changer une option redessine l'image.
watch(() => [options.numbers, options.names, excluded.value, background.value], () => open.value && generate())
onBeforeUnmount(() => url.value && URL.revokeObjectURL(url.value))

async function fileName() {
  return (await import('~/utils/tripRecap')).recapFileName(props.trip.title)
}

async function download() {
  if (!blob.value) return
  const a = document.createElement('a')
  a.href = url.value
  a.download = await fileName()
  a.click()
}

async function share() {
  if (!blob.value) return
  const file = new File([blob.value], await fileName(), { type: 'image/png' })
  try {
    await navigator.share({ files: [file], title: props.trip.title })
  } catch {
    // Partage annulé : rien à faire.
  }
}
</script>

<template>
  <UModal v-model:open="open" :title="t('recap.title')" :description="t('recap.desc')" :ui="{ content: 'max-w-md' }">
    <template #body>
      <div class="options">
        <USwitch v-model="options.numbers" :label="t('recap.numbers')" size="sm" />
        <USwitch v-model="options.names" :label="t('recap.names')" size="sm" />
      </div>
      <RecapBackgroundPick v-model="background" :year="(trip.startDate ?? trip.endDate)?.slice(0, 4)" />
      <details v-if="trip.steps.length > 1" class="steps-pick">
        <summary>{{ t('recap.stepsInImage', { n: includedCount, total: trip.steps.length }) }}</summary>
        <ul>
          <li v-for="(s, i) in trip.steps" :key="s.id">
            <UCheckbox
              :model-value="!excluded.has(s.id)"
              :label="`${i + 1}. ${s.name}`"
              :disabled="!excluded.has(s.id) && includedCount <= 1"
              size="sm"
              @update:model-value="toggleStep(s.id, !!$event)"
            />
          </li>
        </ul>
      </details>
      <div class="preview">
        <img v-if="url" :src="url" :alt="t('recap.alt', { title: trip.title })" class="story">
        <div v-else-if="error" class="state">{{ error }}</div>
        <div v-else class="state"><UIcon name="i-lucide-loader-circle" class="spin" /> {{ t('recap.creating') }}</div>
      </div>
    </template>
    <template #footer>
      <UButton icon="i-lucide-download" :label="t('recap.download')" :disabled="!blob" @click="download" />
      <UButton v-if="canShare" color="neutral" variant="outline" icon="i-lucide-share-2" :label="t('recap.share')" :disabled="!blob" @click="share" />
      <UButton v-if="error" color="neutral" variant="outline" :label="t('recap.retry')" @click="generate" />
      <UButton color="neutral" variant="ghost" :label="t('recap.close')" @click="open = false" />
    </template>
  </UModal>
</template>

<style scoped>
.options { display: flex; flex-wrap: wrap; gap: 0.5rem 1.25rem; margin-bottom: 0.9rem; }
.steps-pick { margin-bottom: 0.9rem; font-size: var(--step--1); }
.steps-pick summary { cursor: pointer; color: var(--mist); }
.steps-pick ul { list-style: none; margin: 0.5rem 0 0; padding: 0; max-height: 11rem; overflow-y: auto; display: flex; flex-direction: column; gap: 0.35rem; }
.preview { display: grid; place-items: center; }
.story { width: min(100%, 22rem); aspect-ratio: 9 / 16; border-radius: 12px; box-shadow: 0 8px 30px rgb(0 0 0 / 0.45); }
.state { aspect-ratio: 9 / 16; width: min(100%, 22rem); display: grid; place-items: center; color: var(--mist); text-align: center; padding: 1rem; }
.spin { animation: spin 1s linear infinite; margin-right: 0.4rem; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
</style>
