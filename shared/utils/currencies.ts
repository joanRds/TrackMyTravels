// Monnaies proposées pour les dépenses. `auto` : le taux du jour est proposé automatiquement
// (banque centrale européenne) ; sinon on saisit le taux à la main.
export interface CurrencyInfo {
  code: string
  name: string
  auto: boolean
}

export const currencies: CurrencyInfo[] = [
  { code: 'EUR', name: 'Euro', auto: true },
  { code: 'USD', name: 'Dollar américain', auto: true },
  { code: 'GBP', name: 'Livre sterling', auto: true },
  { code: 'CHF', name: 'Franc suisse', auto: true },
  { code: 'JPY', name: 'Yen japonais', auto: true },
  { code: 'CAD', name: 'Dollar canadien', auto: true },
  { code: 'AUD', name: 'Dollar australien', auto: true },
  { code: 'NZD', name: 'Dollar néo-zélandais', auto: true },
  { code: 'NOK', name: 'Couronne norvégienne', auto: true },
  { code: 'SEK', name: 'Couronne suédoise', auto: true },
  { code: 'DKK', name: 'Couronne danoise', auto: true },
  { code: 'ISK', name: 'Couronne islandaise', auto: true },
  { code: 'CZK', name: 'Couronne tchèque', auto: true },
  { code: 'PLN', name: 'Zloty polonais', auto: true },
  { code: 'HUF', name: 'Forint hongrois', auto: true },
  { code: 'RON', name: 'Leu roumain', auto: true },
  { code: 'BGN', name: 'Lev bulgare', auto: true },
  { code: 'TRY', name: 'Livre turque', auto: true },
  { code: 'ILS', name: 'Shekel israélien', auto: true },
  { code: 'ZAR', name: 'Rand sud-africain', auto: true },
  { code: 'BRL', name: 'Réal brésilien', auto: true },
  { code: 'MXN', name: 'Peso mexicain', auto: true },
  { code: 'CNY', name: 'Yuan chinois', auto: true },
  { code: 'HKD', name: 'Dollar de Hong Kong', auto: true },
  { code: 'SGD', name: 'Dollar de Singapour', auto: true },
  { code: 'THB', name: 'Baht thaïlandais', auto: true },
  { code: 'MYR', name: 'Ringgit malaisien', auto: true },
  { code: 'IDR', name: 'Roupie indonésienne', auto: true },
  { code: 'PHP', name: 'Peso philippin', auto: true },
  { code: 'INR', name: 'Roupie indienne', auto: true },
  { code: 'KRW', name: 'Won sud-coréen', auto: true },
  { code: 'MAD', name: 'Dirham marocain', auto: false },
  { code: 'TND', name: 'Dinar tunisien', auto: false },
  { code: 'EGP', name: 'Livre égyptienne', auto: false },
  { code: 'AED', name: 'Dirham des Émirats', auto: false },
  { code: 'VND', name: 'Dong vietnamien', auto: false },
  { code: 'LKR', name: 'Roupie srilankaise', auto: false },
  { code: 'PEN', name: 'Sol péruvien', auto: false },
  { code: 'COP', name: 'Peso colombien', auto: false },
  { code: 'ARS', name: 'Peso argentin', auto: false },
  { code: 'CLP', name: 'Peso chilien', auto: false },
]

export const expenseCategories = [
  { value: 'lodging', label: 'Hébergement', icon: 'i-lucide-bed-double' },
  { value: 'transport', label: 'Transport', icon: 'i-lucide-ticket' },
  { value: 'food', label: 'Repas', icon: 'i-lucide-utensils' },
  { value: 'activity', label: 'Activités', icon: 'i-lucide-ticket-check' },
  { value: 'shopping', label: 'Courses', icon: 'i-lucide-shopping-basket' },
  { value: 'other', label: 'Autre', icon: 'i-lucide-circle-ellipsis' },
] as const

export type ExpenseCategory = (typeof expenseCategories)[number]['value']
