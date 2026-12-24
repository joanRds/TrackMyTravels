<script setup lang="ts">
// Levier discret collé au bord droit d'une carte : un clic fait sortir, comme une goutte de verre,
// le panneau d'options (slot). Fermé par défaut ; l'état est gardé dans le navigateur.
// `mobileDots` : sur mobile (≤ 760 px), le levier devient une pastille « trois points » en bas à gauche.
const props = defineProps<{ storageKey: string; label: string; mobileDots?: boolean }>()
const { t } = useI18n()

const open = ref(false)
const root = ref<HTMLElement>()
const panelId = useId()

onMounted(() => {
  try {
    open.value = localStorage.getItem(`tmt-mapopts-${props.storageKey}`) === '1'
  } catch {
    // Stockage indisponible : on reste fermé.
  }
  watch(open, (v) => {
    try {
      localStorage.setItem(`tmt-mapopts-${props.storageKey}`, v ? '1' : '0')
    } catch {
      // Sans importance.
    }
  })
  const onDown = (e: PointerEvent) => {
    if (open.value && root.value && !root.value.contains(e.target as Node)) open.value = false
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open.value) open.value = false
  }
  document.addEventListener('pointerdown', onDown)
  document.addEventListener('keydown', onKey)
  onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', onDown)
    document.removeEventListener('keydown', onKey)
  })
})
</script>

<template>
  <div ref="root" class="mot" :class="{ 'is-open': open, 'mot--dots': mobileDots }">
    <div :id="panelId" class="mot-panel lg-glass" role="group" :aria-label="label" :inert="!open">
      <slot />
    </div>
    <button
      type="button"
      class="mot-tab lg-glass"
      :aria-expanded="open"
      :aria-controls="panelId"
      :aria-label="open ? t('mapOptions.close') : t('mapOptions.open')"
      :title="open ? t('mapOptions.close') : t('mapOptions.open')"
      @click="open = !open"
    >
      <span class="mot-grip" aria-hidden="true" />
      <UIcon name="i-lucide-chevron-left" class="mot-chevron" aria-hidden="true" />
      <UIcon v-if="mobileDots" name="i-lucide-ellipsis" class="mot-dots" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.mot {
  --mot-spring: linear(0, 0.2 5%, 0.62 11%, 0.95 17%, 1.1 22%, 1.13 26%, 1.07 33%, 0.99 41%, 0.97 47%, 1 58%, 1.01 72%, 1);
  position: absolute;
  right: env(safe-area-inset-right, 0px);
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  pointer-events: none;
}
.mot > * { pointer-events: auto; }

/* Le levier : une languette de verre collée au bord, zone tactile de 44 px */
.mot-tab {
  position: relative;
  width: 1.6rem;
  height: 4.6rem;
  min-height: 44px;
  padding: 0;
  display: grid;
  place-items: center;
  color: var(--sand);
  cursor: pointer;
  border-radius: 1.1rem 0 0 1.1rem;
  opacity: 0.55;
  transform-origin: right center;
  transition: opacity 0.3s ease, width 0.5s var(--mot-spring), box-shadow 0.4s ease;
  -webkit-tap-highlight-color: transparent;
}
/* cible de 44 px de large sans alourdir la languette */
.mot-tab::before { content: ''; position: absolute; inset: 0 0 0 -0.9rem; }
/* reflet qui glisse sur le verre à l'ouverture */
.mot-tab::after {
  content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  background: linear-gradient(115deg, transparent 30%, rgba(255, 255, 255, 0.35) 48%, transparent 66%);
  transform: translateX(-120%); opacity: 0;
}
.mot-tab:hover, .mot-tab:focus-visible, .is-open .mot-tab { opacity: 1; }
.mot-tab:focus-visible { outline: 2px solid var(--glow); outline-offset: 2px; }
.mot-tab:active { width: 2.1rem; }
.mot-grip {
  position: absolute; left: 0.32rem; top: 50%; width: 2px; height: 1.4rem; translate: 0 -50%;
  border-radius: 2px; background: rgba(241, 233, 216, 0.4);
}
.mot-chevron { width: 1rem; height: 1rem; margin-left: 0.25rem; transition: rotate 0.6s var(--mot-spring); }
.is-open .mot-chevron { rotate: 180deg; }
.is-open .mot-tab { box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.3), inset 0 -1px 2px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(127, 230, 211, 0.4), 0 0 16px rgba(127, 230, 211, 0.3); }
.is-open .mot-tab::after { animation: mot-sheen 0.9s ease-out 0.05s; }
@keyframes mot-sheen {
  0% { transform: translateX(-120%); opacity: 1; }
  100% { transform: translateX(120%); opacity: 0; }
}

/* Le panneau : sort de la languette en s'étirant, avec un ressort élastique */
.mot-panel {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.7rem 0.9rem;
  border-radius: 1.1rem;
  font-size: var(--step--1);
  transform-origin: right center;
  transform: translateX(1.2rem) scale(0.35, 0.55);
  opacity: 0;
  visibility: hidden;
  filter: blur(6px);
  transition:
    transform 0.7s var(--mot-spring),
    opacity 0.25s ease,
    filter 0.35s ease,
    visibility 0s linear 0.7s;
}
.is-open .mot-panel {
  transform: none;
  opacity: 1;
  visibility: visible;
  filter: none;
  transition: transform 0.7s var(--mot-spring), opacity 0.3s ease, filter 0.4s ease, visibility 0s;
}

/* Mobile, variante « trois points » : même gabarit et même style que le groupe + / − de la carte,
   mais côté gauche, au même niveau (bas de la carte). Le panneau s'ouvre au-dessus. */
.mot-dots { display: none; }
@media (max-width: 760px) {
  .mot--dots {
    right: auto;
    left: calc(10px + env(safe-area-inset-left, 0px));
    top: auto;
    bottom: 10px;
    transform: none;
    flex-direction: column-reverse;
    align-items: flex-start;
    gap: 0.5rem;
  }
  .mot--dots .mot-tab {
    width: 29px; height: 29px; min-height: 0;
    border-radius: 6px;
    background: var(--shoal);
    -webkit-backdrop-filter: none; backdrop-filter: none;
    box-shadow: none;
    opacity: 1;
    transform-origin: center;
  }
  .mot--dots .mot-tab:active { width: 29px; scale: 0.93; }
  /* zone tactile élargie à 44 px sans changer la taille visible */
  .mot--dots .mot-tab::before { inset: -8px; }
  .mot--dots .mot-grip, .mot--dots .mot-chevron { display: none; }
  .mot--dots .mot-dots { display: block; width: 1.1rem; height: 1.1rem; filter: invert(0.9) sepia(0.3); }
  .mot--dots.is-open .mot-tab { box-shadow: 0 0 0 1px rgba(127, 230, 211, 0.5); }
  .mot--dots .mot-panel { transform-origin: left bottom; transform: translateY(0.8rem) scale(0.35, 0.55); }
  .mot--dots.is-open .mot-panel { transform: none; }
}

@media (prefers-reduced-motion: reduce) {
  .mot-panel, .is-open .mot-panel { transition: opacity 0.01ms, visibility 0s !important; transform: none; filter: none; }
  .mot-tab, .mot-chevron { transition: none; }
  .is-open .mot-tab::after { animation: none; }
}
</style>
