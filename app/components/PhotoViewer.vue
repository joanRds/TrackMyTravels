<script setup lang="ts">
import { apiError, formatPhotoDate, photoUrl, type Photo, type Step } from '~/composables/useTravel'

const props = defineProps<{
  photos: Photo[]
  index: number
  steps: Step[]
  coverPhotoId: string | null
}>()
const emit = defineEmits<{
  close: []
  navigate: [index: number]
  changed: []
  setCover: [photoId: string]
}>()

const photo = computed(() => props.photos[props.index]!)
const caption = ref('')
const error = ref('')
const { t } = useI18n()
const confirm = useConfirm()
const toast = useToast()
// Pendant une confirmation, le clavier appartient à la modale.
const confirming = ref(false)
const stepItems = computed(() => [
  { label: t('photo.noStep'), value: 'none' },
  ...props.steps.map((s, i) => ({ label: `${i + 1}. ${s.name}`, value: s.id })),
])
const stepName = (id: string | null) => props.steps.find((s) => s.id === id)?.name

watch(
  photo,
  (p) => {
    caption.value = p?.caption ?? ''
    error.value = ''
  },
  { immediate: true },
)

async function save(body: Partial<Pick<Photo, 'caption' | 'stepId'>>) {
  error.value = ''
  try {
    await $fetch(`/api/photos/${photo.value.id}`, { method: 'PATCH', body })
    Object.assign(photo.value, body)
    emit('changed')
  } catch (e) {
    error.value = apiError(e, t('photo.saveError'))
  }
}

function saveCaption() {
  const value = caption.value.trim() || null
  if (value !== (photo.value.caption ?? null)) save({ caption: value })
}

async function remove() {
  confirming.value = true
  const ok = await confirm({ title: t('photo.deleteTitle'), description: t('photo.final'), confirmLabel: t('photo.delete'), danger: true })
  confirming.value = false
  if (!ok) return
  await $fetch(`/api/photos/${photo.value.id}`, { method: 'DELETE' })
  toast.add({ title: t('photo.deleted'), color: 'neutral', icon: 'i-lucide-trash-2' })
  if (props.photos.length <= 1) emit('close')
  else if (props.index >= props.photos.length - 1) emit('navigate', props.index - 1)
  emit('changed')
}

const prev = () => props.index > 0 && emit('navigate', props.index - 1)
const next = () => props.index < props.photos.length - 1 && emit('navigate', props.index + 1)

function onKey(e: KeyboardEvent) {
  if (confirming.value || (e.target as HTMLElement)?.closest('textarea, input, [role="listbox"], [role="combobox"]')) return
  if (e.key === 'Escape') emit('close')
  if (e.key === 'ArrowLeft') prev()
  if (e.key === 'ArrowRight') next()
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
  document.body.style.overflow = 'hidden'
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>

<template>
  <div class="viewer" role="dialog" aria-modal="true" :aria-label="t('photo.dialog')" @click.self="emit('close')">
    <div class="stage" @click.self="emit('close')">
      <UButton v-if="index > 0" class="nav nav--prev" color="neutral" variant="solid" size="xl" icon="i-lucide-chevron-left" :aria-label="t('photo.prev')" @click="prev" />
      <img :key="photo.id" :src="photoUrl(photo, 'large')" :alt="photo.caption ?? t('photo.alt')" :width="photo.width ?? undefined" :height="photo.height ?? undefined">
      <UButton v-if="index < photos.length - 1" class="nav nav--next" color="neutral" variant="solid" size="xl" icon="i-lucide-chevron-right" :aria-label="t('photo.next')" @click="next" />
    </div>

    <aside class="side">
      <div class="side-head">
        <p class="count">{{ t('photo.count', { n: index + 1, total: photos.length }) }}</p>
        <UButton color="neutral" variant="ghost" icon="i-lucide-x" :label="t('photo.close')" autofocus @click="emit('close')" />
      </div>

      <p v-if="photo.takenAt" class="when">{{ t('photo.takenOn', { date: formatPhotoDate(photo.takenAt) }) }}</p>
      <p v-if="photo.lat != null" class="where">{{ t('photo.gps') }}</p>

      <UFormField :label="t('photo.caption')">
        <UTextarea v-model="caption" :rows="3" autoresize :placeholder="t('photo.captionPlaceholder')" class="w-full" @blur="saveCaption" />
      </UFormField>

      <UFormField :label="t('photo.step')">
        <USelect
          :model-value="photo.stepId ?? 'none'"
          :items="stepItems"
          value-key="value"
          icon="i-lucide-map-pin"
          class="w-full"
          @update:model-value="(v) => save({ stepId: v === 'none' ? null : (v as string) })"
        />
      </UFormField>

      <UAlert v-if="error" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="error" />

      <div class="actions">
        <UButton v-if="coverPhotoId !== photo.id" color="neutral" variant="outline" icon="i-lucide-image" :label="t('photo.useCover')" @click="emit('setCover', photo.id)" />
        <UBadge v-else color="primary" variant="subtle" icon="i-lucide-star" :label="t('photo.cover')" />
        <UButton color="error" variant="ghost" icon="i-lucide-trash-2" :label="t('photo.delete')" @click="remove" />
      </div>
      <p v-if="!stepName(photo.stepId)" class="hint">{{ t('photo.pickStep') }}</p>
    </aside>
  </div>
</template>

<style scoped>
.viewer {
  position: fixed;
  inset: 0;
  z-index: 40;
  background: var(--abyss);
  display: grid;
  grid-template-columns: 1fr 22rem;
}
.stage { position: relative; display: grid; place-items: center; padding: 2rem; min-height: 0; }
.stage img {
  max-width: 100%;
  max-height: calc(100dvh - 4rem);
  width: auto;
  height: auto;
  object-fit: contain;
  border-radius: 4px;
  box-shadow: 0 0 60px rgb(127 230 211 / 0.08);
}
.nav { position: absolute; top: 50%; transform: translateY(-50%); border-radius: 999px; }
.nav--prev { left: 1rem; }
.nav--next { right: 1rem; }

.side {
  border-left: 1px solid var(--shoal);
  padding: 1.25rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  overflow-y: auto;
}
.side-head { display: flex; justify-content: space-between; align-items: center; }
.count { margin: 0; color: var(--mist); font-variant-numeric: tabular-nums; }
.when { margin: 0; font-family: var(--font-display); font-size: var(--step-1); }
.where { margin: -0.6rem 0 0; color: var(--glow); font-size: var(--step--1); }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.hint { margin: 0; color: var(--mist); font-size: var(--step--1); }

@media (max-width: 800px) {
  .viewer { grid-template-columns: 1fr; grid-template-rows: 1fr auto; }
  .stage { padding: 0.5rem; }
  .stage img { max-height: 60dvh; }
  .side { border-left: 0; border-top: 1px solid var(--shoal); max-height: 40dvh; }
}
</style>
