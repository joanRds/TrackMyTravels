<script setup lang="ts">
import { fr } from '@nuxt/ui/locale'
import type { DropdownMenuItem } from '@nuxt/ui'

const { loggedIn, user, clear } = useUserSession()

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/connexion')
}

const menu = computed<DropdownMenuItem[][]>(() => [
  [{ label: user.value?.name ?? '', type: 'label' }],
  [
    { label: 'Mon compte', icon: 'i-lucide-user-round', to: '/compte' },
    ...(user.value?.role === 'admin' ? [{ label: 'Administration', icon: 'i-lucide-users', to: '/admin' }] : []),
  ],
  [{ label: 'Se déconnecter', icon: 'i-lucide-log-out', onSelect: logout }],
])
const initial = computed(() => (user.value?.name ?? '?').trim().charAt(0).toUpperCase())
</script>

<template>
  <UApp :locale="fr" :toaster="{ position: 'bottom-right' }">
  <div class="shell">
    <header class="topbar">
      <NuxtLink to="/" class="wordmark" aria-label="TrackMyTravels, accueil">
        <img src="/favicon.svg" alt="" width="32" height="32" class="mark">
        <span class="long">TrackMy<em>Travels</em></span><span class="short" aria-hidden="true">TMT</span>
      </NuxtLink>
      <template v-if="loggedIn">
        <nav aria-label="Navigation principale">
          <NuxtLink to="/">Atlas</NuxtLink>
          <NuxtLink to="/voyages">Voyages</NuxtLink>
          <NuxtLink to="/explorer">Explorer</NuxtLink>
          <NuxtLink to="/stats">Stats</NuxtLink>
        </nav>
        <UDropdownMenu :items="menu" :content="{ align: 'end' }">
          <button type="button" class="avatar" :aria-label="`Compte de ${user?.name}`">{{ initial }}</button>
        </UDropdownMenu>
      </template>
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
  /* Sous l'encoche et les bords arrondis de l'iPhone (viewport-fit=cover) */
  padding-top: calc(0.9rem + env(safe-area-inset-top));
  padding-inline: max(1.5rem, env(safe-area-inset-left)) max(1.5rem, env(safe-area-inset-right));
  position: relative;
  z-index: 2;
}
.wordmark {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: var(--step-1);
  letter-spacing: -0.035em;
  color: #e8d9b0;
  text-decoration: none;
}
.wordmark em { font-style: normal; color: #ffd166; }
.mark { width: 32px; height: 32px; flex: none; }
.short { display: none; }
@media (max-width: 420px) { .long { display: none; } .short { display: inline; } }
nav { display: flex; gap: 1.25rem; }
@media (max-width: 480px) { .topbar { gap: 1rem; padding-inline: max(1rem, env(safe-area-inset-left)) max(1rem, env(safe-area-inset-right)); } nav { gap: 0.9rem; } }
.avatar {
  margin-left: auto;
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  border: 1.5px solid var(--sand);
  background: var(--ocean);
  color: var(--sand);
  font: 700 0.9rem/1 var(--font-body);
  cursor: pointer;
  flex: none;
}
nav a { color: var(--mist); text-decoration: none; }
nav a.router-link-active:not([href="/"]), nav a.router-link-exact-active { color: var(--ink); text-decoration: underline; text-decoration-color: var(--glow); text-underline-offset: 6px; }
</style>
