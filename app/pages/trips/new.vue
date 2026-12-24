<script setup lang="ts">
import type { TripForm } from '~/components/TripFields.vue'
import { apiError, type Trip } from '~/composables/useTravel'

const { t } = useI18n()
useHead(() => ({ title: `${t('trips.new')} · TrackMyTravels` }))

const form = ref<TripForm>({ title: '', status: 'planned', startDate: '', endDate: '', description: '' })
const error = ref('')
const saving = ref(false)
const toast = useToast()

async function create() {
  error.value = ''
  saving.value = true
  try {
    const trip = await $fetch<Trip>('/api/trips', { method: 'POST', body: form.value })
    toast.add({ title: t('trips.created'), description: t('trips.createdDesc'), color: 'primary', icon: 'i-lucide-check' })
    await navigateTo(`/trips/${trip.id}`)
  } catch (e) {
    error.value = apiError(e, t('trips.createError'))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="new">
    <UButton to="/trips" color="neutral" variant="link" icon="i-lucide-chevron-left" :label="t('trips.myTrips')" class="px-0" />
    <h1>{{ t('trips.new') }}</h1>
    <form class="form" @submit.prevent="create">
      <TripFields v-model="form" />
      <UAlert v-if="error" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="error" />
      <div class="form-actions">
        <UButton type="submit" :loading="saving" :label="t('trips.create')" />
      </div>
    </form>
  </main>
</template>

<style scoped>
.new { width: 100%; max-width: 36rem; margin: 0 auto; padding: 1.5rem 1.5rem 4rem; }
h1 { font-size: var(--step-3); margin: 0.5rem 0 1.5rem; }
</style>
