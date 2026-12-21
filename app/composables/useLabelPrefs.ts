// Numéros d'étape et noms de lieux sur une carte : désactivés par défaut (lisible avec beaucoup d'étapes),
// le choix est gardé dans le navigateur. `key` distingue la carte du voyage et l'image de récapitulatif.
export function useLabelPrefs(key: string) {
  const prefs = reactive({ numbers: false, names: false })
  onMounted(() => {
    try {
      Object.assign(prefs, JSON.parse(localStorage.getItem(`tmt-labels-${key}`) ?? '{}'))
    } catch {
      // Valeur illisible : on garde les défauts.
    }
    watch(prefs, () => localStorage.setItem(`tmt-labels-${key}`, JSON.stringify({ numbers: !!prefs.numbers, names: !!prefs.names })), { deep: true })
  })
  return prefs
}
