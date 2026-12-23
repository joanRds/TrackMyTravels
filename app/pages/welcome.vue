<script setup lang="ts">
useHead({ title: 'Bienvenue · TrackMyTravels' })
const form = reactive({ name: '', email: '', password: '' })
const { pending, error, submit } = useAuthForm()
</script>

<template>
  <AuthShell title="Bienvenue" lead="Crée ton compte administrateur. Les voyages déjà saisis y seront rattachés, et tu pourras ensuite inviter d’autres personnes.">
    <form class="form" @submit.prevent="submit('/api/auth/setup', form)">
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
