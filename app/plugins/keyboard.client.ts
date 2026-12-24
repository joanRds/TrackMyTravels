// Clavier virtuel (iPhone/Android) : détecte son ouverture avec visualViewport et pose
//  - la classe `kb-open` sur <html> (la carte collée du voyage se replie pour laisser la place au formulaire) ;
//  - la variable CSS `--kb-h` (hauteur masquée par le clavier).
// Met aussi la touche « OK / Terminé » sur les champs d'une ligne, pour pouvoir valider depuis le clavier.
export default defineNuxtPlugin(() => {
  const root = document.documentElement
  const vv = window.visualViewport

  function update() {
    if (!vv) return
    const hidden = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
    const open = hidden > 120
    root.classList.toggle('kb-open', open)
    root.style.setProperty('--kb-h', `${open ? hidden : 0}px`)
  }
  vv?.addEventListener('resize', update)
  vv?.addEventListener('scroll', update)

  document.addEventListener('focusin', (e) => {
    const el = e.target
    if (el instanceof HTMLInputElement && el.form && !el.enterKeyHint && !['checkbox', 'radio', 'file', 'range', 'hidden'].includes(el.type)) {
      el.enterKeyHint = 'done'
    }
  })
})
