// Pages ouvertes sans compte. Les autres renvoient vers la connexion (ou le premier lancement).
const PUBLIC_PAGES = ['/login', '/signup', '/reset-password', '/welcome']

export default defineNuxtRouteMiddleware(async (to) => {
  const { loggedIn, user } = useUserSession()
  const isPublic = PUBLIC_PAGES.includes(to.path)

  if (loggedIn.value) {
    if (to.path === '/login' || to.path === '/welcome') return navigateTo('/')
    if (to.path === '/admin' && user.value?.role !== 'admin') return navigateTo('/')
    return
  }
  if (isPublic && to.path !== '/welcome') return

  const status = await $fetch('/api/auth/status').catch(() => null)
  if (status?.setupNeeded) return to.path === '/welcome' ? undefined : navigateTo('/welcome')
  if (to.path === '/welcome') return navigateTo('/login')
  return navigateTo({ path: '/login', query: to.fullPath !== '/' ? { next: to.fullPath } : undefined })
})
