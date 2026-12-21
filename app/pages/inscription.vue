<script setup lang="ts">
useHead({ title: 'Inscription · TrackMyTravels' })
const route = useRoute()
const token = computed(() => (typeof route.query.jeton === 'string' ? route.query.jeton : ''))
const { data: link, error: linkError } = await useFetch('/api/auth/link', { query: { token, kind: 'invite' } })
const form = reactive({ name: '', email: '', password: '' })
const { pending, error, submit } = useAuthForm()
</script>

<template>
  <AuthShell title="Crée ton compte" :lead="link ? 'On t’a invité sur TrackMyTravels. Choisis ton e-mail et ton mot de passe.' : undefined">
    <UAlert
      v-if="linkError || !link"
      color="error"
      variant="subtle"
      icon="i-lucide-link-2-off"
      title="Ce lien d’invitation n’est plus valable"
      description="Il a peut-être déjà servi ou expiré. Demande un nouveau lien à la personne qui t’a invité."
    />
    <form v-else class="form" @submit.prevent="submit('/api/auth/register', { ...form, token })">
      <UFormField label="Prénom ou pseudo" required>
        <UInput v-model="form.name" autocomplete="nickname" maxlength="80" required class="w-full" />
      </UFormField>
      <UFormField label="E-mail" required>
        <UInput v-model="form.email" type="email" autocomplete="email" required class="w-full" />
      </UFormField>
      <UFormField label="Mot de passe" hint="10 caractères minimum" required>
        <PasswordInput v-model="form.password" autocomplete="new-password" />
      </UFormField>
      <UAlert v-if="error" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="error" />
      <UButton type="submit" :loading="pending" label="Créer mon compte" block />
    </form>
  </AuthShell>
</template>
