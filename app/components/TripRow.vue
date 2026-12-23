<script setup lang="ts">
import 'flag-icons/css/flag-icons.min.css'
import { formatRange, photoUrl, type TripSummary } from '~/composables/useTravel'

const props = defineProps<{ trip: TripSummary; countries: string }>()
const dates = computed(() => formatRange(props.trip.startDate, props.trip.endDate) || tr('range.tbd'))
// Un point par étape sur le fil d'itinéraire (au plus 12 pour rester lisible).
const dots = computed(() => Math.min(props.trip.stepCount, 12))
</script>

<template>
  <NuxtLink :to="`/trips/${trip.id}`" class="row" :class="`row--${trip.status}`">
    <img v-if="trip.coverFile" class="cover" :src="photoUrl({ fileName: trip.coverFile })" alt="" loading="lazy">
    <span v-else class="cover cover--empty" aria-hidden="true" />
    <div class="main">
      <h4>{{ trip.title }}</h4>
      <p class="meta">
        <span>{{ dates }}</span>
        <span v-if="trip.countries.length" class="flags" :title="countries" :aria-label="countries">
          <span v-for="c in trip.countries" :key="c" :class="`fi fi-${c.toLowerCase()}`" class="flag" aria-hidden="true" />
        </span>
        <span v-if="trip.photoCount">{{ tr('trips.photos', { n: trip.photoCount }, trip.photoCount) }}</span>
      </p>
    </div>
    <div class="thread" :aria-label="tr('trips.steps', { n: trip.stepCount }, trip.stepCount)">
      <template v-if="dots">
        <span v-for="i in dots" :key="i" class="dot" />
      </template>
      <span v-else class="no-steps">{{ tr('trips.noSteps') }}</span>
    </div>
  </NuxtLink>
</template>

<style scoped>
.row {
  display: grid;
  grid-template-columns: 4.5rem 1fr minmax(8rem, 14rem);
  align-items: center;
  gap: 1.5rem;
  padding: 1rem 0;
  border-bottom: 1px solid var(--shoal);
  color: var(--ink);
  text-decoration: none;
}
.row:hover .cover { width: 4.5rem; height: 4.5rem; border-radius: 6px; object-fit: cover; display: block; }
.cover--empty {
  background: repeating-linear-gradient(-45deg, rgb(232 210 162 / 0.08) 0 2px, transparent 2px 7px);
  border: 1px solid var(--shoal);
}
h4 { color: var(--sand); }
.cover { width: 4.5rem; height: 4.5rem; border-radius: 6px; object-fit: cover; display: block; }
.cover--empty {
  background: repeating-linear-gradient(-45deg, rgb(232 210 162 / 0.08) 0 2px, transparent 2px 7px);
  border: 1px solid var(--shoal);
}
h4 { font-family: var(--font-display); font-size: var(--step-1); font-weight: 600; margin: 0; }
.flags { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.3rem; }
.flag { width: 1.4em; line-height: 1em; border-radius: 2px; flex: none; }
.meta { margin: 0.2rem 0 0; color: var(--mist); display: flex; flex-wrap: wrap; column-gap: 1.25rem; }

/* Fil d'itinéraire : des points reliés par un trait lumineux */
.thread {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 1rem;
}
.thread::before {
  content: '';
  position: absolute;
  left: 4px;
  right: 4px;
  top: 50%;
  border-top: 2px solid var(--glow);
  box-shadow: 0 0 8px var(--glow);
  opacity: 0.8;
}
.dot {
  position: relative;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--abyss);
  border: 2px solid var(--glow);
}
.row--planned .thread::before { border-top-style: dashed; box-shadow: none; opacity: 0.6; }
.row--planned .dot { border-color: var(--sand); }
.no-steps { color: var(--mist); font-size: var(--step--1); margin-left: auto; }
.thread:has(.no-steps)::before { display: none; }

@media (max-width: 600px) {
  .row { grid-template-columns: 4rem 1fr; gap: 0.6rem 1rem; }
  .cover { width: 4rem; height: 4rem; }
  .thread { grid-column: 2; }
}
</style>
