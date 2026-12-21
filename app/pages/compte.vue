<script setup lang="ts">
useHead({ title: 'Mon compte · TrackMyTravels' })
const { user, fetch: refreshSession, clear } = useUserSession()
const toast = useToast()

const name = ref(user.value?.name ?? '')
const savingName = ref(false)
async function saveName() {
  savingName.value = true
  try {
    await $fetch('/api/account', { method: 'PATCH', body: { name: name.value } })
    await refreshSession()
    toast.add({ title: 'Nom enregistré', icon: 'i-lucide-check', color: 'success' })
  } catch (e) {
    toast.add({ title: apiError(e, 'Le nom n’a pas été enregistré'), icon: 'i-lucide-circle-alert', color: 'error' })
  } finally {
    savingName.value = false
  }
}

const pw = reactive({ current: '', password: '' })
const savingPw = ref(false)
const pwError = ref('')
async function savePassword() {
  savingPw.value = true
  pwError.value = ''
  try {
    await $fetch('/api/account/password', { method: 'PUT', body: pw })
    await refreshSession()
    pw.current = ''
    pw.password = ''
    toast.add({ title: 'Mot de passe changé', description: 'Tes autres appareils ont été déconnectés.', icon: 'i-lucide-check', color: 'success' })
  } catch (e) {
    pwError.value = apiError(e, 'Le mot de passe n’a pas été changé')
  } finally {
    savingPw.value = false
  }
}

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/connexion')
}
</script>

<template>
  <main class="page">
    <h1>Mon compte</h1>
    <p class="who">Connecté avec {{ user?.email }}<template v-if="user?.role === 'admin'">, administrateur</template>.</p>

    <section>
      <h2>Nom affiché</h2>
      <form class="form" @submit.prevent="saveName">
        <UFormField label="Prénom ou pseudo" required>
          <UInput v-model="name" maxlength="80" required class="w-full" />
        </UFormField>
        <div><UButton type="submit" :loading="savingName" label="Enregistrer le nom" /></div>
      </form>
    </section>

    <section>
      <h2>Mot de passe</h2>
      <form class="form" @submit.prevent="savePassword">
        <input type="email" :value="user?.email" autocomplete="username" hidden readonly>
        <UFormField label="Mot de passe actuel" required>
          <PasswordInput v-model="pw.current" autocomplete="current-password" />
        </UFormField>
        <UFormField label="Nouveau mot de passe" hint="10 caractères minimum" required>
          <PasswordInput v-model="pw.password" autocomplete="new-password" />
        </UFormField>
        <UAlert v-if="pwError" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="pwError" />
        <div><UButton type="submit" :loading="savingPw" label="Changer le mot de passe" /></div>
      </form>
    </section>

    <section>
      <UButton color="neutral" variant="outline" icon="i-lucide-log-out" label="Se déconnecter" @click="logout" />
    </section>
  </main>
</template>

<style scoped>
.page { width: min(100% - 2.5rem, 34rem); margin: 2rem auto 4rem; }
h1 { font-size: var(--step-4); margin-bottom: 0.5rem; }
.who { color: var(--mist); margin: 0 0 2rem; }
section { border-top: 1px solid var(--shoal); padding: 1.5rem 0; }
h2 { font-size: var(--step-1); margin-bottom: 1rem; }
</style>
