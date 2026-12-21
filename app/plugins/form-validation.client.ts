// Remplace la bulle de validation du navigateur (« Veuillez renseigner ce champ ») par un message
// sous le champ, en français. Les formulaires gardent leurs attributs HTML (required, type="email",
// minlength…) : le navigateur bloque l'envoi, on affiche seulement l'erreur à notre façon.
const ERROR_CLASS = 'field-error'

function messageFor(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  const v = el.validity
  if (v.valueMissing) return el instanceof HTMLInputElement && el.type === 'checkbox' ? 'Coche cette case pour continuer.' : 'Ce champ est obligatoire.'
  if (v.typeMismatch && el instanceof HTMLInputElement && el.type === 'email') return 'Saisis une adresse e-mail valide, par exemple nom@exemple.fr.'
  if (v.typeMismatch) return 'Cette valeur n’a pas le bon format.'
  if (v.tooShort && 'minLength' in el) return `Il faut au moins ${el.minLength} caractères.`
  if (v.tooLong && 'maxLength' in el) return `Au plus ${el.maxLength} caractères.`
  if (v.rangeUnderflow) return 'Cette valeur est trop petite.'
  if (v.rangeOverflow) return 'Cette valeur est trop grande.'
  if (v.stepMismatch || v.badInput) return 'Cette valeur n’est pas valide.'
  return 'Ce champ n’est pas valide.'
}

// Le bloc du champ (UFormField) : l'ancêtre qui contient aussi son libellé, sinon le plus haut [data-slot="root"].
function fieldOf(el: Element): HTMLElement | null {
  const id = el.id
  for (let n = el.parentElement; n && n.tagName !== 'FORM'; n = n.parentElement) {
    if (id && n.querySelector(`label[for="${CSS.escape(id)}"]`)) return n
  }
  let top: HTMLElement | null = null
  for (let n = el.parentElement; n && n.tagName !== 'FORM'; n = n.parentElement) {
    if (n.dataset.slot === 'root') top = n
  }
  return top ?? el.parentElement
}

function clearError(el: Element) {
  const holder = fieldOf(el)
  holder?.querySelectorAll(`:scope > .${ERROR_CLASS}`).forEach((n) => n.remove())
  el.removeAttribute('aria-invalid')
  el.removeAttribute('aria-describedby')
}

export default defineNuxtPlugin(() => {
  let focusPending = false
  let nextId = 0

  document.addEventListener(
    'invalid',
    (e) => {
      const el = e.target as HTMLInputElement
      // Empêche la bulle native ; le formulaire reste bloqué.
      e.preventDefault()
      const holder = fieldOf(el)
      if (!holder) return
      clearError(el)
      const p = document.createElement('p')
      p.className = ERROR_CLASS
      p.id = `field-error-${++nextId}`
      p.setAttribute('role', 'alert')
      p.textContent = messageFor(el)
      holder.append(p)
      el.setAttribute('aria-invalid', 'true')
      el.setAttribute('aria-describedby', p.id)
      const revalidate = () => {
        if (el.validity.valid) {
          clearError(el)
          el.removeEventListener('input', revalidate)
          el.removeEventListener('change', revalidate)
        }
      }
      el.addEventListener('input', revalidate)
      el.addEventListener('change', revalidate)
      // Le premier champ invalide (dans l'ordre de la page) reçoit le focus.
      if (!focusPending) {
        focusPending = true
        el.focus({ preventScroll: false })
        el.scrollIntoView({ block: 'center', behavior: 'smooth' })
        setTimeout(() => (focusPending = false))
      }
    },
    true,
  )
})
