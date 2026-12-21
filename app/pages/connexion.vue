<script setup lang="ts">
useHead({ title: 'Connexion · TrackMyTravels' })
const route = useRoute()
const form = reactive({ email: '', password: '' })
const { pending, error, submit } = useAuthForm()
const { data: status } = await useFetch('/api/auth/status')
const next = computed(() => (typeof route.query.suite === 'string' ? route.query.suite : '/'))

function fillDemo() {
  if (!status.value?.demo) return
  form.email = status.value.demo.email
  form.password = status.value.demo.password
}
</script>

<template>
  <AuthShell title="Connexion" lead="Retrouve ton atlas et ton carnet de voyages.">
    <UAlert
      v-if="status?.demo"
      class="mb-5"
      color="secondary"
      variant="subtle"
      icon="i-lucide-info"
      title="Version de démonstration"
      :description="`Connecte-toi avec ${status.demo.email}, mot de passe ${status.demo.password}.`"
      :actions="[{ label: 'Remplir pour moi', color: 'secondary', variant: 'outline', onClick: fillDemo }]"
    />
    <form class="form" @submit.prevent="submit('/api/auth/login', form, next)">
      <UFormField label="E-mail" required>
        <UInput v-model="form.email" type="email" autocomplete="username" required class="w-full" />
      </UFormField>
      <UFormField label="Mot de passe" required>
        <PasswordInput v-model="form.password" autocomplete="current-password" />
      </UFormField>
      <UAlert v-if="error" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="error" />
      <UButton type="submit" :loading="pending" label="Se connecter" block />
      <p class="hint">Mot de passe oublié ? Demande un lien de réinitialisation à l’administrateur de l’app.</p>
    </form>
  </AuthShell>
</template>

<style scoped>
.hint { color: var(--mist); font-size: var(--step--1); margin: 0; }
</style>
