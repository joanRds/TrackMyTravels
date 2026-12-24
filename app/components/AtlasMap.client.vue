<script setup lang="ts">
import * as maplibregl from 'maplibre-gl'
// MapLibre charge son worker à côté de son propre fichier : une fois empaqueté par Vite,
// on lui indique explicitement l'URL du worker compilé.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

maplibregl.setWorkerUrl(workerUrl)
import type { CountryCollection, CountriesState } from '~/composables/useCountries'

// Un voyage : ses points [lng, lat, 1 si on y arrive en avion, moyen de transport pour y arriver].
export interface AtlasRoute {
  id: string
  title: string
  status: 'planned' | 'done'
  points: [number, number, number, string?][]
}

const props = defineProps<{
  shapes: CountryCollection
  state: CountriesState
  selected: string | null
  routes?: AtlasRoute[]
  showRoutes?: boolean
  showDetail?: boolean
  // Si renseigné : seuls les trajets des voyages terminés faits avec ce moyen de transport.
  transport?: string | null
}>()
const emit = defineEmits<{ select: [code: string | null] }>()

const el = ref<HTMLDivElement>()
let map: maplibregl.Map | undefined

// Lignes des voyages : les vols sont des arcs, comme sur la carte d'un voyage ; longitudes dépliées
// pour éviter le tour du monde à l'antiméridien.
const kmBetween = (a: readonly (number | string | undefined)[], b: readonly (number | string | undefined)[]) => {
  const rad = Math.PI / 180
  const h = Math.sin((((b[1] as number) - (a[1] as number)) * rad) / 2) ** 2 + Math.cos((a[1] as number) * rad) * Math.cos((b[1] as number) * rad) * Math.sin((((b[0] as number) - (a[0] as number)) * rad) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

// Vue simplifiée : un seul trait de la première étape à la dernière. Pour un aller-retour (départ et retour au
// même endroit), on va jusqu'à l'étape la plus éloignée du départ. Un trait long est tracé en arc.
function simplified(points: [number, number, number, string?][]): [number, number, number, string?][] {
  const first = points[0]!
  let last = points[points.length - 1]!
  if (kmBetween(first, last) < 30) last = points.reduce((far, p) => (kmBetween(first, p) > kmBetween(first, far) ? p : far), first)
  if (last === first) return []
  return [first, [last[0], last[1], kmBetween(first, last) > 600 ? 1 : 0]]
}

function routeFeatures() {
  const features: GeoJSON.Feature<GeoJSON.LineString>[] = []
  for (const r of props.routes ?? []) {
    if (props.transport && r.status !== 'done') continue
    const pts = props.showDetail || props.transport ? r.points : simplified(r.points)
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!
      const b = pts[i]!
      let bx = b[0]
      if (bx - a[0] > 180) bx -= 360
      else if (bx - a[0] < -180) bx += 360
      if (props.transport && b[3] !== props.transport) continue
      const plane = b[2] === 1
      const coords: [number, number][] = [[a[0], a[1]]]
      if (plane) {
        const mx = (a[0] + bx) / 2, my = (a[1] + b[1]) / 2
        const dx = bx - a[0], dy = b[1] - a[1]
        const cx = mx + dy * 0.22, cy = my - dx * 0.22
        for (let t = 1 / 24; t < 1; t += 1 / 24) {
          coords.push([(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * cx + t * t * bx, (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * cy + t * t * b[1]])
        }
      }
      coords.push([bx, b[1]])
      features.push({ type: 'Feature', properties: { tripId: r.id, title: r.title, status: r.status, plane }, geometry: { type: 'LineString', coordinates: coords } })
    }
  }
  return { type: 'FeatureCollection' as const, features }
}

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

// Noms de villes (embarquées, hors ligne) : de plus en plus nombreux en zoomant, les plus peuplées d'abord.
async function addCityLabels() {
  try {
    const rows = (await $fetch('/cities.json')) as [string, number, number, number][]
    if (!map) return
    map.addSource('cities', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: rows.map(([name, lat, lng, pop]) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [lng, lat] },
          properties: { name, pop },
        })),
      },
    })
    const pop: ['get', string] = ['get', 'pop']
    map.addLayer(
      {
        id: 'cities',
        type: 'symbol',
        source: 'cities',
        // Seuils de zoom selon la population : le globe entier reste propre, le détail vient en zoomant.
        filter: [
          'any',
          ['>=', ['zoom'], 6],
          ['all', ['>=', ['zoom'], 5], ['>=', pop, 100000]],
          ['all', ['>=', ['zoom'], 4], ['>=', pop, 300000]],
          ['all', ['>=', ['zoom'], 3.2], ['>=', pop, 1000000]],
        ],
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Atkinson'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 3, 10, 7, 13],
          'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
          'text-radial-offset': 0.4,
          'symbol-sort-key': ['-', 0, pop],
          'text-max-width': 8,
        },
        paint: {
          'text-color': css('--sand'),
          'text-halo-color': css('--abyss'),
          'text-halo-width': 1.4,
          'text-opacity': 0.85,
        },
      },
      'selected-glow',
    )
  } catch {
    // Pas de noms de villes : la carte reste utilisable sans.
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
      glyphs: '/fonts/{fontstack}/{range}.pbf',
      sources: { countries: { type: 'geojson', data: withStatus() }, routes: { type: 'geojson', data: routeFeatures() } },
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
          // Liseré sombre sous les lignes : elles restent lisibles sur les pays en sable.
          id: 'routes-casing',
          type: 'line',
          source: 'routes',
          layout: { visibility: props.showRoutes === false ? 'none' : 'visible', 'line-cap': 'round' },
          paint: { 'line-color': css('--abyss'), 'line-width': 3.4, 'line-opacity': 0.55, 'line-blur': 0.6 },
        },
        {
          id: 'routes-planned',
          type: 'line',
          source: 'routes',
          filter: ['==', ['get', 'status'], 'planned'],
          layout: { visibility: props.showRoutes === false ? 'none' : 'visible', 'line-cap': 'round' },
          paint: { 'line-color': glow, 'line-width': 1.2, 'line-opacity': 0.55, 'line-dasharray': [1.5, 2.5] },
        },
        {
          id: 'routes-done',
          type: 'line',
          source: 'routes',
          filter: ['all', ['==', ['get', 'status'], 'done'], ['==', ['get', 'plane'], false]],
          layout: { visibility: props.showRoutes === false ? 'none' : 'visible', 'line-cap': 'round' },
          paint: {
            'line-color': css('--gold'),
            'line-width': 1.6,
            'line-opacity': 0.9,
            'line-dasharray': [1, 0],
          },
        },
        {
          id: 'routes-planes',
          type: 'line',
          source: 'routes',
          filter: ['all', ['==', ['get', 'status'], 'done'], ['==', ['get', 'plane'], true]],
          layout: { visibility: props.showRoutes === false ? 'none' : 'visible' },
          paint: { 'line-color': css('--gold'), 'line-width': 1.6, 'line-opacity': 0.95, 'line-dasharray': [2, 2] },
        },
        {
          id: 'routes-hover',
          type: 'line',
          source: 'routes',
          filter: ['==', ['get', 'tripId'], ''],
          layout: { visibility: props.showRoutes === false ? 'none' : 'visible', 'line-cap': 'round' },
          paint: { 'line-color': css('--gold'), 'line-width': 3, 'line-opacity': 1 },
        },
        {
          id: 'routes-hit',
          type: 'line',
          source: 'routes',
          layout: { visibility: props.showRoutes === false ? 'none' : 'visible' },
          paint: { 'line-width': 14, 'line-opacity': 0 },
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
    addCityLabels()
  })

  // Survol d'un trajet : il s'épaissit ; clic : nom du voyage et lien.
  let popup: maplibregl.Popup | undefined
  map.on('mousemove', 'routes-hit', (e) => {
    const id = (e.features?.[0]?.properties?.tripId as string) ?? ''
    map!.setFilter('routes-hover', ['==', ['get', 'tripId'], id])
    map!.getCanvas().style.cursor = 'pointer'
  })
  map.on('mouseleave', 'routes-hit', () => {
    map!.setFilter('routes-hover', ['==', ['get', 'tripId'], ''])
    map!.getCanvas().style.cursor = ''
  })
  map.on('click', (e) => {
    if (map!.getLayoutProperty('routes-hit', 'visibility') !== 'none') {
      const hit = map!.queryRenderedFeatures(e.point, { layers: ['routes-hit'] })[0]
      if (hit) {
        popup?.remove()
        const box = document.createElement('div')
        box.className = 'route-pop'
        const title = document.createElement('strong')
        title.textContent = String(hit.properties?.title ?? '')
        const link = document.createElement('a')
        link.href = `/trips/${encodeURIComponent(String(hit.properties?.tripId))}`
        link.textContent = tr('atlas.openTrip')
        link.addEventListener('click', (ev) => {
          ev.preventDefault()
          navigateTo(link.getAttribute('href')!)
        })
        box.append(title, link)
        popup = new maplibregl.Popup({ closeButton: false, offset: 8, className: 'route-popup' }).setLngLat(e.lngLat).setDOMContent(box).addTo(map!)
        return
      }
    }
    popup?.remove()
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
  () => [props.routes, props.showDetail, props.transport],
  () => (map?.getSource('routes') as maplibregl.GeoJSONSource | undefined)?.setData(routeFeatures()),
  { deep: true },
)
watch(
  () => props.showRoutes,
  (on) => {
    for (const id of ['routes-casing', 'routes-planned', 'routes-done', 'routes-planes', 'routes-hover', 'routes-hit']) map?.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none')
  },
)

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
  <div ref="el" class="atlas-map" role="application" :aria-label="tr('atlas.mapLabel')" />
</template>

<style scoped>
.atlas-map { position: absolute; inset: 0; }
.atlas-map :deep(.maplibregl-ctrl-group) {
  background: var(--shoal);
  border-radius: 6px;
  box-shadow: none;
}
.atlas-map :deep(.maplibregl-ctrl-group button + button) { border-top-color: var(--ocean); }
.atlas-map :deep(.route-popup .maplibregl-popup-content) { background: var(--abyss); color: var(--ink); border: 1px solid var(--shoal); border-radius: 8px; padding: 0.55rem 0.8rem; box-shadow: 0 6px 20px rgb(0 0 0 / 0.5); }
.atlas-map :deep(.route-popup .maplibregl-popup-tip) { border-top-color: var(--abyss); border-bottom-color: var(--abyss); }
.atlas-map :deep(.route-pop) { display: flex; flex-direction: column; gap: 0.2rem; }
.atlas-map :deep(.route-pop a) { color: var(--glow); font-size: 0.85rem; }
.atlas-map :deep(.maplibregl-ctrl-icon) { filter: invert(0.9) sepia(0.3); }
</style>
