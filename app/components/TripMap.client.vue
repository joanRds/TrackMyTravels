<script setup lang="ts">
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import type { CountryCollection } from '~/composables/useCountries'
import { photoUrl, transports, type Photo, type Step, type Transport } from '~/composables/useTravel'

maplibregl.setWorkerUrl(workerUrl)

const props = defineProps<{
  shapes: CountryCollection
  steps: Step[]
  picking: boolean
  picked: { lat: number; lng: number } | null
  activeStepId: string | null
  photos: Photo[]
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
// map.loaded() repasse à false pendant les rendus : on garde notre propre indicateur.
let ready = false

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
const located = computed(() => props.steps.filter((s) => s.lat != null && s.lng != null))

// Arc de grand cercle entre deux points, pour les trajets en avion.
function greatCircle(a: [number, number], b: [number, number], n = 48): [number, number][] {
  const rad = Math.PI / 180
  const [l1, p1] = [a[0] * rad, a[1] * rad]
  const [l2, p2] = [b[0] * rad, b[1] * rad]
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2))
  if (d === 0) return [a, b]
  const pts: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const f = i / n
    const A = Math.sin((1 - f) * d) / Math.sin(d)
    const B = Math.sin(f * d) / Math.sin(d)
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2)
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2)
    const z = A * Math.sin(p1) + B * Math.sin(p2)
    pts.push([Math.atan2(y, x) / rad, Math.atan2(z, Math.sqrt(x * x + y * y)) / rad])
  }
  // Évite le saut à l'antiméridien
  for (let i = 1; i < pts.length; i++) {
    while (pts[i]![0] - pts[i - 1]![0] > 180) pts[i]![0] -= 360
    while (pts[i]![0] - pts[i - 1]![0] < -180) pts[i]![0] += 360
  }
  return pts
}

function routeData(): GeoJSON.FeatureCollection {
  const feats: GeoJSON.Feature[] = []
  const pts = located.value
  for (let i = 1; i < pts.length; i++) {
    const a: [number, number] = [pts[i - 1]!.lng!, pts[i - 1]!.lat!]
    const b: [number, number] = [pts[i]!.lng!, pts[i]!.lat!]
    const transport: Transport = pts[i]!.transport ?? 'other'
    feats.push({
      type: 'Feature',
      properties: { transport },
      geometry: { type: 'LineString', coordinates: transport === 'plane' ? greatCircle(a, b) : [a, b] },
    })
  }
  return { type: 'FeatureCollection', features: feats }
}

function countriesData(): CountryCollection {
  const codes = new Set(props.steps.map((s) => s.countryCode).filter(Boolean))
  return { ...props.shapes, features: props.shapes.features.filter((f) => codes.has(f.properties.code)) }
}

function renderMarkers() {
  markers.forEach((m) => m.remove())
  markers = located.value.map((s) => {
    const node = document.createElement('button')
    node.type = 'button'
    node.className = 'step-marker' + (s.id === props.activeStepId ? ' is-active' : '')
    node.textContent = String(props.steps.indexOf(s) + 1)
    node.setAttribute('aria-label', `Étape ${props.steps.indexOf(s) + 1} : ${s.name}`)
    node.addEventListener('click', (e) => {
      e.stopPropagation()
      emit('select', s.id)
    })
    return new maplibregl.Marker({ element: node }).setLngLat([s.lng!, s.lat!]).addTo(map!)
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
      node.setAttribute('aria-label', p.caption ? `Photo : ${p.caption}` : 'Ouvrir la photo')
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
        ...(Object.keys(transports) as Transport[]).map(
          (t): maplibregl.LayerSpecification => ({
            id: `route-${t}`,
            type: 'line',
            source: 'route',
            filter: ['==', ['get', 'transport'], t],
            layout: { 'line-cap': 'butt' },
            paint: { 'line-color': glow, 'line-width': 2.4, 'line-dasharray': transports[t].dash },
          }),
        ),
      ],
    },
    center: [10, 30],
    zoom: 1.4,
    maxZoom: 14,
    attributionControl: false,
  })
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')
  map.on('load', () => {
    ready = true
    renderPhotos()
    renderMarkers()
    renderPicked()
    fit(false)
  })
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
    renderMarkers()
  },
  { deep: true },
)
watch(() => props.photos, () => ready && renderPhotos(), { deep: true })
watch(() => props.activeStepId, () => ready && renderMarkers())
watch(() => props.picked, renderPicked)
watch(
  () => props.picking,
  (on) => {
    if (map) map.getCanvas().style.cursor = on ? 'crosshair' : ''
  },
)

defineExpose({ fit: () => fit(true) })
onBeforeUnmount(() => map?.remove())
</script>

<template>
  <div ref="el" class="trip-map" role="application" aria-label="Carte de l’itinéraire" />
</template>

<style scoped>
.trip-map { position: absolute; inset: 0; }
.trip-map :deep(.maplibregl-ctrl-group) { background: var(--shoal); border-radius: 6px; box-shadow: none; }
.trip-map :deep(.maplibregl-ctrl-group button + button) { border-top-color: var(--ocean); }
.trip-map :deep(.maplibregl-ctrl-icon) { filter: invert(0.9) sepia(0.3); }
.trip-map :deep(.step-marker) {
  z-index: 2;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 2px solid var(--glow);
  background: var(--abyss);
  color: var(--ink);
  font: 700 12px/1 var(--font-body);
  cursor: pointer;
  box-shadow: 0 0 10px rgb(127 230 211 / 0.5);
  padding: 0;
}
.trip-map :deep(.step-marker.is-active) { background: var(--glow); color: var(--abyss); }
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
