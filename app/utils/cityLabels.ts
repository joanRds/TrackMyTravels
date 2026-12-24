import type { Map as MapLibreMap } from 'maplibre-gl'

/** Source des polices de la carte (embarquées, hors ligne) : à mettre dans `style.glyphs`. */
export const CITY_GLYPHS = '/fonts/{fontstack}/{range}.pbf'

/**
 * Noms de villes (embarquées, hors ligne) : de plus en plus nombreux en zoomant, les plus peuplées d'abord.
 * `before` : calque devant lequel insérer les noms (pour qu'ils restent sous les surbrillances).
 */
export async function addCityLabels(map: MapLibreMap, css: (name: string) => string, before?: string) {
  try {
    const rows = (await $fetch('/cities.json')) as [string, number, number, number][]
    if (!map.getStyle()) return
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
      before,
    )
  } catch {
    // Pas de noms de villes : la carte reste utilisable sans.
  }
}
