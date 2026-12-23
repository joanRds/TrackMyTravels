// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: true },
  modules: ['@nuxt/ui', 'nuxt-auth-utils', '@nuxtjs/i18n'],
  // Français et anglais, sans préfixe dans les adresses : la langue vient du compte, du cookie, puis du navigateur.
  i18n: {
    strategy: 'no_prefix',
    defaultLocale: 'fr',
    locales: [
      { code: 'fr', language: 'fr-FR', name: 'Français', file: 'fr.json' },
      { code: 'en', language: 'en-GB', name: 'English', file: 'en.json' },
    ],
    detectBrowserLanguage: { useCookie: true, cookieKey: 'tmt-locale', cookieSecure: true, fallbackLocale: 'fr', redirectOn: 'root' },
  },
  // Polices et icônes embarquées : l'app ne dépend d'aucun service externe (utile sur le Pi).
  ui: { fonts: false },
  icon: { serverBundle: { collections: ['lucide'] }, clientBundle: { scan: true } },
  colorMode: { preference: 'dark', fallback: 'dark', storageKey: 'tmt-color-mode' },
  css: ['~/assets/css/main.css', 'maplibre-gl/dist/maplibre-gl.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'fr' },
      title: 'TrackMyTravels',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#071c23' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32.png' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
      ],
    },
  },
  runtimeConfig: {
    // Surchargées par les variables NUXT_DATABASE_URL et NUXT_UPLOAD_DIR
    databaseUrl: 'postgres://travels:travels@localhost:5432/travels',
    uploadDir: './data/uploads',
    // Recherche en ligne des petits lieux (OpenStreetMap). Vide pour la désactiver.
    photonUrl: 'https://photon.komoot.io/api/',
    // Météo des étapes (Open-Meteo, relevés historiques) et taux de change (Frankfurter, BCE).
    // Vides : ces fonctions sont désactivées et la saisie reste manuelle.
    weatherUrl: 'https://archive-api.open-meteo.com/v1/archive',
    ratesUrl: 'https://api.frankfurter.dev/v1',
    // Derrière un proxy (Render, Caddy…), lire l'IP du visiteur dans X-Forwarded-For pour limiter les essais.
    trustProxy: false,
    session: {
      maxAge: 60 * 60 * 24 * 30,
      // NUXT_SESSION_COOKIE_SECURE=false pour un accès en http simple sur le réseau local.
      cookie: { secure: true, sameSite: 'lax', httpOnly: true },
    },
  },
  routeRules: {
    // Anciennes adresses (avant le passage des pages en anglais)
    '/voyages': { redirect: '/trips' },
    '/voyages/nouveau': { redirect: '/trips/new' },
    '/voyages/**': { redirect: '/trips/**' },
    '/connexion': { redirect: '/login' },
    '/inscription': { redirect: '/signup' },
    '/bienvenue': { redirect: '/welcome' },
    '/compte': { redirect: '/account' },
    '/reinitialiser': { redirect: '/reset-password' },
    '/**': { headers: { 'referrer-policy': 'same-origin', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY' } },
  },
})
