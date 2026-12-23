<script setup lang="ts">
import 'flag-icons/css/flag-icons.min.css'
import { transports, type Step, type Transport } from '~/composables/useTravel'
import { airlines } from '~~/shared/utils/airlines'
import type { PlaceSuggestion } from '~/components/PlaceSearch.vue'

export interface StepPayload {
  name: string
  countryCode: string | null
  lat: number | null
  lng: number | null
  transport: Transport | null
  airline: string | null
  flightNumber: string
  arrivalDate: string
  departureDate: string
  accommodationName: string
  accommodationAddress: string
  notes: string
  journal: string
  mood: number | null
}

const props = defineProps<{
  step?: Step
  picked: { lat: number; lng: number; countryCode: string | null } | null
  countries: { code: string; name: string }[]
  tripStart?: string | null
  tripEnd?: string | null
  saving: boolean
  error: string
}>()
const emit = defineEmits<{
  submit: [payload: StepPayload]
  cancel: []
  clearPick: []
  locate: [pos: { lat: number; lng: number; countryCode: string | null }]
}>()

const { t } = useI18n()
const form = reactive<StepPayload>({
  name: props.step?.name ?? '',
  countryCode: props.step?.countryCode ?? null,
  lat: props.step?.lat ?? null,
  lng: props.step?.lng ?? null,
  transport: props.step?.transport ?? null,
  airline: props.step?.airline ?? null,
  flightNumber: props.step?.flightNumber ?? '',
  arrivalDate: props.step?.arrivalDate ?? '',
  departureDate: props.step?.departureDate ?? '',
  accommodationName: props.step?.accommodationName ?? '',
  accommodationAddress: props.step?.accommodationAddress ?? '',
  notes: props.step?.notes ?? '',
  journal: props.step?.journal ?? '',
  mood: props.step?.mood ?? null,
})

// Un clic sur la carte place l'étape et remplit le pays si on le reconnaît.
watch(
  () => props.picked,
  (p) => {
    if (!p) return
    form.lat = p.lat
    form.lng = p.lng
    if (p.countryCode) form.countryCode = p.countryCode
  },
)

// Une suggestion choisie place l'étape sur la carte et remplit le pays.
function choosePlace(p: PlaceSuggestion) {
  form.name = p.name
  form.lat = p.lat
  form.lng = p.lng
  if (p.countryCode && props.countries.some((c) => c.code === p.countryCode)) form.countryCode = p.countryCode
  emit('locate', { lat: p.lat, lng: p.lng, countryCode: form.countryCode })
}

function clearPosition() {
  form.lat = null
  form.lng = null
  emit('clearPick')
}

// Les dates de l'étape restent dans celles du voyage ; le départ ne précède pas l'arrivée.
const arrivalMin = computed(() => props.tripStart || null)
const departureMin = computed(() => (form.arrivalDate && form.arrivalDate > (props.tripStart ?? '') ? form.arrivalDate : props.tripStart) || null)
// Une nuit sur place est le cas courant : le départ reprend l'arrivée tant qu'on ne l'a pas saisi.
watch(
  () => form.arrivalDate,
  (arrival, before) => {
    if (arrival && (!form.departureDate || form.departureDate === before)) form.departureDate = arrival
  },
)

const airlineItems = airlines.map((a) => ({ label: `${a.name} (${a.code})`, value: a.code }))

function submit() {
  const plane = form.transport === 'plane'
  emit('submit', { ...form, airline: plane ? form.airline : null, flightNumber: plane ? form.flightNumber : '' })
}

const countryItems = computed(() => props.countries.map((c) => ({ label: c.name, value: c.code })))
const transportItems = computed(() =>
  (Object.keys(transports) as Transport[]).map((k) => ({ label: transports[k].label, value: k, icon: transports[k].icon })),
)
const selectedCountry = computed(() => props.countries.find((c) => c.code === form.countryCode)?.name)
</script>

<template>
  <form class="form step-form" @submit.prevent="submit">
    <UFormField :label="t('stepForm.place')" required>
      <PlaceSearch v-model="form.name" :countries="countries" @choose="choosePlace" />
    </UFormField>

    <div class="position" :class="{ 'is-set': form.lat != null }">
      <template v-if="form.lat != null">
        <span class="flex items-center gap-2">
          <UIcon name="i-lucide-map-pin" />
          {{ t('stepForm.placed') }}<template v-if="selectedCountry"> ({{ selectedCountry }})</template>.
        </span>
        <UButton color="neutral" variant="ghost" size="sm" :label="t('stepForm.retire')" @click="clearPosition" />
      </template>
      <span v-else class="flex items-center gap-2">
        <UIcon name="i-lucide-mouse-pointer-click" />
        {{ t('stepForm.hint') }}
      </span>
    </div>

    <div class="pair">
      <UFormField :label="t('stepForm.country')">
        <USelectMenu
          v-model="form.countryCode"
          :items="countryItems"
          value-key="value"
          :placeholder="t('stepForm.unspecified')"
          :search-input="{ placeholder: t('stepForm.countrySearch') }"
          clear
          class="w-full"
        >
          <template #leading>
            <span v-if="form.countryCode" :class="`fi fi-${form.countryCode.toLowerCase()}`" class="flag" aria-hidden="true" />
          </template>
          <template #item-leading="{ item }">
            <span :class="`fi fi-${item.value.toLowerCase()}`" class="flag" aria-hidden="true" />
          </template>
        </USelectMenu>
      </UFormField>
      <UFormField :label="t('stepForm.transport')">
        <USelect
          :model-value="form.transport ?? undefined"
          @update:model-value="form.transport = $event ?? null"
          :items="transportItems"
          value-key="value"
          :placeholder="t('stepForm.unspecified')"
          :icon="form.transport ? transports[form.transport].icon : 'i-lucide-route'"
          class="w-full"
        />
      </UFormField>
    </div>

    <div v-if="form.transport === 'plane'" class="pair">
      <UFormField :label="t('stepForm.airline')" :hint="t('stepForm.optional')">
        <USelectMenu
          v-model="form.airline"
          :items="airlineItems"
          value-key="value"
          :placeholder="t('stepForm.airlinePick')"
          icon="i-lucide-plane"
          :search-input="{ placeholder: t('stepForm.airlineSearch') }"
          clear
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('stepForm.flight')" :hint="t('stepForm.optional')">
        <UInput v-model="form.flightNumber" maxlength="12" placeholder="AF1234" class="w-full uppercase" />
      </UFormField>
    </div>

    <div class="pair">
      <UFormField :label="t('stepForm.arrival')" :hint="t('stepForm.optional')">
        <DateField v-model="form.arrivalDate" :min="arrivalMin" :max="tripEnd" :start="tripStart" />
      </UFormField>
      <UFormField :label="t('stepForm.departure')" :hint="t('stepForm.optional')">
        <DateField v-model="form.departureDate" :min="departureMin" :max="tripEnd" :start="form.arrivalDate || tripStart" />
        <UButton
          v-if="form.arrivalDate && form.departureDate !== form.arrivalDate"
          color="neutral"
          variant="link"
          size="xs"
          icon="i-lucide-copy"
          :label="t('stepForm.sameDay')"
          class="px-0 mt-1"
          @click="form.departureDate = form.arrivalDate"
        />
      </UFormField>
    </div>

    <div class="pair">
      <UFormField :label="t('stepForm.lodging')" :hint="t('stepForm.optional')">
        <UInput v-model="form.accommodationName" maxlength="200" :placeholder="t('stepForm.lodgingName')" icon="i-lucide-bed-double" class="w-full" />
      </UFormField>
      <UFormField :label="t('stepForm.address')" :hint="t('stepForm.optional')">
        <UInput v-model="form.accommodationAddress" maxlength="500" class="w-full" />
      </UFormField>
    </div>

    <UFormField :label="t('stepForm.notes')" :hint="t('stepForm.optional')">
      <UTextarea v-model="form.notes" :rows="2" autoresize :placeholder="t('stepForm.notesPlaceholder')" class="w-full" />
    </UFormField>

    <UFormField :label="t('stepForm.mood')" :hint="t('stepForm.optional')">
      <MoodPicker v-model="form.mood" />
    </UFormField>

    <UFormField :label="t('stepForm.journal')" :hint="t('stepForm.optional')">
      <UTextarea v-model="form.journal" :rows="5" autoresize maxlength="20000" :placeholder="t('stepForm.journalPlaceholder')" class="w-full" />
    </UFormField>

    <UAlert v-if="error" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="error" />
    <div class="actions">
      <UButton type="submit" :loading="saving" :label="step ? t('stepForm.save') : t('stepForm.add')" />
      <UButton color="neutral" variant="ghost" :label="t('stepForm.cancel')" @click="emit('cancel')" />
    </div>
  </form>
</template>

<style scoped>
.step-form {
  border-left: 2px solid var(--glow);
  padding-left: 1.1rem;
}
.position {
  border: 1px dashed var(--shoal);
  border-radius: 6px;
  padding: 0.5rem 0.8rem;
  color: var(--mist);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.position.is-set { border-style: solid; border-color: var(--sand); color: var(--ink); }
.actions { display: flex; gap: 0.5rem; }
.flag { width: 1.4em; line-height: 1em; border-radius: 2px; flex: none; }
</style>
