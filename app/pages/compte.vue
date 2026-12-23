<script setup lang="ts">
import 'flag-icons/css/flag-icons.min.css'
useHead({ title: 'Mon compte · TrackMyTravels' })
const { user, fetch: refreshSession, clear } = useUserSession()
const toast = useToast()

const name = ref(user.value?.name ?? '')
const savingName = ref(false)
async function saveName() {
  savingName.value = true
  try {
    await $fetch('/api/account', { method: 'PATCH', body: { name: name.value } })
    await refreshSession()
    toast.add({ title: 'Nom enregistré', icon: 'i-lucide-check', color: 'success' })
  } catch (e) {
    toast.add({ title: apiError(e, 'Le nom n’a pas été enregistré'), icon: 'i-lucide-circle-alert', color: 'error' })
  } finally {
    savingName.value = false
  }
}

// --- Mes bases ---
interface Base { id: string; name: string; countryCode: string | null; lat: number | null; lng: number | null }
interface BaseSuggestion { name: string; countryCode: string | null; lat: number | null; lng: number | null; count: number }
const { data: baseData, refresh: refreshBases } = await useFetch<{ bases: Base[]; suggestions: BaseSuggestion[] }>('/api/bases', {
  default: () => ({ bases: [], suggestions: [] }),
})
const { data: shapes } = useCountryShapes()
const countryList = computed(() =>
  (shapes.value?.features ?? [])
    .map((f) => ({ code: f.properties.code, name: f.properties.name }))
    .filter((c, i, all) => all.findIndex((x) => x.code === c.code) === i),
)
const baseQuery = ref('')
async function addBase(b: { name: string; countryCode: string | null; lat: number | null; lng: number | null }) {
  try {
    await $fetch('/api/bases', { method: 'POST', body: { name: b.name, countryCode: b.countryCode, lat: b.lat, lng: b.lng } })
    baseQuery.value = ''
    await refreshBases()
  } catch (e) {
    toast.add({ title: apiError(e, 'La base n’a pas été ajoutée'), icon: 'i-lucide-circle-alert', color: 'error' })
  }
}
async function removeBase(b: Base) {
  await $fetch(`/api/bases/${b.id}`, { method: 'DELETE' })
  await refreshBases()
}

const pw = reactive({ current: '', password: '' })
const savingPw = ref(false)
const pwError = ref('')
async function savePassword() {
  savingPw.value = true
  pwError.value = ''
  try {
    await $fetch('/api/account/password', { method: 'PUT', body: pw })
    await refreshSession()
    pw.current = ''
    pw.password = ''
    toast.add({ title: 'Mot de passe changé', description: 'Tes autres appareils ont été déconnectés.', icon: 'i-lucide-check', color: 'success' })
  } catch (e) {
    pwError.value = apiError(e, 'Le mot de passe n’a pas été changé')
  } finally {
    savingPw.value = false
  }
}

interface ImportState {
  phase: 'lecture' | 'import' | 'termine' | 'erreur'
  tripsTotal: number; tripsCreated: number; tripsSkipped: number
  stepsCreated: number; stepsSkipped: number
  photosTotal: number; photosDone: number; photosCreated: number; photosSkipped: number; photosFailed: number
  videosIgnored: number
  message: string | null
}
// Import Polarsteps désactivé (audit de sécurité) : passer à true avec server/utils/importFlag.ts une fois corrigé.
const importEnabled = false
const imp = ref<ImportState | null>(null)
const uploadPct = ref<number | null>(null)
const importError = ref('')
let timer: ReturnType<typeof setInterval> | undefined
const importing = computed(() => uploadPct.value !== null || imp.value?.phase === 'lecture' || imp.value?.phase === 'import')

async function pollImport() {
  imp.value = await $fetch<ImportState | null>('/api/import/polarsteps')
  if (!imp.value || imp.value.phase === 'termine' || imp.value.phase === 'erreur') clearInterval(timer)
}
function sendExport(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  importError.value = ''
  uploadPct.value = 0
  const xhr = new XMLHttpRequest()
  xhr.open('POST', '/api/import/polarsteps')
  xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) uploadPct.value = Math.round((ev.loaded / ev.total) * 100) }
  xhr.onload = () => {
    uploadPct.value = null
    if (xhr.status === 202) {
      clearInterval(timer)
      timer = setInterval(pollImport, 1500)
      pollImport()
    } else {
      importError.value = (() => { try { return JSON.parse(xhr.responseText).statusMessage } catch { return '' } })() || 'L’envoi a échoué.'
    }
  }
  xhr.onerror = () => { uploadPct.value = null; importError.value = 'L’envoi a échoué.' }
  xhr.send(file)
}
onMounted(() => { if (importEnabled) pollImport() })
onBeforeUnmount(() => clearInterval(timer))

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/connexion')
}
</script>

<template>
  <main class="page">
    <h1>Mon compte</h1>
    <p class="who">Connecté avec {{ user?.email }}<template v-if="user?.role === 'admin'">, administrateur</template>.</p>

    <section>
      <h2>Nom affiché</h2>
      <form class="form" @submit.prevent="saveName">
        <UFormField label="Prénom ou pseudo" required>
          <UInput v-model="name" maxlength="80" required class="w-full" />
        </UFormField>
        <div><UButton type="submit" :loading="savingName" label="Enregistrer le nom" /></div>
      </form>
    </section>

    <section>
      <h2>Mes bases</h2>
      <p class="hint">
        Les lieux d’où tu pars et où tu reviens (ton aéroport de départ, ta ville). Ils ne comptent pas dans le « pays le plus visité » ni dans le record du voyage
        avec le plus de pays. Leur pays reste visité sur l’atlas et dans ta liste, et les kilomètres parcourus ne changent pas.
      </p>
      <ul v-if="baseData.bases.length" class="bases">
        <li v-for="b in baseData.bases" :key="b.id">
          <span v-if="b.countryCode" :class="`fi fi-${b.countryCode.toLowerCase()}`" class="flag" aria-hidden="true" />
          <span class="grow">{{ b.name }}</span>
          <UButton color="neutral" variant="ghost" size="xs" icon="i-lucide-x" :aria-label="`Retirer la base ${b.name}`" @click="removeBase(b)" />
        </li>
      </ul>
      <p v-else class="hint">Aucune base pour l’instant.</p>
      <div v-if="baseData.suggestions.length" class="suggest">
        <p class="hint">Souvent en première ou dernière étape de tes voyages :</p>
        <div class="chips">
          <UButton
            v-for="s in baseData.suggestions"
            :key="s.name"
            color="neutral"
            variant="outline"
            size="sm"
            icon="i-lucide-plus"
            :label="`${s.name} (${s.count} voyages)`"
            @click="addBase(s)"
          />
        </div>
      </div>
      <UFormField label="Ajouter une base">
        <PlaceSearch v-model="baseQuery" :countries="countryList" @choose="addBase({ name: $event.name, countryCode: $event.countryCode, lat: $event.lat, lng: $event.lng })" />
      </UFormField>
    </section>

    <section>
      <h2>Mot de passe</h2>
      <form class="form" @submit.prevent="savePassword">
        <input type="email" :value="user?.email" autocomplete="username" hidden readonly>
        <UFormField label="Mot de passe actuel" required>
          <PasswordInput v-model="pw.current" autocomplete="current-password" />
        </UFormField>
        <UFormField label="Nouveau mot de passe" hint="10 caractères minimum" required>
          <PasswordInput v-model="pw.password" autocomplete="new-password" />
        </UFormField>
        <UAlert v-if="pwError" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="pwError" />
        <div><UButton type="submit" :loading="savingPw" label="Changer le mot de passe" /></div>
      </form>
    </section>

    <section v-if="importEnabled">
      <h2>Importer depuis Polarsteps</h2>
      <p class="hint">
        Dans Polarsteps, demande l’export de tes données (fichier <code>user_data.zip</code>), puis envoie-le ici. Voyages, étapes, textes et photos sont ajoutés à ton compte.
        Tu peux relancer l’import sans créer de doublons. Les vidéos ne sont pas importées.
      </p>
      <input type="file" accept=".zip,application/zip" :disabled="importing" @change="sendExport">
      <UAlert v-if="importError" class="mt" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="importError" />
      <p v-if="uploadPct !== null" class="hint">Envoi du fichier : {{ uploadPct }} %</p>
      <div v-if="imp" class="hint">
        <p v-if="imp.phase === 'lecture'">Lecture du fichier…</p>
        <p v-else-if="imp.phase === 'import'">Import en cours : photo {{ imp.photosDone }} sur {{ imp.photosTotal }}…</p>
        <UAlert v-else-if="imp.phase === 'erreur'" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="imp.message ?? 'Import interrompu'" />
        <UAlert v-else color="success" variant="subtle" icon="i-lucide-check" title="Import terminé" />
        <ul v-if="imp.phase !== 'lecture'">
          <li>Voyages : {{ imp.tripsCreated }} ajoutés, {{ imp.tripsSkipped }} déjà présents</li>
          <li>Étapes : {{ imp.stepsCreated }} ajoutées, {{ imp.stepsSkipped }} déjà présentes</li>
          <li>Photos : {{ imp.photosCreated }} ajoutées, {{ imp.photosSkipped }} déjà présentes<template v-if="imp.photosFailed">, {{ imp.photosFailed }} illisibles</template></li>
          <li v-if="imp.videosIgnored">{{ imp.videosIgnored }} vidéos ignorées</li>
        </ul>
      </div>
    </section>

    <section>
      <UButton color="neutral" variant="outline" icon="i-lucide-log-out" label="Se déconnecter" @click="logout" />
    </section>
  </main>
</template>

<style scoped>
.page { width: min(100% - 2.5rem, 34rem); margin: 2rem auto 4rem; }
h1 { font-size: var(--step-4); margin-bottom: 0.5rem; }
.who { color: var(--mist); margin: 0 0 2rem; }
section { border-top: 1px solid var(--shoal); padding: 1.5rem 0; }
h2 { font-size: var(--step-1); margin-bottom: 1rem; }
.hint { color: var(--mist); font-size: var(--step--1); margin: 0 0 1rem; }
.mt { margin-top: 1rem; }
.bases { list-style: none; margin: 0 0 1rem; padding: 0; display: flex; flex-direction: column; gap: 0.35rem; }
.bases li { display: flex; align-items: center; gap: 0.6rem; }
.bases .flag { width: 1.4em; line-height: 1em; border-radius: 2px; flex: none; }
.suggest { margin: 0 0 1rem; }
.chips { display: flex; flex-wrap: wrap; gap: 0.4rem; }
</style>
