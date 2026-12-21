<script setup lang="ts">
useHead({ title: 'Administration · TrackMyTravels' })

interface AdminUser {
  id: string
  name: string
  email: string | null
  role: 'admin' | 'user'
  createdAt: string
  trips: number | null
}
interface Invite {
  id: string
  createdAt: string
  expiresAt: string
}

const { user: me } = useUserSession()
const toast = useToast()
const confirm = useConfirm()
const { data: users, refresh: refreshUsers } = await useFetch<AdminUser[]>('/api/admin/users')
const { data: invites, refresh: refreshInvites } = await useFetch<Invite[]>('/api/admin/invites')

// Lien fraîchement créé : affiché une seule fois, le serveur n'en garde que l'empreinte.
const fresh = ref<{ title: string; hint: string; url: string } | null>(null)

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const formatWhen = (d: string) => dateFmt.format(new Date(d))

async function createInvite() {
  try {
    const res = await $fetch<{ path: string; expiresAt: string }>('/api/admin/invites', { method: 'POST' })
    fresh.value = {
      title: 'Lien d’invitation',
      hint: `Envoie-le à la personne à inviter. Il sert une seule fois et expire le ${formatWhen(res.expiresAt)}.`,
      url: location.origin + res.path,
    }
    await refreshInvites()
  } catch (e) {
    toast.add({ title: apiError(e, 'L’invitation n’a pas été créée'), icon: 'i-lucide-circle-alert', color: 'error' })
  }
}

async function revokeInvite(id: string) {
  await $fetch(`/api/admin/invites/${id}`, { method: 'DELETE' })
  await refreshInvites()
  toast.add({ title: 'Invitation annulée', icon: 'i-lucide-check' })
}

async function resetLink(u: AdminUser) {
  try {
    const res = await $fetch<{ path: string; expiresAt: string }>(`/api/admin/users/${u.id}/reset`, { method: 'POST' })
    fresh.value = {
      title: `Lien de réinitialisation pour ${u.name}`,
      hint: `Envoie-le à ${u.email}. Il sert une seule fois et expire le ${formatWhen(res.expiresAt)}.`,
      url: location.origin + res.path,
    }
  } catch (e) {
    toast.add({ title: apiError(e, 'Le lien n’a pas été créé'), icon: 'i-lucide-circle-alert', color: 'error' })
  }
}

async function removeUser(u: AdminUser) {
  const ok = await confirm({
    title: `Supprimer le compte de ${u.name} ?`,
    description: 'Ses voyages, ses étapes et ses photos seront supprimés définitivement.',
    confirmLabel: 'Supprimer le compte',
    danger: true,
  })
  if (!ok) return
  try {
    await $fetch(`/api/admin/users/${u.id}`, { method: 'DELETE' })
    await refreshUsers()
    toast.add({ title: 'Compte supprimé', icon: 'i-lucide-check' })
  } catch (e) {
    toast.add({ title: apiError(e, 'Le compte n’a pas été supprimé'), icon: 'i-lucide-circle-alert', color: 'error' })
  }
}

async function copy() {
  if (!fresh.value) return
  try {
    await navigator.clipboard.writeText(fresh.value.url)
    toast.add({ title: 'Lien copié', icon: 'i-lucide-check' })
  } catch {
    toast.add({ title: 'Copie impossible : sélectionne le lien à la main', icon: 'i-lucide-circle-alert', color: 'warning' })
  }
}
</script>

<template>
  <main class="page">
    <h1>Administration</h1>
    <p class="lead">Invite des proches et aide-les s’ils oublient leur mot de passe. Chaque compte ne voit que ses propres voyages.</p>

    <UAlert v-if="fresh" class="mb-6" color="primary" variant="subtle" icon="i-lucide-link" :title="fresh.title" :description="fresh.hint" close @update:open="fresh = null">
      <template #actions>
        <div class="link-row">
          <UInput :model-value="fresh.url" readonly class="w-full" aria-label="Lien à envoyer" @focus="($event.target as HTMLInputElement).select()" />
          <UButton icon="i-lucide-copy" label="Copier" @click="copy" />
        </div>
      </template>
    </UAlert>

    <section>
      <div class="section-head">
        <h2>Comptes</h2>
        <UButton icon="i-lucide-user-plus" label="Inviter quelqu’un" @click="createInvite" />
      </div>
      <ul class="users">
        <li v-for="u in users" :key="u.id">
          <div class="who">
            <span class="name">{{ u.name }}<UBadge v-if="u.role === 'admin'" color="primary" variant="subtle" size="sm" class="ms-2">Admin</UBadge></span>
            <span class="meta">{{ u.email }} · {{ u.trips ?? 0 }} {{ (u.trips ?? 0) > 1 ? 'voyages' : 'voyage' }}</span>
          </div>
          <div v-if="u.id !== me?.id" class="actions">
            <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-key-round" label="Lien de mot de passe" @click="resetLink(u)" />
            <UButton color="error" variant="ghost" size="sm" icon="i-lucide-trash-2" aria-label="Supprimer le compte" @click="removeUser(u)" />
          </div>
          <span v-else class="meta">C’est toi</span>
        </li>
      </ul>
    </section>

    <section v-if="invites?.length">
      <h2>Invitations en attente</h2>
      <ul class="users">
        <li v-for="i in invites" :key="i.id">
          <span class="meta">Créée le {{ formatWhen(i.createdAt) }}, expire le {{ formatWhen(i.expiresAt) }}</span>
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-x" label="Annuler" @click="revokeInvite(i.id)" />
        </li>
      </ul>
    </section>
  </main>
</template>

<style scoped>
.page { width: min(100% - 2.5rem, 46rem); margin: 2rem auto 4rem; }
h1 { font-size: var(--step-4); margin-bottom: 0.5rem; }
.lead { color: var(--mist); margin: 0 0 2rem; max-width: 60ch; }
section { border-top: 1px solid var(--shoal); padding: 1.5rem 0; }
.section-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 1rem; margin-bottom: 1rem; }
h2 { font-size: var(--step-1); }
section > h2 { margin-bottom: 1rem; }
.users { list-style: none; margin: 0; padding: 0; }
.users li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem 1rem; padding: 0.75rem 0; border-bottom: 1px solid rgb(31 76 86 / 0.5); }
.who { display: flex; flex-direction: column; min-width: 0; }
.name { font-weight: 700; display: flex; align-items: center; }
.meta { color: var(--mist); font-size: var(--step--1); overflow-wrap: anywhere; }
.actions { display: flex; gap: 0.25rem; }
.link-row { display: flex; gap: 0.5rem; width: 100%; }
</style>
