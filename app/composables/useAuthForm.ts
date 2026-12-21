// Envoi d'un formulaire d'authentification puis ouverture de la session côté client.
export function useAuthForm() {
  const { fetch: refreshSession } = useUserSession()
  const pending = ref(false)
  const error = ref('')

  async function submit(url: string, body: Record<string, unknown>, next = '/') {
    pending.value = true
    error.value = ''
    try {
      await $fetch(url, { method: 'POST', body })
      await refreshSession()
      // Seulement un chemin interne, pour ne pas servir de redirection vers un autre site.
      await navigateTo(/^\/(?![/\\])/.test(next) ? next : '/')
    } catch (e) {
      error.value = apiError(e, 'Ça n’a pas marché. Vérifie ta connexion et réessaie.')
    } finally {
      pending.value = false
    }
  }
  return { pending, error, submit }
}
