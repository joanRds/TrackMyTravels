<script setup lang="ts">
const { t } = useI18n()
useHead(() => ({ title: `${t('auth.signup.title')} · TrackMyTravels` }))
const route = useRoute()
const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))
const { data: link, error: linkError } = await useFetch('/api/auth/link', { query: { token, kind: 'invite' } })
const form = reactive({ name: '', email: '', password: '' })
const { pending, error, submit } = useAuthForm()
</script>

<template>
  <AuthShell :title="t('auth.signup.title')" :lead="link ? t('auth.signup.lead') : undefined">
    <UAlert
      v-if="linkError || !link"
      color="error"
      variant="subtle"
      icon="i-lucide-link-2-off"
      :title="t('auth.signup.invalidTitle')"
      :description="t('auth.signup.invalidText')"
    />
    <form v-else class="form" @submit.prevent="submit('/api/auth/register', { ...form, token })">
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
      <UButton type="submit" :loading="pending" :label="t('auth.signup.button')" block />
    </form>
  </AuthShell>
</template>
