<script setup lang="ts">
import * as maplibregl from 'maplibre-gl'
// MapLibre charge son worker à côté de son propre fichier : une fois empaqueté par Vite,
// on lui indique explicitement l'URL du worker compilé.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

maplibregl.setWorkerUrl(workerUrl)
import type { CountryCollection, CountriesState } from '~/composables/useCountries'

const props = defineProps<{
  shapes: CountryCollection
  state: CountriesState
  selected: string | null
}>()
const emit = defineEmits<{ select: [code: string | null] }>()

const el = ref<HTMLDivElement>()
let map: maplibregl.Map | undefined

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

// Motif hachuré pour les pays seulement prévus.
function hatchImage(color: string, bg: string) {
  const size = 8
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')!
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, size, size)
  ctx.strokeStyle = color
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(0, size)
  ctx.lineTo(size, 0)
  ctx.moveTo(-size / 2, size / 2)
  ctx.lineTo(size / 2, -size / 2)
  ctx.moveTo(size / 2, size + size / 2)
  ctx.lineTo(size + size / 2, size / 2)
  ctx.stroke()
  return ctx.getImageData(0, 0, size, size)
}

function withStatus(): CountryCollection {
  const visited = new Set([...props.state.manual, ...props.state.fromTrips])
  const planned = new Set(props.state.planned)
  return {
    ...props.shapes,
    features: props.shapes.features.map((f, i) => ({
      ...f,
      id: i,
      properties: {
        ...f.properties,
        status: visited.has(f.properties.code) ? 'visited' : planned.has(f.properties.code) ? 'planned' : 'none',
        selected: f.properties.code === props.selected,
      },
    })),
  }
}

onMounted(() => {
  const sand = css('--sand')
  const shoal = css('--shoal')
  const glow = css('--glow')
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

  map = new maplibregl.Map({
    container: el.value!,
    style: {
      version: 8,
      projection: { type: 'globe' },
      sources: { countries: { type: 'geojson', data: withStatus() } },
      layers: [
        { id: 'ocean', type: 'background', paint: { 'background-color': css('--ocean') } },
        {
          id: 'land',
          type: 'fill',
          source: 'countries',
          filter: ['!=', ['get', 'status'], 'planned'],
          paint: {
            'fill-color': ['match', ['get', 'status'], 'visited', sand, shoal],
            'fill-opacity': reduceMotion ? 1 : 0,
            'fill-opacity-transition': { duration: 1400, delay: 200 },
          },
        },
        {
          id: 'planned',
          type: 'fill',
          source: 'countries',
          filter: ['==', ['get', 'status'], 'planned'],
          paint: { 'fill-pattern': 'hatch' },
        },
        {
          id: 'borders',
          type: 'line',
          source: 'countries',
          paint: {
            'line-color': ['match', ['get', 'status'], 'visited', css('--ocean'), sand],
            'line-opacity': ['match', ['get', 'status'], 'visited', 0.5, 0.22],
            'line-width': 0.6,
          },
        },
        {
          id: 'selected-glow',
          type: 'line',
          source: 'countries',
          filter: ['==', ['get', 'selected'], true],
          paint: { 'line-color': glow, 'line-width': 6, 'line-blur': 5, 'line-opacity': 0.6 },
        },
        {
          id: 'selected',
          type: 'line',
          source: 'countries',
          filter: ['==', ['get', 'selected'], true],
          paint: { 'line-color': glow, 'line-width': 1.6 },
        },
      ],
    },
    center: [12, 38],
    zoom: el.value!.clientWidth < 600 ? 1.2 : 2.1,
    minZoom: 0.8,
    maxZoom: 7,
    attributionControl: false,
  })

  map.addImage('hatch', hatchImage(sand, shoal), { pixelRatio: 2 })
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')

  map.on('load', () => {
    map!.setPaintProperty('land', 'fill-opacity', 1)
  })

  map.on('click', (e) => {
    const f = map!.queryRenderedFeatures(e.point, { layers: ['land', 'planned'] })[0]
    emit('select', (f?.properties?.code as string) ?? null)
  })
  for (const layer of ['land', 'planned']) {
    map.on('mouseenter', layer, () => (map!.getCanvas().style.cursor = 'pointer'))
    map.on('mouseleave', layer, () => (map!.getCanvas().style.cursor = ''))
  }
})

watch(
  () => [props.state, props.selected],
  () => (map?.getSource('countries') as maplibregl.GeoJSONSource | undefined)?.setData(withStatus()),
  { deep: true },
)

// Centre approximatif d'un pays (milieu de sa plus grande forme), pour y amener le globe.
function centerOf(code: string): [number, number] | null {
  const f = props.shapes.features.find((x) => x.properties.code === code)
  if (!f) return null
  const g = f.geometry
  const rings =
    g.type === 'Polygon' ? [g.coordinates[0]!] : g.type === 'MultiPolygon' ? g.coordinates.map((p) => p[0]!) : []
  const ring = rings.sort((a, b) => b.length - a.length)[0]
  if (!ring) return null
  const lngs = ring.map((c) => c[0]!)
  const lats = ring.map((c) => c[1]!)
  return [(Math.min(...lngs) + Math.max(...lngs)) / 2, (Math.min(...lats) + Math.max(...lats)) / 2]
}

watch(
  () => props.selected,
  (code) => {
    const c = code && centerOf(code)
    if (!map || !c) return
    map.flyTo({ center: c, essential: false, duration: 1600 })
  },
)

onBeforeUnmount(() => map?.remove())
</script>

<template>
  <div ref="el" class="atlas-map" role="application" aria-label="Carte du monde des pays visités" />
</template>

<style scoped>
.atlas-map { position: absolute; inset: 0; }
.atlas-map :deep(.maplibregl-ctrl-group) {
  background: var(--shoal);
  border-radius: 6px;
  box-shadow: none;
}
.atlas-map :deep(.maplibregl-ctrl-group button + button) { border-top-color: var(--ocean); }
.atlas-map :deep(.maplibregl-ctrl-icon) { filter: invert(0.9) sepia(0.3); }
</style>
