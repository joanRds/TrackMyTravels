<script setup lang="ts">
// Champs communs à la création et à la modification d'un voyage.
export interface TripForm {
  title: string
  status: 'planned' | 'done'
  startDate: string
  endDate: string
  description: string
}
const form = defineModel<TripForm>({ required: true })

const { t } = useI18n()
const statusItems = computed(() => [
  { label: t('trips.fields.planned'), value: 'planned', description: t('trips.fields.plannedDesc') },
  { label: t('trips.fields.done'), value: 'done', description: t('trips.fields.doneDesc') },
])
</script>

<template>
  <div class="form">
    <UFormField :label="t('trips.fields.title')" required>
      <UInput v-model="form.title" required maxlength="200" :placeholder="t('trips.fields.titlePlaceholder')" class="w-full" />
    </UFormField>

    <UFormField :label="t('trips.fields.status')">
      <URadioGroup v-model="form.status" :items="statusItems" orientation="horizontal" variant="card" indicator="hidden" />
    </UFormField>

    <div class="pair">
      <UFormField :label="t('trips.fields.start')" :hint="t('trips.fields.optional')">
        <DateField v-model="form.startDate" />
      </UFormField>
      <UFormField :label="t('trips.fields.end')" :hint="t('trips.fields.optional')">
        <DateField v-model="form.endDate" :min="form.startDate" />
      </UFormField>
    </div>

    <UFormField :label="t('trips.fields.description')" :hint="t('trips.fields.optional')">
      <UTextarea v-model="form.description" :rows="4" autoresize :placeholder="t('trips.fields.descriptionPlaceholder')" class="w-full" />
    </UFormField>
  </div>
</template>
