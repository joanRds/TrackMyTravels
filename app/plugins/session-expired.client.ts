// Si une API répond 401 (session expirée, mot de passe changé ailleurs), on renvoie vers la connexion.
export default defineNuxtPlugin(() => {
  const { clear } = useUserSession()
  globalThis.$fetch = $fetch.create({
    async onResponseError({ request, response }) {
      const url = typeof request === 'string' ? request : ''
      if (response.status === 401 && url.startsWith('/api/') && !url.startsWith('/api/auth/')) {
        await clear()
        await navigateTo('/connexion')
      }
    },
  }) as typeof $fetch
})
