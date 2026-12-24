<script setup lang="ts">
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import type { CountryCollection, CountriesState } from '~/composables/useCountries'

maplibregl.setWorkerUrl(workerUrl)

// Globe de l'onglet Explorer : mêmes couleurs que l'atlas, sans trajets, avec un pays mis en avant.
const props = defineProps<{ shapes: CountryCollection; state: CountriesState; selected: string | null }>()
const emit = defineEmits<{ select: [code: string | null] }>()

const el = ref<HTMLDivElement>()
let map: maplibregl.Map | undefined
const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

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
  const wish = new Set(props.state.wishlist ?? [])
  return {
    ...props.shapes,
    features: props.shapes.features.map((f, i) => ({
      ...f,
      id: i,
      properties: {
        ...f.properties,
        status: visited.has(f.properties.code) ? 'visited' : planned.has(f.properties.code) ? 'planned' : wish.has(f.properties.code) ? 'wish' : 'none',
        selected: f.properties.code === props.selected,
      },
    })),
  }
}

// Emprise de la plus grande forme du pays (évite que les îles lointaines, comme celles de la France, dézooment tout).
function boundsOf(code: string): maplibregl.LngLatBounds | null {
  const f = props.shapes.features.find((x) => x.properties.code === code)
  if (!f) return null
  const g = f.geometry
  const rings = g.type === 'Polygon' ? [g.coordinates[0]!] : g.type === 'MultiPolygon' ? g.coordinates.map((p) => p[0]!) : []
  const biggest = [...rings].sort((a, b) => b.length - a.length)[0]
  if (!biggest) return null
  const b = new maplibregl.LngLatBounds()
  for (const c of biggest) b.extend([c[0]!, c[1]!])
  return b
}

function fly(code: string | null) {
  const b = code && boundsOf(code)
  if (!map || !b) return
  const wide = el.value!.clientWidth >= 760
  map.fitBounds(b, {
    padding: wide ? { top: 90, bottom: 60, left: 60, right: 460 } : { top: 130, bottom: 340, left: 30, right: 30 },
    maxZoom: 5.2,
    duration: 1600,
  })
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
      glyphs: CITY_GLYPHS,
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
        { id: 'wish', type: 'fill', source: 'countries', filter: ['==', ['get', 'status'], 'wish'], paint: { 'fill-color': glow, 'fill-opacity': 0.32 } },
        { id: 'wish-line', type: 'line', source: 'countries', filter: ['==', ['get', 'status'], 'wish'], paint: { 'line-color': glow, 'line-width': 1.2, 'line-opacity': 0.9 } },
        { id: 'planned', type: 'fill', source: 'countries', filter: ['==', ['get', 'status'], 'planned'], paint: { 'fill-pattern': 'hatch' } },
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
        { id: 'selected-glow', type: 'line', source: 'countries', filter: ['==', ['get', 'selected'], true], paint: { 'line-color': glow, 'line-width': 6, 'line-blur': 5, 'line-opacity': 0.6 } },
        { id: 'selected', type: 'line', source: 'countries', filter: ['==', ['get', 'selected'], true], paint: { 'line-color': glow, 'line-width': 1.8 } },
      ],
    },
    center: [12, 30],
    zoom: el.value!.clientWidth < 600 ? 0.9 : 1.7,
    minZoom: 0.8,
    maxZoom: 7,
    attributionControl: false,
  })

  map.addImage('hatch', hatchImage(sand, shoal), { pixelRatio: 2 })
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')
  map.on('load', () => {
    map!.setPaintProperty('land', 'fill-opacity', 1)
    addCityLabels(map!, css, 'selected-glow')
    if (props.selected) fly(props.selected)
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

watch(() => [props.state, props.selected], () => (map?.getSource('countries') as maplibregl.GeoJSONSource | undefined)?.setData(withStatus()), { deep: true })
watch(() => props.selected, (code) => fly(code))
onBeforeUnmount(() => map?.remove())
</script>

<template>
  <div ref="el" class="explorer-map" role="application" :aria-label="tr('explorer.globe')" />
</template>

<style scoped>
.explorer-map { position: absolute; inset: 0; }
.explorer-map :deep(.maplibregl-ctrl-group) { background: var(--shoal); border-radius: 6px; box-shadow: none; }
.explorer-map :deep(.maplibregl-ctrl-group button + button) { border-top-color: var(--ocean); }
.explorer-map :deep(.maplibregl-ctrl-icon) { filter: invert(0.9) sepia(0.3); }
</style>
