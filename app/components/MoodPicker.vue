<script setup lang="ts">
import { moodLabels } from '~/composables/useTravel'

// Humeur de l'étape : cinq visages, un tap pour choisir, un second tap pour retirer.
const model = defineModel<number | null>({ required: true })
</script>

<template>
  <div class="mood" role="radiogroup" aria-label="Humeur de l’étape">
    <button
      v-for="n in 5"
      :key="n"
      type="button"
      role="radio"
      class="mood-btn"
      :class="{ 'is-on': model === n }"
      :aria-checked="model === n"
      :aria-label="moodLabels[n - 1]"
      :title="moodLabels[n - 1]"
      @click="model = model === n ? null : n"
    >
      <MoodFace :level="n" :size="30" />
    </button>
    <span class="mood-label" aria-live="polite">{{ model ? moodLabels[model - 1] : 'Pas précisée' }}</span>
  </div>
</template>

<style scoped>
.mood { display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap; }
.mood-btn {
  width: 2.75rem;
  height: 2.75rem;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 1.5px solid var(--shoal);
  background: transparent;
  color: var(--mist);
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s, background 0.15s;
}
.mood-btn:hover { color: var(--gold); border-color: var(--gold); }
.mood-btn.is-on { color: var(--abyss); background: var(--gold); border-color: var(--gold); }
.mood-label { margin-left: 0.5rem; color: var(--mist); font-size: var(--step--1); }
</style>
