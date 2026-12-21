// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css', 'maplibre-gl/dist/maplibre-gl.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'fr' },
      title: 'FollowMyTravels',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#071c23' },
      ],
    },
  },
  runtimeConfig: {
    // Surchargées par les variables NUXT_DATABASE_URL et NUXT_UPLOAD_DIR
    databaseUrl: 'postgres://travels:travels@localhost:5432/travels',
    uploadDir: './data/uploads',
  },
})
