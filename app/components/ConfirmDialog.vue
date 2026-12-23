<script setup lang="ts">
// Fenêtre de confirmation, ouverte via useConfirm() ; renvoie true si l'action est confirmée.
withDefaults(
  defineProps<{
    title: string
    description?: string
    confirmLabel?: string
    danger?: boolean
  }>(),
  { confirmLabel: undefined, danger: false, description: undefined },
)
const { t } = useI18n()
const emit = defineEmits<{ close: [confirmed: boolean] }>()
</script>

<template>
  <UModal :title="title" :description="description" :close="false" :ui="{ footer: 'justify-end' }" @update:open="(open) => !open && emit('close', false)">
    <template #footer>
      <UButton color="neutral" variant="ghost" :label="t('dialog.cancel')" @click="emit('close', false)" />
      <UButton :color="danger ? 'error' : 'primary'" :label="confirmLabel ?? t('dialog.confirm')" autofocus @click="emit('close', true)" />
    </template>
  </UModal>
</template>
