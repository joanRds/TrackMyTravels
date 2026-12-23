// Drapeaux ronds simplifiés (circle-flags, MIT), embarqués : aucune dépendance externe à l'exécution.
const flagUrls = import.meta.glob('../../node_modules/circle-flags/flags/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

export const flagUrl = (code: string): string | undefined => flagUrls[`../../node_modules/circle-flags/flags/${code.toLowerCase()}.svg`]
