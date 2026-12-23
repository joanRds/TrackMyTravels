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
  <div class="lang" role="group" :aria-label="t('common.language')">
    <button v-for="code in (['fr', 'en'] as const)" :key="code" type="button" :class="{ on: locale === code }" :aria-pressed="locale === code" :lang="code" @click="pick(code)">
      {{ code.toUpperCase() }}
    </button>
  </div>
</template>

<style scoped>
.lang { display: inline-flex; border: 1px solid var(--shoal); border-radius: 999px; padding: 2px; }
button {
  border: 0;
  background: none;
  color: var(--mist);
  font: 700 0.72rem/1 var(--font-body);
  letter-spacing: 0.06em;
  padding: 0.4rem 0.6rem;
  min-width: 2.2rem;
  border-radius: 999px;
  cursor: pointer;
}
button.on { background: var(--sand); color: var(--abyss); }
button:focus-visible { outline: 2px solid var(--glow); outline-offset: 1px; }
</style>
