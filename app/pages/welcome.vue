<script setup lang="ts">
const { t } = useI18n()
useHead(() => ({ title: `${t('auth.welcome.title')} · TrackMyTravels` }))
const form = reactive({ name: '', email: '', password: '' })
const { pending, error, submit } = useAuthForm()
</script>

<template>
  <AuthShell :title="t('auth.welcome.title')" :lead="t('auth.welcome.lead')">
    <form class="form" @submit.prevent="submit('/api/auth/setup', form)">
      <UFormField :label="t('common.nameLabel')" required>
        <UInput v-model="form.name" autocomplete="nickname" maxlength="80" required class="w-full" />
      </UFormField>
      <UFormField :label="t('common.email')" required>
        <UInput v-model="form.email" type="email" autocomplete="email" required class="w-full" />
      </UFormField>
      <UFormField :label="t('common.password')" :hint="t('common.passwordHint')" required>
        <PasswordInput v-model="form.password" autocomplete="new-password" />
      </UFormField>
      <UAlert v-if="error" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="error" />
      <UButton type="submit" :loading="pending" :label="t('auth.welcome.button')" block />
    </form>
  </AuthShell>
</template>
