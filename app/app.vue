<script setup lang="ts">
import { en, fr } from '@nuxt/ui/locale'
import type { DropdownMenuItem } from '@nuxt/ui'

const { loggedIn, user, clear } = useUserSession()
const { t, locale, setLocale } = useI18n()
const pickLocale = useLocalePick()
const uiLocale = computed(() => (locale.value === 'en' ? en : fr))
useHead(() => ({ htmlAttrs: { lang: locale.value } }))
// La langue du compte prime sur celle du navigateur (par exemple sur un nouvel appareil).
watch(() => user.value?.locale, (l) => { if (l && l !== locale.value) setLocale(l) }, { immediate: true })

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/login')
}

const menu = computed<DropdownMenuItem[][]>(() => [
  [{ label: user.value?.name ?? '', type: 'label' }],
  [
    { label: t('nav.account'), icon: 'i-lucide-user-round', to: '/account' },
    ...(user.value?.role === 'admin' ? [{ label: t('nav.admin'), icon: 'i-lucide-users', to: '/admin' }] : []),
  ],
  // Le sélecteur FR/EN de la barre est masqué sur petit écran : on le retrouve ici.
  [
    { label: t('common.language'), type: 'label' },
    { label: 'Français', icon: locale.value === 'fr' ? 'i-lucide-check' : 'i-lucide-languages', onSelect: () => pickLocale('fr') },
    { label: 'English', icon: locale.value === 'en' ? 'i-lucide-check' : 'i-lucide-languages', onSelect: () => pickLocale('en') },
  ],
  [{ label: t('nav.logout'), icon: 'i-lucide-log-out', onSelect: logout }],
])
// Sur mobile, les notifications s'affichent en haut : en bas elles recouvraient le bouton de validation.
const toastPosition = ref<'bottom-right' | 'top-center'>('bottom-right')
onMounted(() => { if (window.matchMedia('(max-width: 860px)').matches) toastPosition.value = 'top-center' })
const initial = computed(() => (user.value?.name ?? '?').trim().charAt(0).toUpperCase())
</script>

<template>
  <UApp :locale="uiLocale" :toaster="{ position: toastPosition }">
  <div class="shell">
    <header class="topbar">
      <NuxtLink to="/" class="wordmark" :aria-label="`TrackMyTravels, ${t('nav.home')}`">
        <img src="/favicon.svg" alt="" width="32" height="32" class="mark">
        <span class="long">TrackMy<em>Travels</em></span><span class="short" aria-hidden="true">TMT</span>
      </NuxtLink>
      <template v-if="loggedIn">
        <nav :aria-label="t('nav.main')">
          <NuxtLink to="/">{{ t('nav.atlas') }}</NuxtLink>
          <NuxtLink to="/trips">{{ t('nav.trips') }}</NuxtLink>
          <NuxtLink to="/explorer">{{ t('nav.explorer') }}</NuxtLink>
          <NuxtLink to="/stats">{{ t('nav.stats') }}</NuxtLink>
        </nav>
        <LanguageSwitcher class="switch" />
        <UDropdownMenu :items="menu" :content="{ align: 'end' }">
          <button type="button" class="avatar" :aria-label="t('nav.accountOf', { name: user?.name })">{{ initial }}</button>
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
  color: var(--sand);
  text-decoration: none;
}
.wordmark em { font-style: normal; color: var(--gold); }
.mark { width: 32px; height: 32px; flex: none; }
.short { display: none; }
@media (max-width: 420px) { .long { display: none; } .short { display: inline; } }
nav { display: flex; gap: 1.25rem; }
@media (max-width: 480px) { .topbar { gap: 1rem; padding-inline: max(1rem, env(safe-area-inset-left)) max(1rem, env(safe-area-inset-right)); } nav { gap: 0.9rem; } }
.switch { margin-left: auto; }
@media (max-width: 480px) { .switch { display: none; } .avatar { margin-left: auto; } }
.avatar {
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
