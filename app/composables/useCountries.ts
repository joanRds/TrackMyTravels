import type { FeatureCollection, Geometry } from 'geojson'

export interface CountryFeatureProps {
  code: string
  name: string
  continent: string
}

export type CountryCollection = FeatureCollection<Geometry, CountryFeatureProps>

export const continentsFr: Record<string, string> = {
  Africa: 'Afrique',
  Antarctica: 'Antarctique',
  Asia: 'Asie',
  Europe: 'Europe',
  'North America': 'Amérique du Nord',
  Oceania: 'Océanie',
  'Seven seas (open ocean)': 'Océans',
  'South America': 'Amérique du Sud',
}

// Contours des pays (Natural Earth 1:50m, domaine public), servis par l'app : pas d'appel externe.
export function useCountryShapes() {
  return useFetch<CountryCollection>('/countries.geojson', { server: false, key: 'country-shapes' })
}

export interface CountriesState {
  manual: string[]
  fromTrips: string[]
  planned: string[]
}
