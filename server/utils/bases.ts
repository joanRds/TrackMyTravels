// Une étape est « sur une base » si elle porte le même nom ou se trouve à moins de 5 km.
interface BaseLike { name: string; lat: number | null; lng: number | null }
interface StepLike { name: string; lat: number | null; lng: number | null }

const norm = (s: string) => s.trim().toLocaleLowerCase('fr')

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

export function isBaseStep(step: StepLike, bases: BaseLike[]) {
  return bases.some(
    (b) =>
      norm(b.name) === norm(step.name) ||
      (b.lat != null && b.lng != null && step.lat != null && step.lng != null && km({ lat: b.lat, lng: b.lng }, { lat: step.lat, lng: step.lng }) < 5),
  )
}
