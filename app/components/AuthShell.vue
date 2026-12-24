<script setup lang="ts">
defineProps<{ title: string; lead?: string }>()
</script>

<template>
  <main class="auth">
    <LanguageSwitcher class="switch" />
    <div class="card">
      <img src="/favicon.svg" alt="" width="72" height="72" class="logo">
      <h1>{{ title }}</h1>
      <p v-if="lead" class="lead">{{ lead }}</p>
      <slot />
    </div>
  </main>
</template>

<style scoped>
.auth {
  flex: 1;
  display: grid;
  place-items: center;
  padding: 2rem 1.25rem 4rem;
  background:
    radial-gradient(60rem 40rem at 50% -10%, rgb(29 75 87 / 0.55), transparent 70%),
    var(--abyss);
}
.switch { position: absolute; top: 1rem; right: max(1.25rem, env(safe-area-inset-right)); }
.auth { position: relative; }
.card { width: min(100%, 26rem); }
.logo { display: block; margin-bottom: 1.25rem; }
h1 { font-size: var(--step-3); margin-bottom: 0.5rem; }
.lead { color: var(--mist); margin: 0 0 1.5rem; }
</style>
