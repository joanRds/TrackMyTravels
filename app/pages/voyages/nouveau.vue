<script setup lang="ts">
import { apiError, type Trip } from '~/composables/useTravel'

useHead({ title: 'Nouveau voyage · TrackMyTravels' })

const form = reactive({ title: '', status: 'planned' as 'planned' | 'done', startDate: '', endDate: '', description: '' })
const error = ref('')
const saving = ref(false)

async function create() {
  error.value = ''
  saving.value = true
  try {
    const trip = await $fetch<Trip>('/api/trips', { method: 'POST', body: form })
    await navigateTo(`/voyages/${trip.id}`)
  } catch (e) {
    error.value = apiError(e, 'Le voyage n’a pas pu être créé. Vérifie que le serveur tourne, puis réessaie.')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="new">
    <NuxtLink to="/voyages" class="back">Mes voyages</NuxtLink>
    <h1>Nouveau voyage</h1>
    <form class="form" @submit.prevent="create">
      <label class="field">
        <span>Titre</span>
        <input v-model="form.title" required maxlength="200" placeholder="Japon au printemps">
      </label>

      <fieldset class="field">
        <legend>Ce voyage est</legend>
        <div class="choice">
          <label><input v-model="form.status" type="radio" value="planned"> Prévu</label>
          <label><input v-model="form.status" type="radio" value="done"> Déjà fait</label>
        </div>
      </fieldset>

      <div class="pair">
        <label class="field">
          <span>Départ <em>facultatif</em></span>
          <input v-model="form.startDate" type="date">
        </label>
        <label class="field">
          <span>Retour <em>facultatif</em></span>
          <input v-model="form.endDate" type="date" :min="form.startDate || undefined">
        </label>
      </div>

      <label class="field">
        <span>Description <em>facultatif</em></span>
        <textarea v-model="form.description" rows="4" placeholder="L’idée du voyage, avec qui, pourquoi…" />
      </label>

      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div>
        <button class="btn btn--primary" type="submit" :disabled="saving">Créer le voyage</button>
      </div>
    </form>
  </main>
</template>

<style scoped>
.new { width: 100%; max-width: 36rem; margin: 0 auto; padding: 1.5rem 1.5rem 4rem; }
.back { color: var(--mist); text-decoration: none; }
.back::before { content: '‹ '; }
h1 { font-size: var(--step-3); margin: 0.5rem 0 1.5rem; }
</style>
