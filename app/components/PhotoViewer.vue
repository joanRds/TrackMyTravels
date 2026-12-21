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
const closeBtn = ref<HTMLButtonElement>()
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
    error.value = apiError(e, 'La modification n’a pas pu être enregistrée. Réessaie.')
  }
}

function saveCaption() {
  const value = caption.value.trim() || null
  if (value !== (photo.value.caption ?? null)) save({ caption: value })
}

async function remove() {
  if (!confirm('Supprimer cette photo ? C’est définitif.')) return
  await $fetch(`/api/photos/${photo.value.id}`, { method: 'DELETE' })
  if (props.photos.length <= 1) emit('close')
  else if (props.index >= props.photos.length - 1) emit('navigate', props.index - 1)
  emit('changed')
}

const prev = () => props.index > 0 && emit('navigate', props.index - 1)
const next = () => props.index < props.photos.length - 1 && emit('navigate', props.index + 1)

function onKey(e: KeyboardEvent) {
  if ((e.target as HTMLElement)?.closest('textarea, select, input')) return
  if (e.key === 'Escape') emit('close')
  if (e.key === 'ArrowLeft') prev()
  if (e.key === 'ArrowRight') next()
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
  document.body.style.overflow = 'hidden'
  closeBtn.value?.focus()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>

<template>
  <div class="viewer" role="dialog" aria-modal="true" aria-label="Photo" @click.self="emit('close')">
    <div class="stage" @click.self="emit('close')">
      <button v-if="index > 0" class="nav nav--prev" aria-label="Photo précédente" @click="prev">‹</button>
      <img :key="photo.id" :src="photoUrl(photo, 'large')" :alt="photo.caption ?? 'Photo du voyage'" :width="photo.width ?? undefined" :height="photo.height ?? undefined">
      <button v-if="index < photos.length - 1" class="nav nav--next" aria-label="Photo suivante" @click="next">›</button>
    </div>

    <aside class="side">
      <div class="side-head">
        <p class="count">{{ index + 1 }} sur {{ photos.length }}</p>
        <button ref="closeBtn" class="btn btn--quiet" @click="emit('close')">Fermer</button>
      </div>

      <p v-if="photo.takenAt" class="when">Prise le {{ formatPhotoDate(photo.takenAt) }}</p>
      <p v-if="photo.lat != null" class="where">Position GPS enregistrée, visible sur la carte.</p>

      <label class="field">
        <span>Légende</span>
        <textarea v-model="caption" rows="3" placeholder="Ce qu’il se passait ce jour-là…" @blur="saveCaption" />
      </label>

      <label class="field">
        <span>Étape</span>
        <select :value="photo.stepId" @change="save({ stepId: ($event.target as HTMLSelectElement).value || null })">
          <option value="">Aucune étape</option>
          <option v-for="(s, i) in steps" :key="s.id" :value="s.id">{{ i + 1 }}. {{ s.name }}</option>
        </select>
      </label>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <div class="actions">
        <button v-if="coverPhotoId !== photo.id" class="btn" @click="emit('setCover', photo.id)">Utiliser en couverture</button>
        <p v-else class="is-cover">Photo de couverture du voyage</p>
        <button class="btn btn--danger" @click="remove">Supprimer la photo</button>
      </div>
      <p v-if="!stepName(photo.stepId)" class="hint">Choisis une étape pour la ranger dans l’itinéraire.</p>
    </aside>
  </div>
</template>

<style scoped>
.viewer {
  position: fixed;
  inset: 0;
  z-index: 50;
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
.nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 3rem;
  height: 3rem;
  border-radius: 50%;
  border: 1px solid var(--shoal);
  background: var(--abyss);
  font-size: 1.8rem;
  line-height: 1;
  cursor: pointer;
}
.nav:hover { border-color: var(--glow); color: var(--glow); }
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
.is-cover { margin: 0; color: var(--sand); }
.hint { margin: 0; color: var(--mist); font-size: var(--step--1); }

@media (max-width: 800px) {
  .viewer { grid-template-columns: 1fr; grid-template-rows: 1fr auto; }
  .stage { padding: 0.5rem; }
  .stage img { max-height: 60dvh; }
  .side { border-left: 0; border-top: 1px solid var(--shoal); max-height: 40dvh; }
  .nav { width: 2.5rem; height: 2.5rem; }
}
</style>
