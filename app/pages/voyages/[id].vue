<script setup lang="ts">
import type { StepPayload } from '~/components/StepForm.vue'
import {
  apiError,
  formatRange,
  photoUrl,
  placeKinds,
  transports,
  type Place,
  type PlaceKind,
  type Step,
  type TripDetail,
} from '~/composables/useTravel'

const route = useRoute()
const id = route.params.id as string

const { data: trip, refresh, error: loadError } = await useFetch<TripDetail>(`/api/trips/${id}`)
const { data: shapes } = useCountryShapes()

useHead({ title: () => `${trip.value?.title ?? 'Voyage'} · TrackMyTravels` })

const countries = computed(() =>
  (shapes.value?.features ?? [])
    .map((f) => ({ code: f.properties.code, name: f.properties.name }))
    .filter((c, i, all) => all.findIndex((x) => x.code === c.code) === i)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
)
const countryName = (code: string | null) => (code ? countries.value.find((c) => c.code === code)?.name ?? code : '')

// --- Voyage ---
const editingTrip = ref(false)
const tripForm = reactive({ title: '', status: 'planned' as 'planned' | 'done', startDate: '', endDate: '', description: '' })
const tripError = ref('')

function openTripEdit() {
  if (!trip.value) return
  Object.assign(tripForm, {
    title: trip.value.title,
    status: trip.value.status,
    startDate: trip.value.startDate ?? '',
    endDate: trip.value.endDate ?? '',
    description: trip.value.description ?? '',
  })
  tripError.value = ''
  editingTrip.value = true
}

async function saveTrip(body: Record<string, unknown>) {
  tripError.value = ''
  try {
    await $fetch(`/api/trips/${id}`, { method: 'PATCH', body })
    await refresh()
    editingTrip.value = false
  } catch (e) {
    tripError.value = apiError(e, 'Le voyage n’a pas pu être enregistré. Réessaie.')
  }
}

async function deleteTrip() {
  if (!trip.value || !confirm(`Supprimer « ${trip.value.title} », ses étapes et ses lieux ? C’est définitif.`)) return
  await $fetch(`/api/trips/${id}`, { method: 'DELETE' })
  await navigateTo('/voyages')
}

// --- Étapes ---
// null : aucun formulaire ; 'new' : ajout ; sinon l'id de l'étape modifiée.
const stepEditor = ref<'new' | string | null>(null)
const picked = ref<{ lat: number; lng: number; countryCode: string | null } | null>(null)
const stepError = ref('')
const saving = ref(false)
const activeStepId = ref<string | null>(null)

function openStepEditor(target: 'new' | string) {
  stepEditor.value = target
  picked.value = null
  stepError.value = ''
  activeStepId.value = target === 'new' ? null : target
}
function closeStepEditor() {
  stepEditor.value = null
  picked.value = null
}

const pickedForMap = computed(() => {
  if (picked.value) return picked.value
  const s = trip.value?.steps.find((x) => x.id === stepEditor.value)
  return s?.lat != null && s.lng != null ? { lat: s.lat, lng: s.lng } : null
})

async function submitStep(payload: StepPayload) {
  saving.value = true
  stepError.value = ''
  try {
    if (stepEditor.value === 'new') {
      await $fetch(`/api/trips/${id}/steps`, { method: 'POST', body: payload })
    } else {
      await $fetch(`/api/steps/${stepEditor.value}`, { method: 'PATCH', body: payload })
    }
    await refresh()
    closeStepEditor()
  } catch (e) {
    stepError.value = apiError(e, 'L’étape n’a pas pu être enregistrée. Réessaie.')
  } finally {
    saving.value = false
  }
}

async function deleteStep(step: Step) {
  if (!confirm(`Supprimer l’étape « ${step.name} » et ses lieux à voir ?`)) return
  await $fetch(`/api/steps/${step.id}`, { method: 'DELETE' })
  await refresh()
}

async function moveStep(index: number, delta: number) {
  if (!trip.value) return
  const ids = trip.value.steps.map((s) => s.id)
  const [moved] = ids.splice(index, 1)
  ids.splice(index + delta, 0, moved!)
  await $fetch(`/api/trips/${id}/order`, { method: 'PUT', body: { ids } })
  await refresh()
}

// --- Lieux à voir ---
const placeDrafts = reactive<Record<string, { name: string; kind: PlaceKind }>>({})
const draftFor = (stepId: string) => (placeDrafts[stepId] ??= { name: '', kind: 'visit' })
const placeFormOpen = ref<string | null>(null)
async function openPlaceForm(stepId: string) {
  placeFormOpen.value = stepId
  await nextTick()
  document.getElementById(`place-${stepId}`)?.focus()
}

async function addPlace(step: Step) {
  const draft = draftFor(step.id)
  if (!draft.name.trim()) return
  await $fetch(`/api/steps/${step.id}/places`, { method: 'POST', body: draft })
  draft.name = ''
  await refresh()
}
async function togglePlace(place: Place) {
  place.done = !place.done
  await $fetch(`/api/places/${place.id}`, { method: 'PATCH', body: { done: place.done } })
}
async function deletePlace(place: Place) {
  await $fetch(`/api/places/${place.id}`, { method: 'DELETE' })
  await refresh()
}

function selectStep(stepId: string) {
  activeStepId.value = stepId
  document.getElementById(`step-${stepId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

// Même motif que sur la carte (MapLibre exprime les pointillés en multiples de l'épaisseur du trait).
// --- Photos ---
const photos = computed(() => trip.value?.photos ?? [])
const photosOf = (stepId: string | null) => photos.value.filter((p) => p.stepId === stepId)
const viewerIndex = ref<number | null>(null)
const openPhoto = (photoId: string) => (viewerIndex.value = photos.value.findIndex((p) => p.id === photoId))

const fileInput = ref<HTMLInputElement>()
const uploadStepId = ref<string | null>(null)
const upload = reactive({ total: 0, done: 0, failed: [] as string[], running: false })
const dragging = ref(false)

function pickPhotos(stepId: string | null) {
  uploadStepId.value = stepId
  fileInput.value?.click()
}

// Envoie les photos une par une : le Pi n'a pas à tout traiter d'un coup, et on voit la progression.
async function uploadFiles(files: File[]) {
  const images = files.filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|avif|gif|tiff?)$/i.test(f.name))
  if (!images.length) return
  Object.assign(upload, { total: images.length, done: 0, failed: [], running: true })
  for (const file of images) {
    const body = new FormData()
    body.append('file', file)
    if (uploadStepId.value) body.append('stepId', uploadStepId.value)
    try {
      await $fetch(`/api/trips/${id}/photos`, { method: 'POST', body })
    } catch (e) {
      upload.failed.push(`${file.name} : ${apiError(e, 'envoi impossible')}`)
    }
    upload.done++
  }
  upload.running = false
  uploadStepId.value = null
  await refresh()
}

function onFilesChosen(e: Event) {
  const input = e.target as HTMLInputElement
  uploadFiles([...(input.files ?? [])])
  input.value = ''
}
function onDrop(e: DragEvent) {
  dragging.value = false
  uploadStepId.value = null
  uploadFiles([...(e.dataTransfer?.files ?? [])])
}

async function setCover(photoId: string) {
  await saveTrip({ coverPhotoId: photoId })
}

const dashSvg = (dash: number[]) => (dash.length < 2 ? undefined : dash.map((d) => d * 2.4).join(' '))
</script>

<template>
  <main v-if="trip" class="trip">
    <div class="content">
      <NuxtLink to="/voyages" class="back">Mes voyages</NuxtLink>

      <header v-if="!editingTrip" class="trip-head">
        <h1>{{ trip.title }}</h1>
        <p class="meta">
          <span class="status" :class="`status--${trip.status}`">{{ trip.status === 'done' ? 'Terminé' : 'Prévu' }}</span>
          <span>{{ formatRange(trip.startDate, trip.endDate) || 'Dates à définir' }}</span>
        </p>
        <p v-if="trip.description" class="description">{{ trip.description }}</p>
        <div class="trip-actions">
          <button class="btn" @click="openTripEdit">Modifier</button>
          <button v-if="trip.status === 'planned'" class="btn" @click="saveTrip({ status: 'done' })">
            Marquer comme terminé
          </button>
          <button v-else class="btn" @click="saveTrip({ status: 'planned' })">Repasser en prévu</button>
          <button class="btn btn--danger" @click="deleteTrip">Supprimer</button>
        </div>
      </header>

      <form v-else class="form trip-edit" @submit.prevent="saveTrip({ ...tripForm })">
        <label class="field">
          <span>Titre</span>
          <input v-model="tripForm.title" required maxlength="200">
        </label>
        <fieldset class="field">
          <legend>Ce voyage est</legend>
          <div class="choice">
            <label><input v-model="tripForm.status" type="radio" value="planned"> Prévu</label>
            <label><input v-model="tripForm.status" type="radio" value="done"> Déjà fait</label>
          </div>
        </fieldset>
        <div class="pair">
          <label class="field"><span>Départ <em>facultatif</em></span><input v-model="tripForm.startDate" type="date"></label>
          <label class="field"><span>Retour <em>facultatif</em></span><input v-model="tripForm.endDate" type="date"></label>
        </div>
        <label class="field">
          <span>Description <em>facultatif</em></span>
          <textarea v-model="tripForm.description" rows="3" />
        </label>
        <p v-if="tripError" class="error" role="alert">{{ tripError }}</p>
        <div class="trip-actions">
          <button class="btn btn--primary" type="submit">Enregistrer</button>
          <button class="btn btn--quiet" type="button" @click="editingTrip = false">Annuler</button>
        </div>
      </form>

      <section class="itinerary">
        <h2>Itinéraire</h2>
        <p v-if="!trip.steps.length && stepEditor !== 'new'" class="empty">
          Aucune étape. Ajoute la première ville ou le premier lieu de ton voyage.
        </p>

        <ol class="steps">
          <li v-for="(step, i) in trip.steps" :id="`step-${step.id}`" :key="step.id" class="step-item">
            <div v-if="step.transport" class="leg">
              <svg width="28" height="6" aria-hidden="true">
                <line x1="0" y1="3" x2="28" y2="3" :stroke-dasharray="dashSvg(transports[step.transport].dash)" />
              </svg>
              {{ transports[step.transport].label }}
            </div>

            <StepForm
              v-if="stepEditor === step.id"
              :step="step"
              :picked="picked"
              :countries="countries"
              :saving="saving"
              :error="stepError"
              @submit="submitStep"
              @cancel="closeStepEditor"
              @clear-pick="picked = null"
            />

            <article v-else class="step" :class="{ 'is-active': activeStepId === step.id }" @click="activeStepId = step.id">
              <span class="num" aria-hidden="true">{{ i + 1 }}</span>
              <div class="step-body">
                <h3>{{ step.name }}</h3>
                <p class="step-meta">
                  <span v-if="step.countryCode">{{ countryName(step.countryCode) }}</span>
                  <span v-if="formatRange(step.arrivalDate, step.departureDate)">
                    {{ formatRange(step.arrivalDate, step.departureDate) }}
                  </span>
                  <span v-if="step.lat == null" class="no-pos">Pas encore placée sur la carte</span>
                </p>
                <p v-if="step.accommodationName || step.accommodationAddress" class="stay">
                  Dort à {{ step.accommodationName }}<template v-if="step.accommodationName && step.accommodationAddress">, </template>{{ step.accommodationAddress }}
                </p>
                <p v-if="step.notes" class="notes">{{ step.notes }}</p>

                <div class="places">
                  <ul v-if="step.places.length">
                    <li v-for="p in step.places" :key="p.id" :class="{ done: p.done }">
                      <label>
                        <input type="checkbox" :checked="p.done" @change="togglePlace(p)">
                        <span>{{ p.name }}</span>
                      </label>
                      <span class="kind">{{ placeKinds[p.kind] }}</span>
                      <button class="btn btn--quiet btn--small" :aria-label="`Retirer ${p.name}`" @click="deletePlace(p)">
                        Retirer
                      </button>
                    </li>
                  </ul>
                  <form v-if="placeFormOpen === step.id" class="add-place" @submit.prevent="addPlace(step)">
                    <label class="visually-hidden" :for="`place-${step.id}`">Lieu à voir à {{ step.name }}</label>
                    <input :id="`place-${step.id}`" v-model="draftFor(step.id).name" placeholder="Ajouter un lieu à voir" maxlength="200">
                    <select v-model="draftFor(step.id).kind" aria-label="Type de lieu">
                      <option v-for="(label, key) in placeKinds" :key="key" :value="key">{{ label }}</option>
                    </select>
                    <button class="btn btn--small" type="submit">Ajouter</button>
                    <button class="btn btn--quiet btn--small" type="button" @click="placeFormOpen = null">Fermer</button>
                  </form>
                </div>

                <ul v-if="photosOf(step.id).length" class="strip" aria-label="Photos de l’étape">
                  <li v-for="ph in photosOf(step.id).slice(0, 6)" :key="ph.id">
                    <button class="thumb" @click.stop="openPhoto(ph.id)">
                      <img :src="photoUrl(ph)" :alt="ph.caption ?? `Photo à ${step.name}`" loading="lazy">
                    </button>
                  </li>
                  <li v-if="photosOf(step.id).length > 6">
                    <button class="thumb thumb--more" @click.stop="openPhoto(photosOf(step.id)[6]!.id)">
                      +{{ photosOf(step.id).length - 6 }}
                    </button>
                  </li>
                </ul>

                <div class="step-actions">
                  <button class="btn btn--quiet btn--small" @click.stop="pickPhotos(step.id)">Ajouter des photos</button>
                  <button v-if="placeFormOpen !== step.id" class="btn btn--quiet btn--small" @click.stop="openPlaceForm(step.id)">
                    Ajouter un lieu à voir
                  </button>
                  <button class="btn btn--quiet btn--small" @click.stop="openStepEditor(step.id)">Modifier</button>
                  <button v-if="i > 0" class="btn btn--quiet btn--small" aria-label="Monter l’étape" title="Monter" @click.stop="moveStep(i, -1)">↑</button>
                  <button v-if="i < trip.steps.length - 1" class="btn btn--quiet btn--small" aria-label="Descendre l’étape" title="Descendre" @click.stop="moveStep(i, 1)">↓</button>
                  <button class="btn btn--danger btn--small" @click.stop="deleteStep(step)">Supprimer</button>
                </div>
              </div>
            </article>
          </li>
        </ol>

        <StepForm
          v-if="stepEditor === 'new'"
          :picked="picked"
          :countries="countries"
          :saving="saving"
          :error="stepError"
          @submit="submitStep"
          @cancel="closeStepEditor"
          @clear-pick="picked = null"
        />
        <button v-else class="btn btn--primary add-step" @click="openStepEditor('new')">Ajouter une étape</button>
      </section>

      <section
        class="photos"
        :class="{ 'is-dragging': dragging }"
        @dragover.prevent="dragging = true"
        @dragleave.self="dragging = false"
        @drop.prevent="onDrop"
      >
        <h2>Photos</h2>
        <p class="photos-intro">
          Glisse tes photos ici ou choisis-les. Celles qui ont une position GPS ou une date se rangent toutes seules
          dans la bonne étape.
        </p>
        <button class="btn btn--primary" :disabled="upload.running" @click="pickPhotos(null)">Ajouter des photos</button>
        <input ref="fileInput" type="file" accept="image/*" multiple hidden @change="onFilesChosen">

        <div v-if="upload.total" class="progress" aria-live="polite">
          <template v-if="upload.running">
            Envoi en cours : {{ upload.done }} sur {{ upload.total }}
            <progress :value="upload.done" :max="upload.total" />
          </template>
          <template v-else>
            {{ upload.total - upload.failed.length }} photo{{ upload.total - upload.failed.length > 1 ? 's' : '' }} ajoutée{{ upload.total - upload.failed.length > 1 ? 's' : '' }}.
          </template>
          <ul v-if="upload.failed.length" class="error">
            <li v-for="f in upload.failed" :key="f">{{ f }}</li>
          </ul>
        </div>

        <template v-if="photosOf(null).length">
          <h3>Sans étape</h3>
          <ul class="grid">
            <li v-for="ph in photosOf(null)" :key="ph.id">
              <button class="thumb" @click="openPhoto(ph.id)">
                <img :src="photoUrl(ph)" :alt="ph.caption ?? 'Photo du voyage'" loading="lazy">
              </button>
            </li>
          </ul>
        </template>
        <p v-else-if="photos.length" class="photos-all-sorted">
          Tes {{ photos.length }} photos sont rangées dans les étapes.
        </p>
      </section>
    </div>

    <div class="map-stage">
      <TripMap
        v-if="shapes"
        :shapes="shapes"
        :steps="trip.steps"
        :picking="stepEditor !== null"
        :picked="pickedForMap"
        :active-step-id="activeStepId"
        :photos="photos"
        @pick="picked = $event"
        @select="selectStep"
        @open-photo="openPhoto"
      />
      <p v-if="stepEditor !== null" class="pick-hint">Clique sur la carte pour placer l’étape</p>
    </div>
    <PhotoViewer
      v-if="viewerIndex !== null && photos[viewerIndex]"
      :photos="photos"
      :index="viewerIndex"
      :steps="trip.steps"
      :cover-photo-id="trip.coverPhotoId"
      @close="viewerIndex = null"
      @navigate="viewerIndex = $event"
      @changed="refresh()"
      @set-cover="setCover"
    />
  </main>

  <main v-else class="missing">
    <h1>Voyage introuvable</h1>
    <p>{{ loadError?.statusCode === 404 ? 'Ce voyage n’existe pas ou a été supprimé.' : 'Le serveur ne répond pas. Réessaie dans un instant.' }}</p>
    <NuxtLink to="/voyages" class="btn">Revenir à mes voyages</NuxtLink>
  </main>
</template>

<style scoped>
.trip {
  display: grid;
  grid-template-columns: minmax(340px, 38rem) 1fr;
  height: calc(100dvh - 3.4rem);
}
.content { overflow-y: auto; padding: 1.5rem 1.5rem 4rem; min-width: 0; }
.map-stage { position: relative; }

.back { color: var(--mist); text-decoration: none; }
.back::before { content: '‹ '; }

.trip-head { margin: 0.5rem 0 2.5rem; }
h1 { font-size: var(--step-4); font-variation-settings: 'wdth' 80; font-weight: 700; letter-spacing: -0.02em; }
.meta { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; color: var(--mist); margin: 0.6rem 0 0; }
.status { border-radius: 999px; padding: 0.1rem 0.65rem; font-size: var(--step--1); font-weight: 700; }
.status--done { background: var(--sand); color: var(--abyss); }
.status--planned {
  border: 1px solid var(--sand);
  color: var(--sand);
  background: repeating-linear-gradient(-45deg, rgb(232 210 162 / 0.18) 0 2px, transparent 2px 6px);
}
.description { margin: 1rem 0 0; max-width: 34rem; white-space: pre-line; }
.trip-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 1.25rem; }
.trip-edit { margin: 1rem 0 2.5rem; }

.itinerary h2 { font-size: var(--step-2); margin-bottom: 1rem; }
.empty { color: var(--mist); }

.steps { list-style: none; margin: 0 0 1.5rem; padding: 0; }
.step-item + .step-item { margin-top: 0.25rem; }

/* Trajet entre deux étapes : même motif que sur la carte */
.leg {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  color: var(--glow);
  font-size: var(--step--1);
  padding: 0.35rem 0 0.35rem 0.25rem;
}
.leg svg line { stroke: var(--glow); stroke-width: 2.4; }

.step {
  display: grid;
  grid-template-columns: 2rem 1fr;
  gap: 0.75rem;
  padding: 0.75rem 0.75rem 0.75rem 0;
  border-radius: 8px;
}
.step.is-active { background: rgb(127 230 211 / 0.06); }
.num {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid var(--glow);
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: var(--step--1);
  margin-top: 0.1rem;
}
.step.is-active .num { background: var(--glow); color: var(--abyss); }
.step-body { min-width: 0; }
.step h3 { font-size: var(--step-1); }
.step-meta { display: flex; flex-wrap: wrap; column-gap: 1rem; color: var(--mist); margin: 0.2rem 0 0; }
.no-pos { color: var(--sand); }
.stay { margin: 0.5rem 0 0; }
.notes { margin: 0.5rem 0 0; color: var(--mist); white-space: pre-line; }

.places { margin-top: 0.5rem; }
.places:not(:has(li, form)) { display: none; }
.places ul { list-style: none; margin: 0 0 0.5rem; padding: 0; }
.places li { display: flex; align-items: center; gap: 0.6rem; padding: 0.15rem 0; }
.places li label { display: flex; align-items: center; gap: 0.5rem; flex: 1; cursor: pointer; }
.places li input { accent-color: var(--glow); width: 1rem; height: 1rem; }
.places li.done span:not(.kind) { text-decoration: line-through; text-decoration-color: var(--glow); color: var(--mist); }
.kind { color: var(--mist); font-size: var(--step--1); }
.add-place { display: flex; flex-wrap: wrap; gap: 0.4rem; }
.add-place input, .add-place select {
  background: var(--ocean);
  border: 1px solid var(--shoal);
  border-radius: 6px;
  padding: 0.3rem 0.6rem;
  font-size: var(--step--1);
  color-scheme: dark;
}
.add-place input { flex: 1 1 12rem; min-width: 0; }

.step-actions { display: flex; flex-wrap: wrap; gap: 0.25rem; margin-top: 0.6rem; margin-left: -0.6rem; }
.add-step { margin-top: 0.5rem; }

.strip { list-style: none; margin: 0.75rem 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem; }
.thumb {
  display: block;
  padding: 0;
  border: 0;
  border-radius: 4px;
  overflow: hidden;
  cursor: zoom-in;
  background: var(--shoal);
}
.strip .thumb { width: 4.5rem; height: 4.5rem; }
.thumb img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.3s; }
.thumb:hover img { transform: scale(1.05); }
.thumb--more { display: grid; place-items: center; color: var(--sand); font-weight: 700; }

.photos { margin-top: 3rem; padding: 1rem; margin-left: -1rem; margin-right: -1rem; border: 1px dashed transparent; border-radius: 10px; }
.photos.is-dragging { border-color: var(--glow); background: rgb(127 230 211 / 0.05); }
.photos h2 { font-size: var(--step-2); margin-bottom: 0.5rem; }
.photos h3 { font-size: var(--step-0); color: var(--mist); margin: 1.5rem 0 0.5rem; }
.photos-intro { color: var(--mist); margin: 0 0 1rem; max-width: 34rem; }
.photos-all-sorted { color: var(--mist); margin: 1rem 0 0; }
.progress { margin-top: 1rem; }
.progress progress { display: block; width: 100%; max-width: 20rem; margin-top: 0.4rem; accent-color: var(--glow); }
.progress ul { margin: 0.5rem 0 0; padding-left: 1.2rem; }
.grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(7rem, 1fr)); gap: 0.4rem; }
.grid .thumb { width: 100%; aspect-ratio: 1; }

.pick-hint {
  position: absolute;
  top: 1rem;
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  background: var(--abyss);
  border: 1px solid var(--sand);
  color: var(--sand);
  border-radius: 999px;
  padding: 0.35rem 0.9rem;
  pointer-events: none;
}

.missing { max-width: 36rem; margin: 3rem auto; padding: 0 1.5rem; }
.missing p { color: var(--mist); }

@media (max-width: 860px) {
  .trip { display: flex; flex-direction: column-reverse; height: auto; }
  .map-stage { height: 45vh; position: sticky; top: 0; z-index: 1; }
  .content { overflow: visible; }
}
</style>
