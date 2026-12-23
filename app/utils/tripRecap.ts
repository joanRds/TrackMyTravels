// Récapitulatif de voyage en image verticale 1080x1920 (format story), dessinée dans un canvas
// côté navigateur : aucune dépendance serveur, ça marche tel quel sur le Raspberry Pi.
import type { Geometry } from 'geojson'
import type { CountryCollection } from '~/composables/useCountries'
import { photoUrl, transports, type Photo, type Transport, type TripDetail } from '~/composables/useTravel'
import { transportSvgBodies } from '~/utils/transportIcons'

export const W = 1080
export const H = 1920
export const C = {
  abyss: '#071c23',
  ocean: '#0a2731',
  shoal: '#1f4c56',
  sand: '#e8d2a2',
  glow: '#7fe6d3',
  gold: '#ffd166',
  ink: '#f1e9d8',
  mist: '#9db7b4',
}

import { flagUrl } from '~/utils/flagUrl'

/** Drapeau rond « pastille verre » : anneau sable, reflet en haut à gauche, ombre douce en bas. */
export function drawFlagPastille(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, d: number) {
  const r = d / 2
  const cx = x + r
  const cy = y + r
  ctx.save()
  ctx.shadowColor = 'rgb(0 0 0 / 0.45)'
  ctx.shadowBlur = d * 0.14
  ctx.shadowOffsetY = d * 0.06
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = '#071c23'
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  ctx.drawImage(img, x, y, d, d)
  const hl = ctx.createRadialGradient(x + d * 0.3, y + d * 0.22, 0, x + d * 0.3, y + d * 0.22, d * 0.55)
  hl.addColorStop(0, 'rgb(255 255 255 / 0.45)')
  hl.addColorStop(1, 'rgb(255 255 255 / 0)')
  ctx.fillStyle = hl
  ctx.fillRect(x, y, d, d)
  const sh = ctx.createLinearGradient(0, y + d * 0.55, 0, y + d)
  sh.addColorStop(0, 'rgb(0 0 0 / 0)')
  sh.addColorStop(1, 'rgb(0 0 0 / 0.32)')
  ctx.fillStyle = sh
  ctx.fillRect(x, y, d, d)
  ctx.restore()
  ctx.beginPath()
  ctx.arc(cx, cy, r - d * 0.02, 0, Math.PI * 2)
  ctx.lineWidth = Math.max(2, d * 0.04)
  ctx.strokeStyle = 'rgb(232 210 162 / 0.45)'
  ctx.stroke()
}

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

// Fond optionnel : une photo de couverture très floue (réduite puis agrandie, ce qui marche aussi sur Safari
// où `ctx.filter` n'existe pas), sous un voile « Carnet de nuit » plus dense quand la photo est claire.
export const recapPhotoUrl = (file: string) => `/photos/${file}.webp`

export function paintBackground(ctx: CanvasRenderingContext2D, img: HTMLImageElement) {
  const shrink = (src: CanvasImageSource, sw: number, sh: number, w: number, h: number, cover: boolean) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const k = cover ? Math.max(w / sw, h / sh) : Math.min(w / sw, h / sh)
    const x = c.getContext('2d')!
    x.imageSmoothingQuality = 'high'
    x.drawImage(src, (w - sw * k) / 2, (h - sh * k) / 2, sw * k, sh * k)
    return c
  }
  const step1 = shrink(img, img.width, img.height, 240, 427, true)
  const tiny = shrink(step1, 240, 427, 36, 64, false)
  // Luminosité moyenne (0 à 1) pour adapter le voile.
  const data = tiny.getContext('2d')!.getImageData(0, 0, tiny.width, tiny.height).data
  let lum = 0
  for (let i = 0; i < data.length; i += 4) lum += (0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!) / 255
  lum /= data.length / 4
  const mid = shrink(tiny, 36, 64, 270, 480, false)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(mid, 0, 0, W, H)
  const alpha = Math.min(0.9, 0.62 + 0.3 * lum)
  const veil = ctx.createLinearGradient(0, 0, 0, H)
  veil.addColorStop(0, `rgb(12 47 58 / ${alpha - 0.08})`)
  veil.addColorStop(0.5, `rgb(7 28 35 / ${alpha})`)
  veil.addColorStop(1, `rgb(5 20 26 / ${Math.min(0.95, alpha + 0.05)})`)
  ctx.fillStyle = veil
  ctx.fillRect(0, 0, W, H)
}

export async function loadBackground(file?: string | null) {
  return file ? loadImage(recapPhotoUrl(file)) : null
}

const rad = (d: number) => (d * Math.PI) / 180
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

export const mercY = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + rad(Math.max(-82, Math.min(82, lat))) / 2)) * 180) / Math.PI

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

// Texte qui passe à la ligne ; réduit la police jusqu'à tenir en `maxLines` lignes.
export function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number, start: number, min: number, weight = 800) {
  for (let size = start; size >= min; size -= 4) {
    ctx.font = `${weight} ${size}px "Bricolage Grotesque Variable", "Bricolage Grotesque", system-ui, sans-serif`
    const lines: string[] = []
    let line = ''
    for (const word of text.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > maxW) {
        lines.push(line)
        line = word
      } else line = next
    }
    if (line) lines.push(line)
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxW)) return { lines, size }
  }
  ctx.font = `${weight} ${min}px "Bricolage Grotesque Variable", system-ui, sans-serif`
  return { lines: [text.length > 40 ? `${text.slice(0, 38)}…` : text], size: min }
}

const dayFmt = () => dateFmt({ day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayMonthFmt = () => dateFmt({ day: 'numeric', month: 'long', timeZone: 'UTC' })

function rangeLabel(start: string | null, end: string | null) {
  if (!start || !end) return start ? tr('recap.since', { date: dayFmt().format(new Date(`${start}T00:00:00Z`)) }) : ''
  const s = new Date(`${start}T00:00:00Z`)
  const e = new Date(`${end}T00:00:00Z`)
  if (start === end) return dayFmt().format(s)
  return s.getUTCFullYear() === e.getUTCFullYear() ? `${dayMonthFmt().format(s)} – ${dayFmt().format(e)}` : `${dayFmt().format(s)} – ${dayFmt().format(e)}`
}

export interface RecapStats {
  km: number
  days: number | null
  countries: string[]
  steps: number
  photos: number
  transports: Transport[]
}

export function recapStats(trip: TripDetail): RecapStats {
  const located = trip.steps.filter((s) => s.lat != null && s.lng != null)
  let km = 0
  const used = new Map<Transport, number>()
  for (let i = 1; i < located.length; i++) {
    const d = distanceKm({ lat: located[i - 1]!.lat!, lng: located[i - 1]!.lng! }, { lat: located[i]!.lat!, lng: located[i]!.lng! })
    km += d
    if (located[i]!.transport) used.set(located[i]!.transport!, (used.get(located[i]!.transport!) ?? 0) + d)
  }
  const dates = [trip.startDate, trip.endDate, ...trip.steps.flatMap((s) => [s.arrivalDate, s.departureDate])].filter(Boolean).sort() as string[]
  const first = trip.startDate ?? dates[0]
  const last = trip.endDate ?? dates[dates.length - 1]
  const days = first && last ? Math.round((Date.parse(`${last}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / 86_400_000) + 1 : null
  return {
    km: Math.round(km),
    days: days && days > 0 ? days : null,
    countries: [...new Set(trip.steps.map((s) => s.countryCode).filter(Boolean) as string[])],
    steps: trip.steps.length,
    photos: trip.photos.length,
    transports: [...used.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t),
  }
}

// `norm` ramène la première longitude de chaque contour près du centre de la carte ; les suivantes sont
// dépliées pour rester continues, sinon un contour qui franchit l'antiméridien (Russie, Fidji…) trace une ligne droite en travers.
export function pathGeometry(ctx: CanvasRenderingContext2D, g: Geometry, project: (lng: number, lat: number) => [number, number], norm?: (lng: number) => number) {
  const rings: number[][][] = []
  if (g.type === 'Polygon') rings.push(...g.coordinates)
  else if (g.type === 'MultiPolygon') for (const p of g.coordinates) rings.push(...p)
  for (const ring of rings) {
    let prev: number | null = null
    ring.forEach(([lng, lat], i) => {
      const l: number = prev == null ? (norm ? norm(lng!) : lng!) : lng! + 360 * Math.round((prev - lng!) / 360)
      prev = l
      const [x, y] = project(l, lat!)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.closePath()
  }
}

export function drawStars(ctx: CanvasRenderingContext2D, h: number) {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  ctx.fillStyle = C.ink
  for (let i = 0; i < 90; i++) {
    ctx.globalAlpha = 0.12 + rnd() * 0.4
    ctx.beginPath()
    ctx.arc(rnd() * W, rnd() * h, 0.8 + rnd() * 1.6, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function drawMap(ctx: CanvasRenderingContext2D, trip: TripDetail, shapes: CountryCollection, stats: RecapStats, box: { x: number; y: number; w: number; h: number }, options: RecapOptions) {
  const pts = trip.steps.filter((s) => s.lat != null && s.lng != null)
  roundRect(ctx, box.x, box.y, box.w, box.h, 36)
  ctx.save()
  ctx.clip()
  ctx.fillStyle = C.ocean
  ctx.fillRect(box.x, box.y, box.w, box.h)
  if (!pts.length) {
    ctx.restore()
    return
  }
  // Longitudes dépliées par rapport au premier point (évite le saut de l'antiméridien).
  const base = pts[0]!.lng!
  const unwrap = (lng: number) => ((((lng - base + 180) % 360) + 360) % 360) - 180 + base
  const xs = pts.map((s) => unwrap(s.lng!))
  const ys = pts.map((s) => mercY(s.lat!))
  let minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  // Un voyage d'une seule ville ne doit pas zoomer à l'extrême.
  const minSpan = 7
  if (maxX - minX < minSpan) { const m = (minX + maxX) / 2; minX = m - minSpan / 2; maxX = m + minSpan / 2 }
  if (maxY - minY < minSpan * 0.7) { const m = (minY + maxY) / 2; minY = m - minSpan * 0.35; maxY = m + minSpan * 0.35 }
  const pad = 110
  const scale = Math.min((box.w - pad * 2) / (maxX - minX), (box.h - pad * 2) / (maxY - minY))
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2
  const project = (lng: number, lat: number): [number, number] => [box.x + box.w / 2 + (unwrap(lng) - cx) * scale, box.y + box.h / 2 - (mercY(lat) - cy) * scale]

  // Quadrillage discret
  ctx.strokeStyle = 'rgb(127 230 211 / 0.07)'
  ctx.lineWidth = 2
  const step = scale > 40 ? 2 : scale > 12 ? 5 : scale > 5 ? 10 : 20
  for (let lng = Math.floor((cx - box.w / scale) / step) * step; lng < cx + box.w / scale; lng += step) {
    const [x] = project(lng, 0)
    ctx.beginPath(); ctx.moveTo(x, box.y); ctx.lineTo(x, box.y + box.h); ctx.stroke()
  }
  for (let lat = -80; lat <= 80; lat += step) {
    const [, y] = project(0, lat)
    if (y < box.y || y > box.y + box.h) continue
    ctx.beginPath(); ctx.moveTo(box.x, y); ctx.lineTo(box.x + box.w, y); ctx.stroke()
  }

  // Pays : ceux du voyage en sable, les autres en bleu discret (dessinés aussi décalés de ±360° pour les voyages à cheval sur l'antiméridien).
  const visited = new Set(stats.countries)
  for (const shift of [-360, 0, 360]) {
    const proj = (lng: number, lat: number): [number, number] => [box.x + box.w / 2 + (lng + shift - cx) * scale, box.y + box.h / 2 - (mercY(lat) - cy) * scale]
    for (const pass of [false, true]) {
      ctx.beginPath()
      for (const f of shapes.features) {
        if (visited.has(f.properties.code) === pass) pathGeometry(ctx, f.geometry, proj, unwrap)
      }
      ctx.fillStyle = pass ? 'rgb(232 210 162 / 0.92)' : C.shoal
      ctx.fill('evenodd')
      ctx.strokeStyle = pass ? 'rgb(7 28 35 / 0.55)' : 'rgb(7 28 35 / 0.7)'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
  }

  // Trajets : un trait doré lumineux, les vols en arc pointillé.
  const xy = pts.map((s) => project(s.lng!, s.lat!))
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const glowPass of [true, false]) {
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = xy[i - 1]!, [bx, by] = xy[i]!
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      if (pts[i]!.transport === 'plane') {
        const mx = (ax + bx) / 2, my = (ay + by) / 2
        const dx = bx - ax, dy = by - ay
        ctx.quadraticCurveTo(mx + dy * 0.22, my - dx * 0.22, bx, by)
        ctx.setLineDash([22, 18])
      } else {
        ctx.lineTo(bx, by)
        ctx.setLineDash([])
      }
      ctx.strokeStyle = glowPass ? 'rgb(255 209 102 / 0.28)' : C.gold
      ctx.lineWidth = glowPass ? 16 : 6
      ctx.stroke()
    }
  }
  ctx.setLineDash([])

  // Points numérotés et noms (sans chevauchement)
  const taken: { x: number; y: number; w: number; h: number }[] = []
  const r = options.numbers ? (pts.length > 14 ? 17 : 22) : 11
  pts.forEach((s, i) => {
    const [x, y] = xy[i]!
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = C.abyss
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = C.glow
    ctx.stroke()
    if (options.numbers) {
      ctx.fillStyle = C.ink
      ctx.font = `700 ${r + 2}px "Atkinson Hyperlegible", system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(trip.steps.indexOf(s) + 1), x, y + 1)
    } else {
      ctx.fillStyle = C.glow
      ctx.beginPath()
      ctx.arc(x, y, r - 5, 0, Math.PI * 2)
      ctx.fill()
    }
    taken.push({ x: x - r, y: y - r, w: r * 2, h: r * 2 })
  })
  ctx.font = `700 30px "Atkinson Hyperlegible", system-ui, sans-serif`
  ctx.textAlign = 'left'
  if (options.names) pts.forEach((s, i) => {
    const [x, y] = xy[i]!
    const w = ctx.measureText(s.name).width
    for (const [dx, dy, align] of [[r + 10, 0, 'left'], [-(r + 10), 0, 'right'], [0, -(r + 24), 'center'], [0, r + 24, 'center']] as const) {
      const lx = align === 'left' ? x + dx : align === 'right' ? x + dx - w : x - w / 2
      const rect = { x: lx - 4, y: y + dy - 18, w: w + 8, h: 36 }
      const inside = rect.x > box.x + 12 && rect.x + rect.w < box.x + box.w - 12 && rect.y > box.y + 12 && rect.y + rect.h < box.y + box.h - 12
      const clash = taken.some((t) => rect.x < t.x + t.w && rect.x + rect.w > t.x && rect.y < t.y + t.h && rect.y + rect.h > t.y)
      if (!inside || clash) continue
      taken.push(rect)
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 7
      ctx.strokeStyle = C.abyss
      ctx.strokeText(s.name, lx, y + dy)
      ctx.fillStyle = C.ink
      ctx.fillText(s.name, lx, y + dy)
      break
    }
  })
  ctx.restore()
  roundRect(ctx, box.x, box.y, box.w, box.h, 36)
  ctx.lineWidth = 3
  ctx.strokeStyle = C.shoal
  ctx.stroke()
}

export interface RecapOptions {
  numbers: boolean
  names: boolean
  background?: string | null
}

export async function renderTripRecap(trip: TripDetail, shapes: CountryCollection, options: RecapOptions = { numbers: false, names: false }): Promise<Blob> {
  // Les polices doivent être chargées avant de dessiner dans le canvas.
  await Promise.all([
    document.fonts.load('800 80px "Bricolage Grotesque Variable"'),
    document.fonts.load('700 30px "Atkinson Hyperlegible"'),
    document.fonts.load('400 30px "Atkinson Hyperlegible"'),
  ]).catch(() => {})

  const stats = recapStats(trip)
  const cover: Photo | undefined = trip.photos.find((p) => p.id === trip.coverPhotoId) ?? trip.photos[0]
  const [logo, bgImg, coverImg, ...flags] = await Promise.all([
    loadImage('/favicon.svg'),
    loadBackground(options.background),
    cover ? loadImage(photoUrl(cover, 'large')) : Promise.resolve(null),
    ...stats.countries.slice(0, 8).map((c) => (flagUrl(c) ? loadImage(flagUrl(c)!) : Promise.resolve(null))),
  ])
  const icons = new Map<Transport, HTMLImageElement | null>()
  await Promise.all(
    stats.transports.slice(0, 5).map(async (t) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" style="color:${C.gold}">${transportSvgBodies[t]}</svg>`
      icons.set(t, await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`))
    }),
  )

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  // Fond
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#0c2f3a')
  bg.addColorStop(0.5, C.abyss)
  bg.addColorStop(1, '#05141a')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  if (bgImg) paintBackground(ctx, bgImg)

  const HERO = 700
  if (coverImg && bgImg) {
    // Sur un fond photo, la couverture se fond en transparence vers le bas.
    const off = document.createElement('canvas')
    off.width = W
    off.height = HERO
    const o = off.getContext('2d')!
    const k = Math.max(W / coverImg.width, HERO / coverImg.height)
    o.drawImage(coverImg, (W - coverImg.width * k) / 2, (HERO - coverImg.height * k) / 2, coverImg.width * k, coverImg.height * k)
    const dim = o.createLinearGradient(0, 0, 0, HERO)
    dim.addColorStop(0, 'rgb(7 28 35 / 0.55)')
    dim.addColorStop(1, 'rgb(7 28 35 / 0.35)')
    o.fillStyle = dim
    o.fillRect(0, 0, W, HERO)
    o.globalCompositeOperation = 'destination-in'
    const mask = o.createLinearGradient(0, 0, 0, HERO)
    mask.addColorStop(0, 'rgb(0 0 0 / 1)')
    mask.addColorStop(0.5, 'rgb(0 0 0 / 1)')
    mask.addColorStop(1, 'rgb(0 0 0 / 0)')
    o.fillStyle = mask
    o.fillRect(0, 0, W, HERO)
    ctx.drawImage(off, 0, 0)
  } else if (coverImg) {
    const k = Math.max(W / coverImg.width, HERO / coverImg.height)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, W, HERO)
    ctx.clip()
    ctx.drawImage(coverImg, (W - coverImg.width * k) / 2, (HERO - coverImg.height * k) / 2, coverImg.width * k, coverImg.height * k)
    const fade = ctx.createLinearGradient(0, 0, 0, HERO)
    fade.addColorStop(0, 'rgb(7 28 35 / 0.55)')
    fade.addColorStop(0.45, 'rgb(7 28 35 / 0.35)')
    // Couleur exacte du fond à cette hauteur, pour qu'aucune ligne ne se voie.
    fade.addColorStop(1, 'rgb(8 33 41)')
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, W, HERO)
    ctx.restore()
  } else if (!bgImg) {
    drawStars(ctx, HERO + 200)
    const halo = ctx.createRadialGradient(W * 0.8, 120, 0, W * 0.8, 120, 700)
    halo.addColorStop(0, 'rgb(127 230 211 / 0.18)')
    halo.addColorStop(1, 'rgb(127 230 211 / 0)')
    ctx.fillStyle = halo
    ctx.fillRect(0, 0, W, HERO + 200)
  }

  // Logo et nom de l'app (sous la zone masquée par l'interface des stories)
  if (logo) ctx.drawImage(logo, 60, 270, 76, 76)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.font = '700 50px "Bricolage Grotesque Variable", "Bricolage Grotesque", system-ui, sans-serif'
  ctx.letterSpacing = '-1.75px'
  ctx.fillStyle = C.sand
  ctx.fillText('TrackMy', 154, 310)
  const w1 = ctx.measureText('TrackMy').width
  ctx.fillStyle = C.gold
  ctx.fillText('Travels', 154 + w1, 310)
  ctx.letterSpacing = '0px'

  // Titre et dates
  const title = fitText(ctx, trip.title, W - 120, 3, 104, 56)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = C.ink
  ctx.textAlign = 'left'
  ctx.shadowColor = 'rgb(7 28 35 / 0.8)'
  ctx.shadowBlur = 24
  const lh = title.size * 1.05
  const titleTop = 420
  title.lines.forEach((l, i) => ctx.fillText(l, 60, titleTop + title.size + i * lh))
  ctx.shadowBlur = 0
  const dateY = titleTop + title.size + (title.lines.length - 1) * lh + 56
  ctx.font = '400 38px "Atkinson Hyperlegible", system-ui, sans-serif'
  ctx.fillStyle = C.sand
  ctx.fillText(rangeLabel(trip.startDate, trip.endDate), 60, dateY)

  // Carte
  const mapBox = { x: 40, y: Math.max(dateY + 40, 700), w: W - 80, h: 400 }
  drawMap(ctx, trip, shapes, stats, mapBox, options)

  // Transports utilisés, en pastille sur la carte
  const shown = stats.transports.slice(0, 5).filter((t) => icons.get(t))
  if (shown.length) {
    const pw = shown.length * 62 + 22
    ctx.fillStyle = 'rgb(7 28 35 / 0.82)'
    roundRect(ctx, mapBox.x + 24, mapBox.y + 24, pw, 76, 38)
    ctx.fill()
    shown.forEach((t, i) => ctx.drawImage(icons.get(t)!, mapBox.x + 24 + 16 + i * 62, mapBox.y + 24 + 10, 56, 56))
  }

  // Chiffre principal
  const kmY = mapBox.y + mapBox.h + 190
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  if (stats.km > 0) {
    ctx.font = '800 176px "Bricolage Grotesque Variable", system-ui, sans-serif'
    ctx.fillStyle = C.sand
    ctx.fillText(numFmt().format(stats.km).replace(/[\u202f\u00a0]/g, ' '), 56, kmY)
    const kw = ctx.measureText(numFmt().format(stats.km).replace(/[\u202f\u00a0]/g, ' ')).width
    ctx.font = '700 52px "Atkinson Hyperlegible", system-ui, sans-serif'
    ctx.fillStyle = C.glow
    ctx.fillText('km', 56 + kw + 22, kmY)
    ctx.font = '400 32px "Atkinson Hyperlegible", system-ui, sans-serif'
    ctx.fillStyle = C.mist
    const laps = stats.km / 40075
    ctx.fillText(laps >= 0.1 ? tr('recap.lapsLine', { n: numFmt({ maximumFractionDigits: laps >= 1 ? 1 : 2 }).format(laps) }) : tr('recap.kmLine'), 56, kmY + 52)
  }

  // Trois ou quatre chiffres
  const cells: { value: string; label: string }[] = []
  if (stats.days) cells.push({ value: String(stats.days), label: tr('recap.days', undefined, stats.days) })
  cells.push({ value: String(stats.countries.length), label: tr('recap.countries', undefined, stats.countries.length) })
  cells.push({ value: String(stats.steps), label: tr('recap.steps', undefined, stats.steps) })
  const cw = (W - 120) / cells.length
  const rowY = kmY + 190
  cells.forEach((c, i) => {
    const x = 60 + i * cw
    if (i > 0) {
      ctx.fillStyle = C.shoal
      ctx.fillRect(x - 18, rowY - 70, 3, 110)
    }
    ctx.font = '800 84px "Bricolage Grotesque Variable", system-ui, sans-serif'
    ctx.fillStyle = C.ink
    ctx.fillText(c.value, x, rowY)
    ctx.font = '400 32px "Atkinson Hyperlegible", system-ui, sans-serif'
    ctx.fillStyle = C.mist
    ctx.fillText(c.label, x, rowY + 42)
  })

  // Drapeaux
  const fy = rowY + 100
  const fw = 72, fh = 72, gap = 22
  const drawn = flags.filter(Boolean) as HTMLImageElement[]
  drawn.forEach((img, i) => drawFlagPastille(ctx, img, 60 + i * (fw + gap), fy, fw))
  if (stats.countries.length > drawn.length) {
    ctx.font = '700 36px "Atkinson Hyperlegible", system-ui, sans-serif'
    ctx.fillStyle = C.mist
    ctx.textBaseline = 'middle'
    ctx.fillText(`+${stats.countries.length - drawn.length}`, 60 + drawn.length * (fw + gap), fy + fh / 2)
  }

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image vide'))), 'image/png'))
}

export const recapFileName = (title: string) =>
  `${title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || tr('trip.defaultTitle').toLowerCase()}-recap.png`
