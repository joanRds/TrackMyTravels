// Change la langue : cookie, et compte quand on est connecté.
export function useLocalePick() {
  const { locale, setLocale } = useI18n()
  const { loggedIn, fetch: refreshSession } = useUserSession()

  return async function pick(code: 'fr' | 'en') {
    if (code === locale.value) return
    await setLocale(code)
    if (!loggedIn.value) return
    try {
      await $fetch('/api/account', { method: 'PATCH', body: { locale: code } })
      await refreshSession()
    } catch { /* le cookie suffit si l'enregistrement échoue */ }
  }
}
