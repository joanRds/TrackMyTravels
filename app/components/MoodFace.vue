<script setup lang="ts">
// Visage de 1 (pas terrible) à 5 (génial), dessiné au trait comme le reste du carnet.
defineProps<{ level: number; size?: number }>()
</script>

<template>
  <svg :width="size ?? 28" :height="size ?? 28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <template v-if="level === 5">
      <path d="M7.7 10.2c.5-1.2 1.9-1.2 2.4 0M13.9 10.2c.5-1.2 1.9-1.2 2.4 0" />
    </template>
    <template v-else>
      <circle cx="9" cy="9.6" r=".6" fill="currentColor" />
      <circle cx="15" cy="9.6" r=".6" fill="currentColor" />
    </template>
    <path v-if="level === 1" d="M8 17.2c1.2-2.2 6.8-2.2 8 0" />
    <path v-else-if="level === 2" d="M8.5 15.6h7" />
    <path v-else-if="level === 3" d="M8.5 14.6c1 1.5 5 1.5 7 0" />
    <path v-else-if="level === 4" d="M8 14.2c1.2 2.4 6.8 2.4 8 0" />
    <path v-else d="M7.6 13.6h8.8c-.3 3.4-2 4.6-4.4 4.6s-4.1-1.2-4.4-4.6z" fill="currentColor" fill-opacity=".25" />
  </svg>
</template>
