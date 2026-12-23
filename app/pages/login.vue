<script setup lang="ts">
const { t } = useI18n()
useHead(() => ({ title: `${t('auth.login.title')} · TrackMyTravels` }))
const route = useRoute()
const form = reactive({ email: '', password: '' })
const { pending, error, submit } = useAuthForm()
const { data: status } = await useFetch('/api/auth/status')
const next = computed(() => (typeof route.query.next === 'string' ? route.query.next : '/'))

function fillDemo() {
  if (!status.value?.demo) return
  form.email = status.value.demo.email
  form.password = status.value.demo.password
}
</script>

<template>
  <AuthShell :title="t('auth.login.title')">
    <UAlert
      v-if="status?.demo"
      class="mb-5"
      color="secondary"
      variant="subtle"
      icon="i-lucide-info"
      :title="t('auth.login.demoTitle')"
      :description="t('auth.login.demoText', { email: status.demo.email, password: status.demo.password })"
      :actions="[{ label: t('auth.login.demoFill'), color: 'secondary', variant: 'outline', onClick: fillDemo }]"
    />
    <form class="form" @submit.prevent="submit('/api/auth/login', form, next)">
      <UFormField :label="t('common.email')" required>
        <UInput v-model="form.email" type="email" autocomplete="username" required class="w-full" />
      </UFormField>
      <UFormField :label="t('common.password')" required>
        <PasswordInput v-model="form.password" autocomplete="current-password" />
      </UFormField>
      <UAlert v-if="error" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="error" />
      <UButton type="submit" :loading="pending" :label="t('auth.login.button')" block />
      <p class="hint">{{ t('auth.login.forgot') }}</p>
    </form>
  </AuthShell>
</template>

<style scoped>
.hint { color: var(--mist); font-size: var(--step--1); margin: 0; }
</style>
