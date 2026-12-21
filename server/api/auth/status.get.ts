// Ce que les pages publiques ont besoin de savoir avant la connexion.
export default defineEventHandler(async () => ({
  setupNeeded: await setupNeeded(),
  // Sur la démo, les identifiants sont publics et affichés sur la page de connexion.
  demo: isDemo() ? { email: DEMO_EMAIL, password: DEMO_PASSWORD } : null,
}))
