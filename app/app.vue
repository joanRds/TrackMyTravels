<template>
  <div class="shell">
    <header class="topbar">
      <NuxtLink to="/" class="wordmark">FollowMyTravels</NuxtLink>
      <nav aria-label="Navigation principale">
        <NuxtLink to="/">Atlas</NuxtLink>
      </nav>
    </header>
    <NuxtPage />
  </div>
</template>

<style scoped>
.shell { min-height: 100%; display: flex; flex-direction: column; }
.topbar {
  display: flex;
  align-items: baseline;
  gap: 2rem;
  padding: 0.9rem 1.5rem;
  position: relative;
  z-index: 2;
}
.wordmark {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: var(--step-1);
  font-variation-settings: 'wdth' 85;
  letter-spacing: -0.01em;
  color: var(--ink);
  text-decoration: none;
}
nav { display: flex; gap: 1.25rem; }
nav a { color: var(--mist); text-decoration: none; }
nav a.router-link-exact-active { color: var(--ink); text-decoration: underline; text-decoration-color: var(--glow); text-underline-offset: 6px; }
</style>
