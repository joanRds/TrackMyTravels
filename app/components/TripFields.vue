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

const statusItems = [
  { label: 'Prévu', value: 'planned', description: 'à planifier' },
  { label: 'Déjà fait', value: 'done', description: 'dans le carnet de bord' },
]
</script>

<template>
  <div class="form">
    <UFormField label="Titre" required>
      <UInput v-model="form.title" required maxlength="200" placeholder="Japon au printemps" class="w-full" />
    </UFormField>

    <UFormField label="Ce voyage est">
      <URadioGroup v-model="form.status" :items="statusItems" orientation="horizontal" variant="card" indicator="hidden" />
    </UFormField>

    <div class="pair">
      <UFormField label="Départ" hint="facultatif">
        <DateField v-model="form.startDate" />
      </UFormField>
      <UFormField label="Retour" hint="facultatif">
        <DateField v-model="form.endDate" :min="form.startDate" />
      </UFormField>
    </div>

    <UFormField label="Description" hint="facultatif">
      <UTextarea v-model="form.description" :rows="4" autoresize placeholder="L’idée du voyage, avec qui, pourquoi…" class="w-full" />
    </UFormField>
  </div>
</template>
