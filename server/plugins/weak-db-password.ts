// Prévient au démarrage si la base utilise un mot de passe connu (valeurs par défaut des anciennes versions).
export default defineNitroPlugin(() => {
  const url = String(useRuntimeConfig().databaseUrl ?? '')
  const password = (() => {
    try { return decodeURIComponent(new URL(url).password) } catch { return '' }
  })()
  if (['change-moi', 'travels', 'postgres', 'password'].includes(password)) {
    console.warn('[sécurité] Le mot de passe PostgreSQL est une valeur par défaut. Change-le (voir le README).')
  }
})
