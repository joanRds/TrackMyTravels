<script setup lang="ts">
useHead({ title: 'Nouveau mot de passe · TrackMyTravels' })
const route = useRoute()
const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))
const { data: link, error: linkError } = await useFetch('/api/auth/link', { query: { token, kind: 'reset' } })
const password = ref('')
const { pending, error, submit } = useAuthForm()
</script>

<template>
  <AuthShell title="Nouveau mot de passe" :lead="link?.email ? `Pour le compte ${link.email}. Tes autres appareils seront déconnectés.` : undefined">
    <UAlert
      v-if="linkError || !link"
      color="error"
      variant="subtle"
      icon="i-lucide-link-2-off"
      title="Ce lien n’est plus valable"
      description="Il a peut-être déjà servi ou expiré (il dure 24 heures). Demande un nouveau lien à l’administrateur."
    />
    <form v-else class="form" @submit.prevent="submit('/api/auth/reset', { token, password })">
      <input type="email" :value="link.email ?? ''" autocomplete="username" hidden readonly>
      <UFormField label="Nouveau mot de passe" hint="10 caractères minimum" required>
        <PasswordInput v-model="password" autocomplete="new-password" />
      </UFormField>
      <UAlert v-if="error" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="error" />
      <UButton type="submit" :loading="pending" label="Enregistrer le mot de passe" block />
    </form>
  </AuthShell>
</template>
