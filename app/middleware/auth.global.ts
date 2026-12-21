// Pages ouvertes sans compte. Les autres renvoient vers la connexion (ou le premier lancement).
const PUBLIC_PAGES = ['/connexion', '/inscription', '/reinitialiser', '/bienvenue']

export default defineNuxtRouteMiddleware(async (to) => {
  const { loggedIn, user } = useUserSession()
  const isPublic = PUBLIC_PAGES.includes(to.path)

  if (loggedIn.value) {
    if (to.path === '/connexion' || to.path === '/bienvenue') return navigateTo('/')
    if (to.path === '/admin' && user.value?.role !== 'admin') return navigateTo('/')
    return
  }
  if (isPublic && to.path !== '/bienvenue') return

  const status = await $fetch('/api/auth/status').catch(() => null)
  if (status?.setupNeeded) return to.path === '/bienvenue' ? undefined : navigateTo('/bienvenue')
  if (to.path === '/bienvenue') return navigateTo('/connexion')
  return navigateTo({ path: '/connexion', query: to.fullPath !== '/' ? { suite: to.fullPath } : undefined })
})
