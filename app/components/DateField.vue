<script setup lang="ts">
import { CalendarDate, parseDate } from '@internationalized/date'

// Champ date au format AAAA-MM-JJ (comme l'API), saisi au clavier ou dans un calendrier.
const model = defineModel<string | null>({ default: '' })
const props = defineProps<{ min?: string | null; max?: string | null; start?: string | null; id?: string }>()

const toDate = (v: string | null | undefined) => {
  if (!v) return undefined
  try {
    return parseDate(v)
  } catch {
    return undefined
  }
}

const value = computed({
  get: () => toDate(model.value),
  set: (d: CalendarDate | undefined | null) => (model.value = d ? d.toString() : ''),
})
const minValue = computed(() => toDate(props.min))
const maxValue = computed(() => toDate(props.max))
// Mois affiché à l'ouverture du calendrier quand aucune date n'est choisie.
const startValue = computed(() => toDate(model.value) ?? toDate(props.start) ?? minValue.value)
const inputDate = useTemplateRef('inputDate')
</script>

<template>
  <UInputDate :id="id" ref="inputDate" v-model="value" :min-value="minValue" :max-value="maxValue" class="w-full">
    <template #trailing>
      <UPopover :reference="inputDate?.inputsRef?.[3]?.$el">
        <UButton color="neutral" variant="link" size="sm" icon="i-lucide-calendar" :aria-label="tr('date.openCalendar')" class="px-0" />
        <template #content>
          <UCalendar v-model="value" :min-value="minValue" :max-value="maxValue" :placeholder="startValue" class="p-2" />
        </template>
      </UPopover>
    </template>
  </UInputDate>
</template>
