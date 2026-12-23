<script setup lang="ts">
defineProps<{ autocomplete: 'current-password' | 'new-password' }>()
const model = defineModel<string>({ required: true })
const visible = ref(false)
const { t } = useI18n()
</script>

<template>
  <UInput v-model="model" :type="visible ? 'text' : 'password'" :autocomplete="autocomplete" maxlength="200" required class="w-full" :ui="{ trailing: 'pe-1' }">
    <template #trailing>
      <UButton
        color="neutral"
        variant="link"
        size="sm"
        :icon="visible ? 'i-lucide-eye-off' : 'i-lucide-eye'"
        :aria-label="visible ? t('common.hidePassword') : t('common.showPassword')"
        :aria-pressed="visible"
        @click="visible = !visible"
      />
    </template>
  </UInput>
</template>
