<script setup lang="ts">
const { t } = useI18n()
useHead(() => ({ title: `${t('auth.reset.title')} · TrackMyTravels` }))
const route = useRoute()
const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))
const { data: link, error: linkError } = await useFetch('/api/auth/link', { query: { token, kind: 'reset' } })
const password = ref('')
const { pending, error, submit } = useAuthForm()
</script>

<template>
  <AuthShell :title="t('auth.reset.title')" :lead="link?.email ? t('auth.reset.lead', { email: link.email }) : undefined">
    <UAlert
      v-if="linkError || !link"
      color="error"
      variant="subtle"
      icon="i-lucide-link-2-off"
      :title="t('auth.reset.invalidTitle')"
      :description="t('auth.reset.invalidText')"
    />
    <form v-else class="form" @submit.prevent="submit('/api/auth/reset', { token, password })">
      <input type="email" :value="link.email ?? ''" autocomplete="username" hidden readonly>
      <UFormField :label="t('auth.reset.newPassword')" :hint="t('common.passwordHint')" required>
        <PasswordInput v-model="password" autocomplete="new-password" />
      </UFormField>
      <UAlert v-if="error" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="error" />
      <UButton type="submit" :loading="pending" :label="t('auth.reset.button')" block />
    </form>
  </AuthShell>
</template>
