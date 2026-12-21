<script setup lang="ts">
import { transports, type Step, type Transport } from '~/composables/useTravel'

export interface StepPayload {
  name: string
  countryCode: string | null
  lat: number | null
  lng: number | null
  transport: Transport | null
  arrivalDate: string
  departureDate: string
  accommodationName: string
  accommodationAddress: string
  notes: string
}

const props = defineProps<{
  step?: Step
  picked: { lat: number; lng: number; countryCode: string | null } | null
  countries: { code: string; name: string }[]
  saving: boolean
  error: string
}>()
const emit = defineEmits<{ submit: [payload: StepPayload]; cancel: []; clearPick: [] }>()

const form = reactive<StepPayload>({
  name: props.step?.name ?? '',
  countryCode: props.step?.countryCode ?? null,
  lat: props.step?.lat ?? null,
  lng: props.step?.lng ?? null,
  transport: props.step?.transport ?? null,
  arrivalDate: props.step?.arrivalDate ?? '',
  departureDate: props.step?.departureDate ?? '',
  accommodationName: props.step?.accommodationName ?? '',
  accommodationAddress: props.step?.accommodationAddress ?? '',
  notes: props.step?.notes ?? '',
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

function clearPosition() {
  form.lat = null
  form.lng = null
  emit('clearPick')
}

const countryName = computed(() => props.countries.find((c) => c.code === form.countryCode)?.name)
</script>

<template>
  <form class="form step-form" @submit.prevent="emit('submit', { ...form })">
    <label class="field">
      <span>Lieu</span>
      <input v-model="form.name" required maxlength="200" placeholder="Tokyo, Cinque Terre, Refuge du Goûter…">
    </label>

    <div class="position" :class="{ 'is-set': form.lat != null }">
      <template v-if="form.lat != null">
        <span>Placée sur la carte<template v-if="countryName"> ({{ countryName }})</template>.</span>
        <button type="button" class="btn btn--quiet btn--small" @click="clearPosition">Retirer la position</button>
      </template>
      <span v-else>Clique sur la carte pour placer l’étape et tracer l’itinéraire.</span>
    </div>

    <div class="pair">
      <label class="field">
        <span>Pays</span>
        <select v-model="form.countryCode">
          <option :value="null">Non précisé</option>
          <option v-for="c in countries" :key="c.code" :value="c.code">{{ c.name }}</option>
        </select>
      </label>
      <label class="field">
        <span>Pour y aller</span>
        <select v-model="form.transport">
          <option :value="null">Non précisé</option>
          <option v-for="(t, key) in transports" :key="key" :value="key">{{ t.label }}</option>
        </select>
      </label>
    </div>

    <div class="pair">
      <label class="field">
        <span>Arrivée <em>facultatif</em></span>
        <input v-model="form.arrivalDate" type="date">
      </label>
      <label class="field">
        <span>Départ <em>facultatif</em></span>
        <input v-model="form.departureDate" type="date" :min="form.arrivalDate || undefined">
      </label>
    </div>

    <div class="pair">
      <label class="field">
        <span>Hébergement <em>facultatif</em></span>
        <input v-model="form.accommodationName" maxlength="200" placeholder="Nom de l’hôtel">
      </label>
      <label class="field">
        <span>Adresse <em>facultatif</em></span>
        <input v-model="form.accommodationAddress" maxlength="500">
      </label>
    </div>

    <label class="field">
      <span>Notes <em>facultatif</em></span>
      <textarea v-model="form.notes" rows="3" />
    </label>

    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="actions">
      <button class="btn btn--primary" type="submit" :disabled="saving">
        {{ step ? 'Enregistrer l’étape' : 'Ajouter l’étape' }}
      </button>
      <button class="btn btn--quiet" type="button" @click="emit('cancel')">Annuler</button>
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
  padding: 0.6rem 0.8rem;
  color: var(--mist);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.position.is-set { border-style: solid; border-color: var(--sand); color: var(--ink); }
.actions { display: flex; gap: 0.5rem; }
</style>
