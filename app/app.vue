<script setup lang="ts">
import { fr } from '@nuxt/ui/locale'
</script>

<template>
  <UApp :locale="fr" :toaster="{ position: 'bottom-right' }">
  <div class="shell">
    <header class="topbar">
      <NuxtLink to="/" class="wordmark" aria-label="TrackMyTravels, accueil">
        <img src="/favicon.svg" alt="" width="32" height="32" class="mark">
        <span class="long">TrackMy<em>Travels</em></span><span class="short" aria-hidden="true">TMT</span>
      </NuxtLink>
      <nav aria-label="Navigation principale">
        <NuxtLink to="/">Atlas</NuxtLink>
        <NuxtLink to="/voyages">Voyages</NuxtLink>
        <NuxtLink to="/stats">Stats</NuxtLink>
      </nav>
    </header>
    <NuxtPage />
  </div>
  </UApp>
</template>

<style scoped>
.shell { min-height: 100dvh; display: flex; flex-direction: column; }
.topbar {
  display: flex;
  align-items: center;
  gap: 2rem;
  padding: 0.9rem 1.5rem;
  position: relative;
  z-index: 2;
}
.wordmark {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: var(--step-1);
  letter-spacing: -0.01em;
  color: #e8d9b0;
  text-decoration: none;
}
.wordmark em { font-style: italic; color: #ffd166; }
.mark { width: 32px; height: 32px; flex: none; }
.short { display: none; }
@media (max-width: 420px) { .long { display: none; } .short { display: inline; } }
nav { display: flex; gap: 1.25rem; }
nav a { color: var(--mist); text-decoration: none; }
nav a.router-link-active:not([href="/"]), nav a.router-link-exact-active { color: var(--ink); text-decoration: underline; text-decoration-color: var(--glow); text-underline-offset: 6px; }
</style>
