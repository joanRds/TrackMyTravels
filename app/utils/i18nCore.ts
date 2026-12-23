// Langue courante, utilisable hors des composants (formateurs, libellés).
// Appelé pendant le rendu ou dans un gestionnaire : lit la langue réactive de vue-i18n.
export type Lang = 'fr' | 'en'

export function curLocale(): Lang {
  return useNuxtApp().$i18n.locale.value === 'en' ? 'en' : 'fr'
}
export const intlTag = () => (curLocale() === 'en' ? 'en-GB' : 'fr-FR')

export function tr(key: string, params?: Record<string, unknown>, plural?: number): string {
  const { t } = useNuxtApp().$i18n as unknown as { t: (k: string, p?: unknown, n?: number) => string }
  return plural === undefined ? t(key, params ?? {}) : t(key, params ?? {}, plural)
}

const dateCache = new Map<string, Intl.DateTimeFormat>()
export function dateFmt(opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const tag = intlTag()
  const key = tag + JSON.stringify(opts)
  let f = dateCache.get(key)
  if (!f) dateCache.set(key, (f = new Intl.DateTimeFormat(tag, opts)))
  return f
}

const numCache = new Map<string, Intl.NumberFormat>()
export function numFmt(opts: Intl.NumberFormatOptions = {}): Intl.NumberFormat {
  const tag = intlTag()
  const key = tag + JSON.stringify(opts)
  let f = numCache.get(key)
  if (!f) numCache.set(key, (f = new Intl.NumberFormat(tag, opts)))
  return f
}

export const localeSort = (a: string, b: string) => a.localeCompare(b, intlTag())

const namesCache = new Map<string, Intl.DisplayNames>()
function displayNames(type: 'region' | 'currency' | 'language'): Intl.DisplayNames {
  const key = `${intlTag()}|${type}`
  let d = namesCache.get(key)
  if (!d) namesCache.set(key, (d = new Intl.DisplayNames(intlTag(), { type })))
  return d
}
/** Nom d'un pays dans la langue courante, d'après son code ISO ; `fallback` si le code est inconnu. */
export function countryName(code: string, fallback?: string): string {
  try {
    return displayNames('region').of(code.toUpperCase()) ?? fallback ?? code
  } catch {
    return fallback ?? code
  }
}
export function currencyName(code: string, fallback?: string): string {
  try {
    return displayNames('currency').of(code) ?? fallback ?? code
  } catch {
    return fallback ?? code
  }
}
