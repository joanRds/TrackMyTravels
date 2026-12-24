<script setup lang="ts">
import type { FeatureCollection } from 'geojson'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import type { CountryCollection } from '~/composables/useCountries'
import { photoUrl, transports, type Photo, type Step, type Transport } from '~/composables/useTravel'
import { transportSvgBodies } from '~/utils/transportIcons'

maplibregl.setWorkerUrl(workerUrl)

const props = defineProps<{
  shapes: CountryCollection
  steps: Step[]
  picking: boolean
  picked: { lat: number; lng: number } | null
  activeStepId: string | null
  photos: Photo[]
  showNumbers?: boolean
  showNames?: boolean
}>()
const emit = defineEmits<{
  pick: [point: { lat: number; lng: number; countryCode: string | null }]
  select: [stepId: string]
  openPhoto: [photoId: string]
}>()

const el = ref<HTMLDivElement>()
let map: maplibregl.Map | undefined
let markers: maplibregl.Marker[] = []
let pickedMarker: maplibregl.Marker | undefined
let photoMarkers: maplibregl.Marker[] = []
let legMarkers: { marker: maplibregl.Marker; a: [number, number]; b: [number, number] }[] = []
// map.loaded() repasse à false pendant les rendus : on garde notre propre indicateur.
let ready = false

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
const located = computed(() => props.steps.filter((s) => s.lat != null && s.lng != null))

interface Leg {
  a: [number, number]
  b: [number, number]
  transport: Transport
}

function legs(): Leg[] {
  const pts = located.value
  const out: Leg[] = []
  for (let i = 1; i < pts.length; i++) {
    const a: [number, number] = [pts[i - 1]!.lng!, pts[i - 1]!.lat!]
    const b: [number, number] = [pts[i]!.lng!, pts[i]!.lat!]
    // Évite le grand détour par l'antiméridien (Tokyo → Los Angeles passe par le Pacifique).
    if (b[0] - a[0] > 180) b[0] -= 360
    else if (b[0] - a[0] < -180) b[0] += 360
    out.push({ a, b, transport: pts[i]!.transport ?? 'other' })
  }
  return out
}

// Les vols sont dessinés en arc : point de contrôle décalé sur le côté, au milieu du trajet.
function arcControl(a: [number, number], b: [number, number]): [number, number] {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const k = 0.22
  return [(a[0] + b[0]) / 2 - dy * k, (a[1] + b[1]) / 2 + dx * k]
}

function arc(a: [number, number], b: [number, number], n = 40): [number, number][] {
  const c = arcControl(a, b)
  const pts: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const u = 1 - t
    pts.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]])
  }
  return pts
}

// Milieu du trajet et cap (en degrés depuis le nord) pour poser l'icône du transport.
function legMiddle(l: Leg): { at: [number, number]; bearing: number } {
  let at: [number, number] = [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2]
  if (l.transport === 'plane') {
    const c = arcControl(l.a, l.b)
    at = [0.25 * l.a[0] + 0.5 * c[0] + 0.25 * l.b[0], 0.25 * l.a[1] + 0.5 * c[1] + 0.25 * l.b[1]]
  }
  const dx = (l.b[0] - l.a[0]) * Math.cos((at[1] * Math.PI) / 180)
  const dy = l.b[1] - l.a[1]
  return { at, bearing: (Math.atan2(dx, dy) * 180) / Math.PI }
}

function routeData(): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: legs().map((l) => ({
      type: 'Feature',
      properties: { plane: l.transport === 'plane' },
      geometry: { type: 'LineString', coordinates: l.transport === 'plane' ? arc(l.a, l.b) : [l.a, l.b] },
    })),
  }
}

function renderLegIcons() {
  legMarkers.forEach((m) => m.marker.remove())
  legMarkers = legs().map((l) => {
    const { at, bearing } = legMiddle(l)
    const node = document.createElement('div')
    node.className = 'leg-marker'
    node.title = transports[l.transport].label
    node.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">${transportSvgBodies[l.transport]}</svg>`
    const marker = new maplibregl.Marker({
      element: node,
      // L'icône d'avion regarde vers le nord-est : on la tourne dans le sens du vol.
      rotation: l.transport === 'plane' ? bearing - 45 : 0,
      rotationAlignment: l.transport === 'plane' ? 'map' : 'viewport',
    })
      .setLngLat(at)
      .addTo(map!)
    return { marker, a: l.a, b: l.b }
  })
  updateLegIcons()
}

// Sur un trajet trop court à l'écran, l'icône cacherait les numéros d'étape.
function updateLegIcons() {
  if (!map) return
  for (const m of legMarkers) {
    const pa = map.project(m.a)
    const pb = map.project(m.b)
    m.marker.getElement().style.visibility = Math.hypot(pa.x - pb.x, pa.y - pb.y) < 70 ? 'hidden' : ''
  }
}

function countriesData(): CountryCollection {
  const codes = new Set(props.steps.map((s) => s.countryCode).filter(Boolean))
  return { ...props.shapes, features: props.shapes.features.filter((f) => codes.has(f.properties.code)) }
}

function renderMarkers() {
  markers.forEach((m) => m.remove())
  // Étapes au même endroit (à ~100 m près) : on les empile verticalement pour les voir toutes.
  const groups = new Map<string, Step[]>()
  for (const s of located.value) {
    const key = `${s.lat!.toFixed(3)},${s.lng!.toFixed(3)}`
    groups.set(key, [...(groups.get(key) ?? []), s])
  }
  markers = located.value.map((s) => {
    const group = groups.get(`${s.lat!.toFixed(3)},${s.lng!.toFixed(3)}`)!
    const n = props.steps.indexOf(s) + 1
    const node = document.createElement('button')
    node.type = 'button'
    node.className = 'step-marker' + (s.id === props.activeStepId ? ' is-active' : '')
    node.setAttribute('aria-label', tr('map.stepAria', { n, name: s.name }))
    const num = document.createElement('span')
    num.className = 'step-num'
    num.textContent = String(n)
    const label = document.createElement('span')
    label.className = 'step-label'
    label.textContent = s.name
    node.append(num, label)
    node.addEventListener('click', (e) => {
      e.stopPropagation()
      emit('select', s.id)
    })
    const dy = (group.indexOf(s) - (group.length - 1) / 2) * (props.showNumbers ? 28 : 18)
    return new maplibregl.Marker({ element: node, offset: [0, dy] }).setLngLat([s.lng!, s.lat!]).addTo(map!)
  })
}

// Photos géolocalisées : petites vignettes rondes sur la carte.
function renderPhotos() {
  photoMarkers.forEach((m) => m.remove())
  photoMarkers = props.photos
    .filter((p) => p.lat != null && p.lng != null)
    .map((p) => {
      const node = document.createElement('button')
      node.type = 'button'
      node.className = 'photo-marker'
      node.setAttribute('aria-label', p.caption ? tr('photo.withCaption', { caption: p.caption }) : tr('photo.open'))
      node.style.backgroundImage = `url(${photoUrl(p)})`
      node.addEventListener('click', (e) => {
        e.stopPropagation()
        emit('openPhoto', p.id)
      })
      // Décalée en haut à droite pour ne pas cacher le numéro de l'étape.
      return new maplibregl.Marker({ element: node, offset: [20, -20] }).setLngLat([p.lng!, p.lat!]).addTo(map!)
    })
}

function renderPicked() {
  pickedMarker?.remove()
  pickedMarker = undefined
  if (!props.picked || !map) return
  const node = document.createElement('div')
  node.className = 'picked-marker'
  pickedMarker = new maplibregl.Marker({ element: node }).setLngLat([props.picked.lng, props.picked.lat]).addTo(map)
  // Un lieu choisi dans les suggestions peut être hors de la vue : on s'y rend.
  if (!map.getBounds().contains([props.picked.lng, props.picked.lat])) {
    map.flyTo({ center: [props.picked.lng, props.picked.lat], zoom: Math.max(map.getZoom(), 5) })
  }
}

function fit(animate: boolean) {
  const pts = located.value
  if (!map || !pts.length) return
  if (pts.length === 1) {
    map.jumpTo({ center: [pts[0]!.lng!, pts[0]!.lat!], zoom: 5 })
    return
  }
  const b = new maplibregl.LngLatBounds()
  pts.forEach((s) => b.extend([s.lng!, s.lat!]))
  map.fitBounds(b, { padding: 70, maxZoom: 7, animate })
}

onMounted(() => {
  const glow = css('--glow')
  map = new maplibregl.Map({
    container: el.value!,
    style: {
      version: 8,
      projection: { type: 'globe' },
      glyphs: CITY_GLYPHS,
      sources: {
        world: { type: 'geojson', data: props.shapes },
        visited: { type: 'geojson', data: countriesData() },
        route: { type: 'geojson', data: routeData() },
      },
      layers: [
        { id: 'ocean', type: 'background', paint: { 'background-color': css('--ocean') } },
        { id: 'land', type: 'fill', source: 'world', paint: { 'fill-color': css('--shoal') } },
        { id: 'trip-countries', type: 'fill', source: 'visited', paint: { 'fill-color': css('--sand'), 'fill-opacity': 0.1 } },
        { id: 'borders', type: 'line', source: 'world', paint: { 'line-color': css('--sand'), 'line-opacity': 0.2, 'line-width': 0.6 } },
        {
          id: 'route-glow',
          type: 'line',
          source: 'route',
          layout: { 'line-cap': 'round' },
          paint: { 'line-color': glow, 'line-width': 9, 'line-blur': 8, 'line-opacity': 0.35 },
        },
        // Un seul trait pour tous les trajets ; les vols, en arc, sont en pointillés.
        {
          id: 'route',
          type: 'line',
          source: 'route',
          filter: ['!', ['get', 'plane']],
          layout: { 'line-cap': 'round' },
          paint: { 'line-color': glow, 'line-width': 2.4 },
        },
        {
          id: 'route-plane',
          type: 'line',
          source: 'route',
          filter: ['get', 'plane'],
          paint: { 'line-color': glow, 'line-width': 2.4, 'line-dasharray': [2, 2] },
        },
      ],
    },
    center: [10, 30],
    zoom: 1.4,
    maxZoom: 14,
    attributionControl: false,
  })
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')
  map.on('load', () => {
    addCityLabels(map!, css, 'route-glow')
    ready = true
    renderPhotos()
    renderLegIcons()
    renderMarkers()
    renderPicked()
    fit(false)
  })
  map.on('zoomend', updateLegIcons)
  map.on('click', (e) => {
    if (!props.picking) return
    const f = map!.queryRenderedFeatures(e.point, { layers: ['land'] })[0]
    emit('pick', { lat: +e.lngLat.lat.toFixed(5), lng: +e.lngLat.lng.toFixed(5), countryCode: (f?.properties?.code as string) ?? null })
  })
})

watch(
  () => props.steps,
  () => {
    if (!map || !ready) return
    ;(map.getSource('route') as maplibregl.GeoJSONSource).setData(routeData())
    ;(map.getSource('visited') as maplibregl.GeoJSONSource).setData(countriesData())
    renderLegIcons()
    renderMarkers()
  },
  { deep: true },
)
watch(() => props.photos, () => ready && renderPhotos(), { deep: true })
watch(() => props.activeStepId, () => ready && renderMarkers())
watch(() => props.showNumbers, () => ready && renderMarkers())
watch(() => props.picked, renderPicked)
watch(
  () => props.picking,
  (on) => {
    if (map) map.getCanvas().style.cursor = on ? 'crosshair' : ''
  },
)

defineExpose({ fit: () => fit(true) })
// Si la place de la carte change après coup (mise en page, fenêtre redimensionnée), on recalcule tout.
let resizeObserver: ResizeObserver | undefined
onMounted(() => {
  resizeObserver = new ResizeObserver(() => {
    if (!map) return
    map.resize()
    if (ready) updateLegIcons()
  })
  if (el.value) resizeObserver.observe(el.value)
})
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  map?.remove()
})
</script>

<template>
  <div ref="el" class="trip-map" :class="{ 'with-num': showNumbers, 'with-name': showNames }" role="application" :aria-label="tr('map.itinerary')" />
</template>

<style scoped>
.trip-map {
  position: absolute;
  inset: 0;
  /* La carte et ses marqueurs forment un bloc isolé : rien ne déborde sur la page, rien ne passe devant le contenu. */
  overflow: hidden;
  isolation: isolate;
  z-index: 0;
}
/* Les marqueurs sont positionnés par MapLibre depuis le coin du conteneur de la carte. */
.trip-map :deep(.maplibregl-marker) { position: absolute; top: 0; left: 0; }
.trip-map :deep(.maplibregl-ctrl-group) { background: var(--shoal); border-radius: 6px; box-shadow: none; }
.trip-map :deep(.maplibregl-ctrl-group button + button) { border-top-color: var(--ocean); }
.trip-map :deep(.maplibregl-ctrl-icon) { filter: invert(0.9) sepia(0.3); }
.trip-map :deep(.step-marker) {
  /* Pas de position ici : MapLibre place le marqueur en absolu, c'est ce qui le garde sur son point. */
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.trip-map :deep(.step-num) {
  display: grid;
  place-items: center;
  width: 14px;
  height: 14px;
  margin: 6px;
  border-radius: 50%;
  border: 3px solid var(--glow);
  background: var(--abyss);
  color: var(--ink);
  font: 700 0/1 var(--font-body);
  box-shadow: 0 0 10px rgb(127 230 211 / 0.5);
}
.trip-map.with-num :deep(.step-num) { width: 26px; height: 26px; margin: 0; border-width: 2px; font-size: 12px; }
.trip-map :deep(.step-label) {
  display: none;
  position: absolute;
  left: 25px;
  top: 50%;
  transform: translateY(-50%);
  max-width: 11rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ink);
  font: 600 12px/1.2 var(--font-body);
  text-shadow: 0 0 3px var(--abyss), 0 0 3px var(--abyss), 0 0 6px var(--abyss);
  pointer-events: none;
}
.trip-map.with-num :deep(.step-label) { left: 31px; }
.trip-map.with-name :deep(.step-label) { display: block; }
.trip-map :deep(.step-marker.is-active) { z-index: 2; }
.trip-map :deep(.step-marker.is-active .step-num) { background: var(--glow); color: var(--abyss); box-shadow: 0 0 0 4px rgb(127 230 211 / 0.3), 0 0 14px var(--glow); }
.trip-map :deep(.leg-marker) {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--ocean);
  color: var(--gold);
  display: grid;
  place-items: center;
  filter: drop-shadow(0 0 3px rgb(255 209 102 / 0.55));
  pointer-events: none;
}
.trip-map :deep(.photo-marker) {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 2px solid var(--sand);
  background-size: cover;
  background-position: center;
  cursor: zoom-in;
  padding: 0;
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.4);
}
.trip-map :deep(.picked-marker) {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px dashed var(--sand);
  background: rgb(232 210 162 / 0.25);
}
</style>
