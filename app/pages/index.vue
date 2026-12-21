<script setup lang="ts">
const { data } = await useFetch('/api/health')
</script>

<template>
  <main style="font-family: system-ui; padding: 2rem">
    <h1>FollowMyTravels</h1>
    <p>Squelette en place. Base de données : {{ data?.status ?? 'injoignable' }}</p>
  </main>
</template>
