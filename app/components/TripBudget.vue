<script setup lang="ts">
import { apiError, formatMoney, type Expense } from '~/composables/useTravel'

const props = defineProps<{
  tripId: string
  budgetEur: number | null
  expenses: Expense[]
  steps: { id: string; name: string }[]
}>()
const emit = defineEmits<{ changed: [] }>()

const toast = useToast()
const catInfo = (v: string) => expenseCategories.find((c) => c.value === v) ?? expenseCategories[5]!
const stepName = (id: string | null) => props.steps.find((s) => s.id === id)?.name
const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const formatDay = (d: string) => dateFmt.format(new Date(`${d}T00:00:00Z`))

// --- Totaux ---
const total = computed(() => props.expenses.reduce((s, e) => s + e.amountEur, 0))
const byCategory = computed(() => {
  const sums = new Map<string, number>()
  for (const e of props.expenses) sums.set(e.category, (sums.get(e.category) ?? 0) + e.amountEur)
  return expenseCategories
    .map((c) => ({ ...c, sum: sums.get(c.value) ?? 0 }))
    .filter((c) => c.sum > 0)
    .sort((a, b) => b.sum - a.sum)
})
const topSum = computed(() => Math.max(1, ...byCategory.value.map((c) => c.sum)))
const left = computed(() => (props.budgetEur != null ? props.budgetEur - total.value : null))
const usedPct = computed(() => (props.budgetEur ? Math.min(100, (total.value / props.budgetEur) * 100) : 0))

// --- Budget prévu ---
const editingBudget = ref(false)
const budgetDraft = ref<number | undefined>(undefined)
const budgetSaving = ref(false)
function openBudget() {
  budgetDraft.value = props.budgetEur ?? undefined
  editingBudget.value = true
}
async function saveBudget(value: number | null) {
  budgetSaving.value = true
  try {
    await $fetch(`/api/trips/${props.tripId}`, { method: 'PATCH', body: { budgetEur: value } })
    editingBudget.value = false
    emit('changed')
  } catch (e) {
    toast.add({ title: apiError(e, 'Le budget n’a pas été enregistré'), icon: 'i-lucide-circle-alert', color: 'error' })
  } finally {
    budgetSaving.value = false
  }
}

// --- Saisie d'une dépense ---
interface Draft {
  label: string
  amount: number | undefined
  currency: string
  // 1 € = perEuro unités de la monnaie (plus parlant que « 1 yen = 0,006 € »)
  perEuro: number | undefined
  category: ExpenseCategory
  stepId: string
  spentOn: string
}
const NONE = 'none'
const blank = (): Draft => ({ label: '', amount: undefined, currency: 'EUR', perEuro: undefined, category: 'other', stepId: NONE, spentOn: '' })

const formOpen = ref(false)
const editingId = ref<string | null>(null)
const draft = reactive<Draft>(blank())
const saving = ref(false)
const formError = ref('')
const rateNote = ref('')
const rateLoading = ref(false)
let rateEdited = false
let rateSeq = 0

const currencyItems = currencies.map((c) => ({ label: `${c.code} · ${c.name}`, value: c.code }))
const categoryItems = expenseCategories.map((c) => ({ label: c.label, value: c.value, icon: c.icon }))
const stepItems = computed(() => [{ label: 'Tout le voyage', value: NONE }, ...props.steps.map((s) => ({ label: s.name, value: s.id }))])

const isEuro = computed(() => draft.currency === 'EUR')
const amountEur = computed(() => {
  if (!draft.amount) return null
  if (isEuro.value) return draft.amount
  return draft.perEuro ? draft.amount / draft.perEuro : null
})

function openNew() {
  Object.assign(draft, blank())
  editingId.value = null
  formError.value = ''
  rateNote.value = ''
  rateEdited = false
  formOpen.value = true
}
function openEdit(e: Expense) {
  Object.assign(draft, {
    label: e.label,
    amount: e.amount,
    currency: e.currency,
    perEuro: e.currency === 'EUR' ? undefined : +(1 / e.rateToEur).toPrecision(6),
    category: e.category,
    stepId: e.stepId ?? NONE,
    spentOn: e.spentOn ?? '',
  })
  editingId.value = e.id
  formError.value = ''
  rateNote.value = ''
  rateEdited = true
  formOpen.value = true
}

// Taux proposé automatiquement ; on ne l'écrase plus dès que tu l'as modifié toi-même.
async function fetchRate() {
  if (isEuro.value) return
  const info = currencies.find((c) => c.code === draft.currency)
  if (!info?.auto) {
    rateNote.value = 'Pas de taux automatique pour cette monnaie : saisis-le à la main.'
    return
  }
  const seq = ++rateSeq
  rateLoading.value = true
  rateNote.value = ''
  try {
    const res = await $fetch<{ rateToEur: number; date: string | null }>('/api/rates', {
      query: { currency: draft.currency, date: draft.spentOn || undefined },
    })
    if (seq !== rateSeq || rateEdited) return
    draft.perEuro = +(1 / res.rateToEur).toPrecision(6)
    rateNote.value = res.date ? `Taux du ${formatDay(res.date)} (Banque centrale européenne). Tu peux le corriger.` : ''
  } catch (e) {
    if (seq === rateSeq) rateNote.value = apiError(e, 'Taux indisponible. Saisis-le à la main.')
  } finally {
    if (seq === rateSeq) rateLoading.value = false
  }
}
watch(() => draft.currency, () => {
  if (!formOpen.value) return
  rateEdited = false
  draft.perEuro = undefined
  fetchRate()
})
watch(() => draft.spentOn, () => formOpen.value && !rateEdited && fetchRate())
function useAutoRate() {
  rateEdited = false
  fetchRate()
}

async function submit() {
  formError.value = ''
  if (!draft.amount || draft.amount <= 0) {
    formError.value = 'Indique un montant supérieur à zéro'
    return
  }
  if (!isEuro.value && !draft.perEuro) {
    formError.value = 'Indique le taux de change de cette monnaie'
    return
  }
  saving.value = true
  const body = {
    label: draft.label,
    category: draft.category,
    amount: draft.amount,
    currency: draft.currency,
    rateToEur: isEuro.value ? 1 : +(1 / draft.perEuro!).toFixed(8),
    spentOn: draft.spentOn || null,
    stepId: draft.stepId === NONE ? null : draft.stepId,
  }
  try {
    if (editingId.value) await $fetch(`/api/expenses/${editingId.value}`, { method: 'PATCH', body })
    else await $fetch(`/api/trips/${props.tripId}/expenses`, { method: 'POST', body })
    formOpen.value = false
    toast.add({ title: editingId.value ? 'Dépense modifiée' : 'Dépense ajoutée', icon: 'i-lucide-check', color: 'success' })
    emit('changed')
  } catch (e) {
    formError.value = apiError(e, 'La dépense n’a pas pu être enregistrée. Réessaie.')
  } finally {
    saving.value = false
  }
}

async function remove(e: Expense) {
  try {
    await $fetch(`/api/expenses/${e.id}`, { method: 'DELETE' })
    toast.add({ title: `« ${e.label} » supprimée`, icon: 'i-lucide-trash-2', color: 'neutral' })
    emit('changed')
  } catch (err) {
    toast.add({ title: apiError(err, 'La dépense n’a pas été supprimée'), icon: 'i-lucide-circle-alert', color: 'error' })
  }
}
</script>

<template>
  <section class="budget" aria-labelledby="budget-title">
    <h2 id="budget-title">Budget</h2>

    <div class="summary">
      <p class="spent">
        <strong>{{ formatMoney(total) }}</strong>
        <span>dépensés</span>
      </p>
      <div v-if="budgetEur != null && !editingBudget" class="planned">
        <p>
          sur {{ formatMoney(budgetEur) }} prévus
          <template v-if="left != null">
            ·
            <span :class="left < 0 ? 'over' : 'under'">
              {{ left < 0 ? `${formatMoney(-left)} de trop` : `${formatMoney(left)} restants` }}
            </span>
          </template>
        </p>
        <div
          class="meter"
          role="progressbar"
          :aria-valuenow="Math.round(usedPct)"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-label="Part du budget dépensée"
        >
          <span :class="{ 'is-over': left != null && left < 0 }" :style="{ width: `${usedPct}%` }" />
        </div>
        <UButton color="neutral" variant="link" size="xs" class="px-0" label="Modifier le budget prévu" @click="openBudget" />
      </div>
      <UButton v-else-if="!editingBudget" color="neutral" variant="outline" size="sm" icon="i-lucide-target" label="Fixer un budget prévu" @click="openBudget" />
      <form v-if="editingBudget" class="budget-form" @submit.prevent="saveBudget(budgetDraft ?? null)">
        <UFormField label="Budget prévu en euros">
          <UInputNumber v-model="budgetDraft" :min="0" :step="50" :increment="false" :decrement="false" :format-options="{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }" class="w-44" />
        </UFormField>
        <UButton type="submit" size="sm" :loading="budgetSaving" label="Enregistrer" />
        <UButton v-if="budgetEur != null" color="neutral" variant="ghost" size="sm" label="Retirer" @click="saveBudget(null)" />
        <UButton color="neutral" variant="ghost" size="sm" label="Annuler" @click="editingBudget = false" />
      </form>
    </div>

    <ul v-if="byCategory.length" class="cats" aria-label="Répartition par catégorie">
      <li v-for="c in byCategory" :key="c.value">
        <span class="cat-name"><UIcon :name="c.icon" />{{ c.label }}</span>
        <span class="cat-track"><span class="cat-bar" :style="{ width: `${Math.max(2, (c.sum / topSum) * 100)}%` }" /></span>
        <span class="cat-sum">{{ formatMoney(c.sum) }}</span>
      </li>
    </ul>

    <ul v-if="expenses.length" class="list" aria-label="Dépenses">
      <li v-for="e in expenses" :key="e.id">
        <UIcon :name="catInfo(e.category).icon" class="row-icon" :aria-label="catInfo(e.category).label" />
        <div class="row-main">
          <span class="row-label">{{ e.label }}</span>
          <span class="row-meta">
            {{ catInfo(e.category).label }}<template v-if="stepName(e.stepId)"> · {{ stepName(e.stepId) }}</template><template v-if="e.spentOn"> · {{ formatDay(e.spentOn) }}</template>
          </span>
        </div>
        <div class="row-amount">
          <strong>{{ formatMoney(e.amountEur) }}</strong>
          <span v-if="e.currency !== 'EUR'">{{ formatMoney(e.amount, e.currency) }}</span>
        </div>
        <div class="row-actions">
          <UButton color="neutral" variant="ghost" size="xs" icon="i-lucide-pencil" :aria-label="`Modifier ${e.label}`" @click="openEdit(e)" />
          <UButton color="error" variant="ghost" size="xs" icon="i-lucide-trash-2" :aria-label="`Supprimer ${e.label}`" @click="remove(e)" />
        </div>
      </li>
    </ul>
    <p v-else-if="!formOpen" class="empty">Aucune dépense pour l’instant. Note ce que tu paies pour suivre ton budget.</p>

    <form v-if="formOpen" class="form expense-form" @submit.prevent="submit">
      <UFormField label="Dépense" required>
        <UInput v-model="draft.label" maxlength="200" required placeholder="Billets de train, ramen, hôtel…" class="w-full" />
      </UFormField>
      <div class="pair">
        <UFormField label="Montant" required>
          <UInputNumber v-model="draft.amount" :min="0" :step="1" :increment="false" :decrement="false" :format-options="{ maximumFractionDigits: 2 }" class="w-full" />
        </UFormField>
        <UFormField label="Monnaie">
          <USelectMenu v-model="draft.currency" :items="currencyItems" value-key="value" :search-input="{ placeholder: 'Rechercher une monnaie…' }" class="w-full" />
        </UFormField>
      </div>
      <div v-if="!isEuro" class="rate">
        <UFormField label="Taux de change" :hint="rateLoading ? 'Recherche du taux…' : undefined">
          <div class="rate-row">
            <span>1 € =</span>
            <UInputNumber v-model="draft.perEuro" :min="0" :increment="false" :decrement="false" :format-options="{ maximumSignificantDigits: 6 }" class="w-36" @update:model-value="rateEdited = true" />
            <span>{{ draft.currency }}</span>
            <UButton color="neutral" variant="ghost" size="xs" icon="i-lucide-refresh-cw" label="Taux du jour" @click="useAutoRate" />
          </div>
        </UFormField>
        <p v-if="rateNote" class="rate-note">{{ rateNote }}</p>
        <p v-if="amountEur != null" class="rate-result">≈ {{ formatMoney(amountEur) }}</p>
      </div>
      <div class="pair">
        <UFormField label="Catégorie">
          <USelect v-model="draft.category" :items="categoryItems" value-key="value" class="w-full" />
        </UFormField>
        <UFormField label="Étape" hint="facultatif">
          <USelect v-model="draft.stepId" :items="stepItems" value-key="value" class="w-full" />
        </UFormField>
      </div>
      <UFormField label="Date" hint="facultatif">
        <DateField v-model="draft.spentOn" />
      </UFormField>
      <UAlert v-if="formError" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="formError" />
      <div class="actions">
        <UButton type="submit" :loading="saving" :label="editingId ? 'Enregistrer la dépense' : 'Ajouter la dépense'" />
        <UButton color="neutral" variant="ghost" label="Annuler" @click="formOpen = false" />
      </div>
    </form>
    <UButton v-else icon="i-lucide-plus" label="Ajouter une dépense" class="add" @click="openNew" />
  </section>
</template>

<style scoped>
.budget { margin-top: 3rem; border-top: 1px solid var(--shoal); padding-top: 1.5rem; }
h2 { font-size: var(--step-2); margin-bottom: 1rem; }
.summary { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.75rem 2rem; margin-bottom: 1.25rem; }
.spent { margin: 0; display: flex; flex-direction: column; }
.spent strong { font-family: var(--font-display); font-size: var(--step-4); line-height: 1; color: var(--sand); font-variant-numeric: tabular-nums; }
.spent span { color: var(--mist); font-size: var(--step--1); margin-top: 0.25rem; }
.planned { flex: 1 1 14rem; max-width: 24rem; }
.planned p { margin: 0 0 0.4rem; color: var(--mist); }
.under { color: var(--glow); }
.over { color: #ffb4a2; }
.meter { height: 6px; border-radius: 3px; background: var(--shoal); overflow: hidden; margin-bottom: 0.35rem; }
.meter span { display: block; height: 100%; border-radius: 3px; background: var(--gold); }
.meter span.is-over { background: #ffb4a2; }
.budget-form { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.5rem; }
.cats { list-style: none; margin: 0 0 1.25rem; padding: 0; display: grid; gap: 0.45rem; }
.cats li { display: grid; grid-template-columns: 8.5rem 1fr 5.5rem; align-items: center; gap: 0.75rem; font-size: var(--step--1); }
.cat-name { display: flex; align-items: center; gap: 0.4rem; color: var(--ink); }
.cat-name :deep(svg) { color: var(--gold); flex: none; }
.cat-track { height: 6px; border-radius: 3px; background: rgb(31 76 86 / 0.55); overflow: hidden; }
.cat-bar { display: block; height: 100%; border-radius: 3px; background: var(--gold); }
.cat-sum { text-align: right; font-variant-numeric: tabular-nums; }
.list { list-style: none; margin: 0 0 1.25rem; padding: 0; }
.list li { display: grid; grid-template-columns: auto 1fr auto auto; align-items: center; gap: 0.75rem; padding: 0.6rem 0; border-bottom: 1px solid rgb(31 76 86 / 0.5); }
.row-icon { color: var(--gold); width: 1.25rem; height: 1.25rem; }
.row-main { display: flex; flex-direction: column; min-width: 0; }
.row-label { overflow-wrap: anywhere; }
.row-meta { color: var(--mist); font-size: var(--step--1); }
.row-amount { display: flex; flex-direction: column; align-items: flex-end; font-variant-numeric: tabular-nums; }
.row-amount span { color: var(--mist); font-size: var(--step--1); }
.row-actions { display: flex; }
.empty { color: var(--mist); }
.expense-form { border-left: 2px solid var(--glow); padding-left: 1.1rem; margin-top: 1rem; }
.rate { display: flex; flex-direction: column; gap: 0.35rem; }
.rate-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.rate-note { margin: 0; color: var(--mist); font-size: var(--step--1); }
.rate-result { margin: 0; color: var(--sand); font-weight: 700; }
.actions { display: flex; gap: 0.5rem; }
@media (max-width: 520px) {
  .cats li { grid-template-columns: 7rem 1fr 4.5rem; gap: 0.5rem; }
  .list li { grid-template-columns: auto 1fr auto; }
  .row-actions { grid-column: 2 / -1; justify-content: flex-end; margin-top: -0.35rem; }
}
</style>
