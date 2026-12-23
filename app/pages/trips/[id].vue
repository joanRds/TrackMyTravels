<script setup lang="ts">
import { airlineName } from '~~/shared/utils/airlines'
import type { StepPayload } from '~/components/StepForm.vue'
import type { TripForm } from '~/components/TripFields.vue'
import {
  apiError,
  formatRange,
  photoUrl,
  placeKinds,
  transports,
  moodLabel,
  weatherIcon,
  weatherSummary,
  type Place,
  type PlaceKind,
  type Step,
  type TripDetail,
} from '~/composables/useTravel'

const { t } = useI18n()
const route = useRoute()
const id = route.params.id as string

const { data: trip, refresh, error: loadError } = await useFetch<TripDetail>(`/api/trips/${id}`)
const { data: shapes } = useCountryShapes()

useHead({ title: () => `${trip.value?.title ?? t('trip.defaultTitle')} · TrackMyTravels` })

const countries = computed(() =>
  (shapes.value?.features ?? [])
    .map((f) => ({ code: f.properties.code, name: countryName(f.properties.code, f.properties.name) }))
    .filter((c, i, all) => all.findIndex((x) => x.code === c.code) === i)
    .sort((a, b) => localeSort(a.name, b.name)),
)
const nameOfCountry = (code: string | null) => (code ? countries.value.find((c) => c.code === code)?.name ?? code : '')

// --- Voyage ---
const recapOpen = ref(false)
const labels = useLabelPrefs('map')
const editingTrip = ref(false)
const tripForm = ref<TripForm>({ title: '', status: 'planned', startDate: '', endDate: '', description: '' })
const confirm = useConfirm()
const toast = useToast()
const tripError = ref('')

function openTripEdit() {
  if (!trip.value) return
  Object.assign(tripForm.value, {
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
    tripError.value = apiError(e, t('trip.saveError'))
  }
}

const tripMenu = computed(() => [[
  { label: t('trip.delete'), icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: deleteTrip },
]])

async function deleteTrip() {
  if (!trip.value) return
  const ok = await confirm({
    title: t('trip.deleteTitle', { title: trip.value.title }),
    description: t('trip.deleteDesc'),
    confirmLabel: t('trip.deleteConfirm'),
    danger: true,
  })
  if (!ok) return
  await $fetch(`/api/trips/${id}`, { method: 'DELETE' })
  toast.add({ title: t('trip.deleted'), color: 'neutral', icon: 'i-lucide-trash-2' })
  await navigateTo('/trips')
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
    const wasNew = stepEditor.value === 'new'
    const editedId = stepEditor.value
    await refresh()
    closeStepEditor()
    // Le formulaire disparaît et la page raccourcit : on reste là où on était, devant « Ajouter une étape »
    // (ou devant l'étape qu'on vient de modifier).
    await nextTick()
    const target = wasNew ? document.querySelector('.add-step') : document.getElementById(`step-${editedId}`)
    target?.scrollIntoView({ block: wasNew ? 'center' : 'nearest' })
  } catch (e) {
    stepError.value = apiError(e, t('trip.stepSaveError'))
  } finally {
    saving.value = false
  }
}

// Journal : les longs textes sont repliés, un clic les déplie.
const openJournals = ref(new Set<string>())
const isLongJournal = (j: string) => j.length > 320 || j.split('\n').length > 5
function toggleJournal(stepId: string) {
  const next = new Set(openJournals.value)
  if (!next.delete(stepId)) next.add(stepId)
  openJournals.value = next
}

const canHaveWeather = (s: Step) => s.lat != null && s.lng != null && !!(s.arrivalDate || s.departureDate)
const weatherLoading = ref<string | null>(null)
async function refreshWeather(step: Step) {
  weatherLoading.value = step.id
  try {
    await $fetch(`/api/steps/${step.id}/weather`, { method: 'POST' })
    await refresh()
  } finally {
    weatherLoading.value = null
  }
}

async function deleteStep(step: Step) {
  const ok = await confirm({
    title: t('trip.stepDeleteTitle', { name: step.name }),
    description: t('trip.stepDeleteDesc'),
    confirmLabel: t('trip.stepDeleteConfirm'),
    danger: true,
  })
  if (!ok) return
  await $fetch(`/api/steps/${step.id}`, { method: 'DELETE' })
  toast.add({ title: t('trip.stepDeleted'), color: 'neutral', icon: 'i-lucide-trash-2' })
  await refresh()
}

// On ne déplace une étape qu'au-dessus ou au-dessous d'une étape qui a la même date d'arrivée
// (deux étapes sans date peuvent aussi s'échanger : rien ne les départage).
function canMove(index: number, delta: number) {
  const other = trip.value?.steps[index + delta]
  const step = trip.value?.steps[index]
  return !!other && !!step && (other.arrivalDate ?? null) === (step.arrivalDate ?? null)
}
function moveHint(index: number, delta: number) {
  const other = trip.value?.steps[index + delta]
  if (!other) return delta < 0 ? t('trip.first') : t('trip.last')
  return canMove(index, delta) ? (delta < 0 ? t('trip.up') : t('trip.down')) : t('trip.cannotSwap')
}

async function moveStep(index: number, delta: number) {
  if (!canMove(index, delta)) return
  if (!trip.value) return
  const ids = trip.value.steps.map((s) => s.id)
  const [moved] = ids.splice(index, 1)
  ids.splice(index + delta, 0, moved!)
  await $fetch(`/api/trips/${id}/order`, { method: 'PUT', body: { ids } })
  await refresh()
}

// --- Lieux à voir ---
const placeKindItems = computed(() => (Object.keys(placeKinds) as PlaceKind[]).map((value) => ({ label: placeKinds[value], value })))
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
      upload.failed.push(`${file.name} : ${apiError(e, t('trip.uploadFailed'))}`)
    }
    upload.done++
  }
  upload.running = false
  uploadStepId.value = null
  await refresh()
  const ok = upload.total - upload.failed.length
  if (ok) toast.add({ title: t('trip.photosAdded', { n: ok }, ok), color: 'primary', icon: 'i-lucide-image-plus' })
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

</script>

<template>
  <main v-if="trip" class="trip">
    <div class="content">
      <UButton to="/trips" color="neutral" variant="link" icon="i-lucide-chevron-left" :label="t('trips.myTrips')" class="px-0" />

      <header v-if="!editingTrip" class="trip-head">
        <h1>{{ trip.title }}</h1>
        <p class="meta">
          <span class="status" :class="`status--${trip.status}`">{{ trip.status === 'done' ? t('trip.done') : t('trip.planned') }}</span>
          <span>{{ formatRange(trip.startDate, trip.endDate) || t('range.tbd') }}</span>
        </p>
        <p v-if="trip.description" class="description">{{ trip.description }}</p>
        <div class="trip-actions">
          <UButton color="neutral" variant="outline" icon="i-lucide-pencil" :label="t('trip.edit')" @click="openTripEdit" />
          <UButton
            v-if="trip.status === 'planned'"
            color="neutral"
            variant="outline"
            icon="i-lucide-flag"
            :label="t('trip.markDone')"
            @click="saveTrip({ status: 'done' })"
          />
          <template v-else>
            <UButton color="neutral" variant="outline" icon="i-lucide-image-down" :label="t('trip.export')" @click="recapOpen = true" />
            <UButton color="neutral" variant="outline" icon="i-lucide-calendar-clock" :label="t('trip.backToPlanned')" @click="saveTrip({ status: 'planned' })" />
          </template>
          <UDropdownMenu :items="tripMenu" :content="{ align: 'end' }">
            <UButton color="neutral" variant="outline" icon="i-lucide-ellipsis" :aria-label="t('common.moreActions')" />
          </UDropdownMenu>
        </div>
      </header>

      <form v-else class="form trip-edit" @submit.prevent="saveTrip({ ...tripForm })">
        <TripFields v-model="tripForm" />
        <UAlert v-if="tripError" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="tripError" />
        <div class="trip-actions">
          <UButton type="submit" :label="t('trip.save')" />
          <UButton color="neutral" variant="ghost" :label="t('trip.cancel')" @click="editingTrip = false" />
        </div>
      </form>

      <section class="itinerary">
        <h2>{{ t('trip.itinerary') }}</h2>
        <p v-if="!trip.steps.length && stepEditor !== 'new'" class="empty">
          {{ t('trip.noSteps') }}
        </p>

        <ol class="steps">
          <li v-for="(step, i) in trip.steps" :id="`step-${step.id}`" :key="step.id" class="step-item">
            <div v-if="step.transport" class="leg">
              <UIcon :name="transports[step.transport].icon" class="leg-icon" aria-hidden="true" />
              {{ transports[step.transport].label }}
              <template v-if="step.transport === 'plane' && (step.airline || step.flightNumber)">
                · {{ [airlineName(step.airline), step.flightNumber].filter(Boolean).join(' ') }}
              </template>
            </div>

            <StepForm
              v-if="stepEditor === step.id"
              :step="step"
              :picked="picked"
              :countries="countries"
              :trip-start="trip.startDate"
              :trip-end="trip.endDate"
              :saving="saving"
              :error="stepError"
              @submit="submitStep"
              @cancel="closeStepEditor"
              @clear-pick="picked = null"
              @locate="picked = $event"
            />

            <article v-else class="step" :class="{ 'is-active': activeStepId === step.id }" @click="activeStepId = step.id">
              <span class="num" aria-hidden="true">{{ i + 1 }}</span>
              <div v-if="trip.steps.length > 1" class="reorder" role="group" :aria-label="t('trip.moveStep', { name: step.name })">
                <UButton
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  icon="i-lucide-chevron-up"
                  :aria-label="moveHint(i, -1)"
                  :title="moveHint(i, -1)"
                  :disabled="!canMove(i, -1)"
                  @click.stop="moveStep(i, -1)"
                />
                <UButton
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  icon="i-lucide-chevron-down"
                  :aria-label="moveHint(i, 1)"
                  :title="moveHint(i, 1)"
                  :disabled="!canMove(i, 1)"
                  @click.stop="moveStep(i, 1)"
                />
              </div>
              <div class="step-body">
                <h3>{{ step.name }}</h3>
                <p class="step-meta">
                  <span v-if="step.countryCode">{{ nameOfCountry(step.countryCode) }}</span>
                  <span v-if="formatRange(step.arrivalDate, step.departureDate)">
                    {{ formatRange(step.arrivalDate, step.departureDate) }}
                  </span>
                  <span v-if="step.lat == null" class="no-pos">{{ t('trip.notPlaced') }}</span>
                </p>
                <p v-if="step.mood || step.weather || (canHaveWeather(step) && !step.weather)" class="feel">
                  <span v-if="step.mood" class="mood-chip" :title="t('trip.moodTitle', { mood: moodLabel(step.mood) })">
                    <MoodFace :level="step.mood" :size="22" />
                    {{ moodLabel(step.mood) }}
                  </span>
                  <span
                    v-if="step.weather"
                    class="weather-chip"
                    :title="step.weather.kind === 'observed' ? t('trip.weatherObserved') : t('trip.weatherNormal')"
                  >
                    <UIcon :name="weatherIcon(step.weather.code)" />
                    <span>
                      {{ weatherSummary(step.weather) }}
                      <em>{{ step.weather.kind === 'observed' ? t('trip.observed') : t('trip.normal') }}</em>
                    </span>
                  </span>
                  <UButton
                    v-else
                    color="neutral"
                    variant="ghost"
                    size="sm"
                    icon="i-lucide-cloud-sun"
                    :label="t('trip.findWeather')"
                    :loading="weatherLoading === step.id"
                    @click.stop="refreshWeather(step)"
                  />
                </p>
                <p v-if="step.accommodationName || step.accommodationAddress" class="stay">
                  {{ t('trip.staysAt') }} {{ step.accommodationName }}<template v-if="step.accommodationName && step.accommodationAddress">, </template>{{ step.accommodationAddress }}
                </p>
                <p v-if="step.notes" class="notes">{{ step.notes }}</p>
                <div v-if="step.journal" class="journal">
                  <p :class="{ 'is-clamped': isLongJournal(step.journal) && !openJournals.has(step.id) }">{{ step.journal }}</p>
                  <UButton
                    v-if="isLongJournal(step.journal)"
                    color="neutral"
                    variant="link"
                    size="xs"
                    class="px-0"
                    :label="openJournals.has(step.id) ? t('trip.collapse') : t('trip.readMore')"
                    @click.stop="toggleJournal(step.id)"
                  />
                </div>

                <div class="places">
                  <ul v-if="step.places.length">
                    <li v-for="p in step.places" :key="p.id" :class="{ done: p.done }">
                      <UCheckbox :model-value="p.done" :label="p.name" class="place-check" @update:model-value="togglePlace(p)" />
                      <UBadge color="neutral" variant="soft" size="md" :label="placeKinds[p.kind]" />
                      <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-x" :aria-label="t('trip.removePlace', { name: p.name })" @click="deletePlace(p)" />
                    </li>
                  </ul>
                  <form v-if="placeFormOpen === step.id" class="add-place" @submit.prevent="addPlace(step)">
                    <label class="visually-hidden" :for="`place-${step.id}`">{{ t('trip.placeTo', { name: step.name }) }}</label>
                    <UInput :id="`place-${step.id}`" v-model="draftFor(step.id).name" :placeholder="t('trip.addPlacePlaceholder')" maxlength="200" size="sm" class="grow" />
                    <USelect v-model="draftFor(step.id).kind" :items="placeKindItems" value-key="value" :aria-label="t('trip.placeType')" size="sm" class="w-32" />
                    <UButton type="submit" size="sm" :label="t('trip.add')" />
                    <UButton color="neutral" variant="ghost" size="sm" :label="t('trip.close')" @click="placeFormOpen = null" />
                  </form>
                </div>

                <ul v-if="photosOf(step.id).length" class="strip" :aria-label="t('trip.stepPhotos')">
                  <li v-for="ph in photosOf(step.id).slice(0, 6)" :key="ph.id">
                    <button class="thumb" @click.stop="openPhoto(ph.id)">
                      <img :src="photoUrl(ph)" :alt="ph.caption ?? t('trip.photoAt', { name: step.name })" loading="lazy">
                    </button>
                  </li>
                  <li v-if="photosOf(step.id).length > 6">
                    <button class="thumb thumb--more" @click.stop="openPhoto(photosOf(step.id)[6]!.id)">
                      +{{ photosOf(step.id).length - 6 }}
                    </button>
                  </li>
                </ul>

                <div class="step-actions">
                  <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-image-plus" :label="t('trip.photos')" @click.stop="pickPhotos(step.id)" />
                  <UButton v-if="trip.status !== 'done' && placeFormOpen !== step.id" color="neutral" variant="ghost" size="sm" icon="i-lucide-list-plus" :label="t('trip.placeToSee')" @click.stop="openPlaceForm(step.id)" />
                  <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-pencil" :label="t('trip.edit')" @click.stop="openStepEditor(step.id)" />
                  <UButton color="error" variant="ghost" size="sm" icon="i-lucide-trash-2" :aria-label="t('trip.deleteStepAria')" @click.stop="deleteStep(step)" />
                </div>
              </div>
            </article>
          </li>
        </ol>

        <StepForm
          v-if="stepEditor === 'new'"
          :picked="picked"
          :countries="countries"
          :trip-start="trip.startDate"
          :trip-end="trip.endDate"
          :saving="saving"
          :error="stepError"
          @submit="submitStep"
          @cancel="closeStepEditor"
          @clear-pick="picked = null"
          @locate="picked = $event"
        />
        <UButton v-else icon="i-lucide-plus" :label="t('trip.addStep')" class="add-step" @click="openStepEditor('new')" />
      </section>

      <TripRecap v-if="trip.status === 'done'" v-model:open="recapOpen" :trip="trip" :shapes="shapes" />

      <TripBudget
        :trip-id="trip.id"
        :budget-eur="trip.budgetEur"
        :expenses="trip.expenses"
        :steps="trip.steps.map((s) => ({ id: s.id, name: s.name }))"
        @changed="refresh"
      />

      <section
        class="photos"
        :class="{ 'is-dragging': dragging }"
        @dragover.prevent="dragging = true"
        @dragleave.self="dragging = false"
        @drop.prevent="onDrop"
      >
        <h2>{{ t('trip.photos') }}</h2>
        <p class="photos-intro">
          {{ t('trip.photosIntro') }}
        </p>
        <UButton icon="i-lucide-image-plus" :loading="upload.running" :label="t('trip.addPhotos')" @click="pickPhotos(null)" />
        <input ref="fileInput" type="file" accept="image/*" multiple hidden @change="onFilesChosen">

        <div v-if="upload.running || upload.failed.length" class="progress" aria-live="polite">
          <template v-if="upload.running">
            <p>{{ t('trip.uploading', { done: upload.done, total: upload.total }) }}</p>
            <UProgress :model-value="upload.done" :max="upload.total" size="sm" class="max-w-80" />
          </template>
          <UAlert
            v-if="upload.failed.length"
            color="error"
            variant="subtle"
            icon="i-lucide-circle-alert"
            :title="upload.failed.length > 1 ? t('trip.failedMany', { n: upload.failed.length }) : t('trip.failedOne')"
            :description="upload.failed.join(' · ')"
            close
            @update:open="upload.failed = []"
          />
        </div>

        <template v-if="photosOf(null).length">
          <h3>{{ t('trip.noStep') }}</h3>
          <ul class="grid">
            <li v-for="ph in photosOf(null)" :key="ph.id">
              <button class="thumb" @click="openPhoto(ph.id)">
                <img :src="photoUrl(ph)" :alt="ph.caption ?? t('photo.alt')" loading="lazy">
              </button>
            </li>
          </ul>
        </template>
        <p v-else-if="photos.length" class="photos-all-sorted">
          {{ t('trip.allSorted', { n: photos.length }) }}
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
        :show-numbers="labels.numbers"
        :show-names="labels.names"
        @pick="picked = $event"
        @select="selectStep"
        @open-photo="openPhoto"
      />
      <div class="map-options lg-glass" role="group" :aria-label="t('trip.mapDisplay')">
        <USwitch v-model="labels.numbers" :label="t('trip.numbers')" size="sm" />
        <USwitch v-model="labels.names" :label="t('trip.names')" size="sm" />
      </div>
      <p v-if="stepEditor !== null" class="pick-hint">{{ t('trip.pickHint') }}</p>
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
    <h1>{{ t('trip.missing') }}</h1>
    <p>{{ loadError?.statusCode === 404 ? t('trip.notFound') : t('trip.noServer') }}</p>
    <UButton to="/trips" color="neutral" variant="outline" :label="t('trip.backToTrips')" />
  </main>
</template>

<style scoped>
.trip {
  flex: none;
  display: grid;
  grid-template-columns: minmax(340px, 38rem) 1fr;
  height: calc(100dvh - 3.4rem);
}
.content { overflow-y: auto; padding: 1.5rem 1.5rem 4rem; min-width: 0; }
.map-stage { position: relative; }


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
.leg-icon { color: var(--gold); width: 1.15rem; height: 1.15rem; filter: drop-shadow(0 0 3px rgb(255 209 102 / 0.5)); }

.step {
  position: relative;
  display: grid;
  grid-template-columns: 2rem 1fr;
  gap: 0.75rem;
  padding: 0.75rem 2.4rem 0.75rem 0;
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
.feel { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 1rem; margin: 0.6rem 0 0; font-size: var(--step--1); }
.mood-chip, .weather-chip { display: inline-flex; align-items: center; gap: 0.4rem; color: var(--gold); }
.weather-chip { color: var(--ink); }
.weather-chip :deep(svg) { color: var(--gold); width: 1.25rem; height: 1.25rem; }
.weather-chip em { color: var(--mist); font-style: normal; margin-left: 0.35rem; }
.journal { margin: 0.75rem 0 0; padding-left: 0.85rem; border-left: 2px solid var(--shoal); }
.journal p { margin: 0; white-space: pre-line; line-height: 1.55; max-width: 62ch; }
.journal p.is-clamped { display: -webkit-box; -webkit-line-clamp: 4; line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }

.places { margin-top: 0.5rem; }
.places:not(:has(li, form)) { display: none; }
.places ul { list-style: none; margin: 0 0 0.5rem; padding: 0; }
.places li { display: flex; align-items: center; gap: 0.6rem; padding: 0.15rem 0; }
.place-check { flex: 1; }
.places li.done .place-check :deep(label) { text-decoration: line-through; text-decoration-color: var(--glow); color: var(--mist); }
.add-place { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; }

.reorder { position: absolute; top: 0.35rem; right: 0.35rem; display: flex; flex-direction: column; gap: 0.1rem; }
@media (pointer: coarse) {
  .step-actions :deep(button), .places li :deep(button), .feel :deep(button) { min-height: 2.75rem; min-width: 2.75rem; }
}
.step-actions { display: flex; flex-wrap: wrap; gap: 0.1rem; margin-top: 0.6rem; margin-left: -0.5rem; }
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
.progress p { margin: 0 0 0.4rem; }
.grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(7rem, 1fr)); gap: 0.4rem; }
.grid .thumb { width: 100%; aspect-ratio: 1; }

.map-options {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.7rem 0.9rem;
  border-radius: 1.1rem;
  font-size: var(--step--1);
}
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
  /* Sur mobile, la barre reste en bas à gauche (zoom en bas à droite) */
  .map-options {
    right: auto; top: auto; transform: none;
    left: 0.75rem; bottom: 0.75rem;
    flex-direction: row; flex-wrap: wrap; align-items: center;
    gap: 0.4rem 1rem; padding: 0.45rem 0.8rem; border-radius: 999px;
  }
  .trip { display: flex; flex-direction: column-reverse; height: auto; }
  /* La carte reste collée en haut pendant qu'on fait défiler l'itinéraire.
     Sur iPhone, la barre d'état est transparente : le bloc de la carte remonte
     jusque sous l'encoche, avec un fond opaque, pour que la page ne s'y voie plus défiler. */
  .map-stage {
    height: calc(45svh + env(safe-area-inset-top));
    padding-top: env(safe-area-inset-top);
    position: sticky;
    top: 0;
    z-index: 3;
    background: var(--abyss);
  }
  .map-stage > :deep(.trip-map) { top: env(safe-area-inset-top); }
  .content { overflow: visible; }
}
</style>
