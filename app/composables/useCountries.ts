import type { FeatureCollection, Geometry } from 'geojson'

export interface CountryFeatureProps {
  code: string
  name: string
  continent: string
}

export type CountryCollection = FeatureCollection<Geometry, CountryFeatureProps>

/** Nom d'un continent (clé Natural Earth) dans la langue courante. */
export const continentName = (c: string) => (c in continentKeys ? tr(`continent.${c}`) : c || tr('continent.other'))
const continentKeys: Record<string, true> = {
  Africa: true, Antarctica: true, Asia: true, Europe: true, 'North America': true, Oceania: true, 'Seven seas (open ocean)': true, 'South America': true,
}

// Contours des pays (Natural Earth 1:50m, domaine public), servis par l'app : pas d'appel externe.
export function useCountryShapes() {
  return useFetch<CountryCollection>('/countries.geojson', { server: false, key: 'country-shapes' })
}

export interface CountriesState {
  manual: string[]
  fromTrips: string[]
  planned: string[]
  wishlist?: string[]
}
