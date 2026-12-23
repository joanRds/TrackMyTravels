<script setup lang="ts">
// Choix de la langue : retenu dans le cookie, et dans le compte quand on est connecté.
const { locale, setLocale, t } = useI18n()
const { loggedIn, fetch: refreshSession } = useUserSession()

async function pick(code: 'fr' | 'en') {
  if (code === locale.value) return
  await setLocale(code)
  if (!loggedIn.value) return
  try {
    await $fetch('/api/account', { method: 'PATCH', body: { locale: code } })
    await refreshSession()
  } catch { /* le cookie suffit si l'enregistrement échoue */ }
}
</script>

<template>
  <div class="lang" role="group" :aria-label="t('common.language')" :style="{ '--i': locale === 'en' ? 1 : 0 }">
    <span class="pill" aria-hidden="true" />
    <button v-for="code in (['fr', 'en'] as const)" :key="code" type="button" :class="{ on: locale === code }" :aria-pressed="locale === code" :lang="code" @click="pick(code)">
      {{ code.toUpperCase() }}
    </button>
  </div>
</template>

<style scoped>
.lang {
  position: relative; display: inline-grid; grid-template-columns: 1fr 1fr; padding: 3px; border-radius: 999px;
  background: rgba(241, 233, 216, 0.07);
  -webkit-backdrop-filter: blur(10px) saturate(1.5); backdrop-filter: blur(10px) saturate(1.5);
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.16), inset 0 -1px 2px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(241, 233, 216, 0.14);
}
/* la pastille de verre glisse d’une langue à l’autre avec un ressort, en s’étirant un instant */
.pill {
  position: absolute; top: 3px; bottom: 3px; left: 3px; width: calc((100% - 6px) / 2); border-radius: 999px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.95), rgba(232, 210, 162, 0.85));
  box-shadow: inset 0 1.5px 1px rgba(255, 255, 255, 0.9), inset 0 -2px 3px rgba(7, 28, 35, 0.15), 0 3px 8px rgba(0, 0, 0, 0.35), 0 0 12px rgba(232, 210, 162, 0.25);
  translate: calc(var(--i) * 100%) 0;
  transition: translate 0.6s var(--lg-ease), scale 0.35s ease;
  transition-timing-function: var(--lg-spring), ease;
}
.lang:active .pill { scale: 1.12 0.94; }
button {
  position: relative; z-index: 1; border: 0; background: none; color: var(--mist);
  font: 700 0.72rem/1 var(--font-body); letter-spacing: 0.06em;
  padding: 0.4rem 0.6rem; min-width: 2.4rem; border-radius: 999px; cursor: pointer;
  transition: color 0.3s ease; -webkit-tap-highlight-color: transparent;
}
button.on { color: var(--abyss); }
button:focus-visible { outline: 2px solid var(--glow); outline-offset: 1px; }
@media (prefers-reduced-motion: reduce) { .pill { transition-duration: 0.01ms; } .lang:active .pill { scale: 1; } }
</style>
