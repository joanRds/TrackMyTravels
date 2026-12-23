<script setup lang="ts">
// Drapeau en « pastille verre » : rond, anneau sable, reflet en haut à gauche (cf. drawFlagPastille pour les images).
const props = defineProps<{ code: string }>()
const src = computed(() => flagUrl(props.code))
</script>

<template>
  <span class="flag-pastille" aria-hidden="true">
    <img v-if="src" :src="src" alt="" draggable="false">
  </span>
</template>

<style scoped>
.flag-pastille {
  --flag-size: 1.5em;
  position: relative;
  display: inline-block;
  flex: none;
  width: var(--flag-size);
  height: var(--flag-size);
  border-radius: 50%;
  vertical-align: middle;
  background: rgb(7 28 35);
  box-shadow: 0 0 0 1.5px rgb(232 210 162 / 0.4), 0 2px 5px rgb(0 0 0 / 0.4);
}
.flag-pastille img { display: block; width: 100%; height: 100%; border-radius: 50%; }
.flag-pastille::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  pointer-events: none;
  background:
    radial-gradient(circle at 30% 22%, rgb(255 255 255 / 0.4) 0, rgb(255 255 255 / 0) 50%),
    linear-gradient(rgb(0 0 0 / 0) 55%, rgb(0 0 0 / 0.3));
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.18);
}
</style>
