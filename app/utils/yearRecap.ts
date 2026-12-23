// Bilan annuel (« Wrapped ») en image verticale 1080x1920 (format story), dessinée dans un canvas
// côté navigateur, comme le récapitulatif de voyage dont elle reprend les briques.
import type { CountryCollection } from '~/composables/useCountries'
import { transports, type Transport } from '~/composables/useTravel'
import { transportSvgBodies } from '~/utils/transportIcons'
import { C, H, W, drawStars, flagUrl, fitText, loadImage, mercY, pathGeometry, roundRect } from '~/utils/tripRecap'

export interface YearRecapData {
  year: number
  trips: number
  km: number
  nights: number
  countries: string[]
  topTransport: { mode: string; km: number } | null
  mostVisitedCountry: string | null
  routes: { lat: number; lng: number; transport: string | null }[][]
}

const DISPLAY = '"Bricolage Grotesque Variable", "Bricolage Grotesque", system-ui, sans-serif'
const TEXT = '"Atkinson Hyperlegible", system-ui, sans-serif'
const spaced = (n: number) => numFmt().format(n).replace(/[\u202f\u00a0]/g, ' ')

function drawYearMap(ctx: CanvasRenderingContext2D, data: YearRecapData, shapes: CountryCollection, box: { x: number; y: number; w: number; h: number }) {
  roundRect(ctx, box.x, box.y, box.w, box.h, 36)
  ctx.save()
  ctx.clip()
  ctx.fillStyle = C.ocean
  ctx.fillRect(box.x, box.y, box.w, box.h)
  const pts = data.routes.flat()
  if (!pts.length) {
    ctx.restore()
    return
  }
  const base = pts[0]!.lng
  const unwrap = (lng: number) => ((((lng - base + 180) % 360) + 360) % 360) - 180 + base
  const xs = pts.map((p) => unwrap(p.lng))
  const ys = pts.map((p) => mercY(p.lat))
  let minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  const minSpan = 7
  if (maxX - minX < minSpan) { const m = (minX + maxX) / 2; minX = m - minSpan / 2; maxX = m + minSpan / 2 }
  if (maxY - minY < minSpan * 0.7) { const m = (minY + maxY) / 2; minY = m - minSpan * 0.35; maxY = m + minSpan * 0.35 }
  const pad = 90
  const scale = Math.min((box.w - pad * 2) / (maxX - minX), (box.h - pad * 2) / (maxY - minY))
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2
  const project = (lng: number, lat: number): [number, number] => [box.x + box.w / 2 + (unwrap(lng) - cx) * scale, box.y + box.h / 2 - (mercY(lat) - cy) * scale]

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

  const visited = new Set(data.countries)
  for (const shift of [-360, 0, 360]) {
    const proj = (lng: number, lat: number): [number, number] => project(lng + shift, lat)
    for (const pass of [false, true]) {
      ctx.beginPath()
      for (const f of shapes.features) if (visited.has(f.properties.code) === pass) pathGeometry(ctx, f.geometry, proj)
      ctx.fillStyle = pass ? 'rgb(232 210 162 / 0.92)' : C.shoal
      ctx.fill('evenodd')
      ctx.strokeStyle = pass ? 'rgb(7 28 35 / 0.55)' : 'rgb(7 28 35 / 0.7)'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
  }

  // Un trajet par voyage : on ne relie jamais deux voyages entre eux.
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const glowPass of [true, false]) {
    for (const route of data.routes) {
      const xy = route.map((p) => project(p.lng, p.lat))
      for (let i = 1; i < route.length; i++) {
        const [ax, ay] = xy[i - 1]!, [bx, by] = xy[i]!
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        if (route[i]!.transport === 'plane') {
          const mx = (ax + bx) / 2, my = (ay + by) / 2
          ctx.quadraticCurveTo(mx + (by - ay) * 0.22, my - (bx - ax) * 0.22, bx, by)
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
  }
  ctx.setLineDash([])
  for (const route of data.routes) {
    for (const p of route) {
      const [x, y] = project(p.lng, p.lat)
      ctx.beginPath()
      ctx.arc(x, y, 11, 0, Math.PI * 2)
      ctx.fillStyle = C.abyss
      ctx.fill()
      ctx.lineWidth = 4
      ctx.strokeStyle = C.glow
      ctx.stroke()
      ctx.fillStyle = C.glow
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
  roundRect(ctx, box.x, box.y, box.w, box.h, 36)
  ctx.lineWidth = 3
  ctx.strokeStyle = C.shoal
  ctx.stroke()
}

export async function renderYearRecap(data: YearRecapData, shapes: CountryCollection): Promise<Blob> {
  await Promise.all([
    document.fonts.load(`800 80px ${DISPLAY}`),
    document.fonts.load(`700 30px ${TEXT}`),
    document.fonts.load(`400 30px ${TEXT}`),
  ]).catch(() => {})

  const mode = data.topTransport?.mode
  const known = mode && mode in transports ? (mode as Transport) : null
  const flagCodes = data.countries.slice(0, 8)
  const [logo, icon, topFlag, ...flags] = await Promise.all([
    loadImage('/logo.svg'),
    known
      ? loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" style="color:${C.gold}">${transportSvgBodies[known]}</svg>`)}`)
      : Promise.resolve(null),
    data.mostVisitedCountry && flagUrl(data.mostVisitedCountry) ? loadImage(flagUrl(data.mostVisitedCountry)!) : Promise.resolve(null),
    ...flagCodes.map((c) => (flagUrl(c) ? loadImage(flagUrl(c)!) : Promise.resolve(null))),
  ])

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#0c2f3a')
  bg.addColorStop(0.5, C.abyss)
  bg.addColorStop(1, '#05141a')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  drawStars(ctx, 700)
  const halo = ctx.createRadialGradient(W * 0.8, 120, 0, W * 0.8, 120, 700)
  halo.addColorStop(0, 'rgb(127 230 211 / 0.18)')
  halo.addColorStop(1, 'rgb(127 230 211 / 0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, W, 900)

  // Logo et nom (sous la zone masquée par l'interface des stories)
  if (logo) ctx.drawImage(logo, 60, 270, 76, 76)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.font = `700 50px ${DISPLAY}`
  ctx.letterSpacing = '-1.75px'
  ctx.fillStyle = C.ink
  ctx.fillText('TrackMy', 154, 310)
  const w1 = ctx.measureText('TrackMy').width
  ctx.fillStyle = C.gold
  ctx.fillText('Travels', 154 + w1, 310)
  ctx.letterSpacing = '0px'

  // Année
  ctx.textBaseline = 'alphabetic'
  ctx.font = `700 36px ${TEXT}`
  ctx.fillStyle = C.glow
  ctx.letterSpacing = '4px'
  ctx.fillText(tr('wrapped.kicker').toUpperCase(), 60, 418)
  ctx.letterSpacing = '0px'
  ctx.font = `800 210px ${DISPLAY}`
  ctx.fillStyle = C.sand
  ctx.shadowColor = 'rgb(7 28 35 / 0.8)'
  ctx.shadowBlur = 24
  ctx.fillText(String(data.year), 52, 598)
  ctx.shadowBlur = 0

  // Carte
  const mapBox = { x: 40, y: 650, w: W - 80, h: 460 }
  drawYearMap(ctx, data, shapes, mapBox)

  // Kilomètres
  const kmY = mapBox.y + mapBox.h + 190
  if (data.km > 0) {
    ctx.font = `800 170px ${DISPLAY}`
    ctx.fillStyle = C.sand
    ctx.fillText(spaced(data.km), 56, kmY)
    const kw = ctx.measureText(spaced(data.km)).width
    ctx.font = `700 52px ${TEXT}`
    ctx.fillStyle = C.glow
    ctx.fillText('km', 56 + kw + 22, kmY)
    ctx.font = `400 32px ${TEXT}`
    ctx.fillStyle = C.mist
    const laps = data.km / 40075
    ctx.fillText(laps >= 0.1 ? tr('recap.lapsLine', { n: numFmt({ maximumFractionDigits: laps >= 1 ? 1 : 2 }).format(laps) }) : tr('recap.kmLine'), 56, kmY + 52)
  }

  // Nuits, pays, voyages
  const cells = [
    { value: String(data.nights), label: tr('wrapped.nights', undefined, data.nights) },
    { value: String(data.countries.length), label: tr('recap.countries', undefined, data.countries.length) },
    { value: String(data.trips), label: tr('wrapped.trips', undefined, data.trips) },
  ]
  const cw = (W - 120) / cells.length
  const rowY = kmY + 180
  cells.forEach((c, i) => {
    const x = 60 + i * cw
    if (i > 0) {
      ctx.fillStyle = C.shoal
      ctx.fillRect(x - 18, rowY - 70, 3, 110)
    }
    ctx.font = `800 84px ${DISPLAY}`
    ctx.fillStyle = C.ink
    ctx.fillText(c.value, x, rowY)
    ctx.font = `400 32px ${TEXT}`
    ctx.fillStyle = C.mist
    ctx.fillText(c.label, x, rowY + 42)
  })

  // Transport préféré et pays le plus visité
  const hy = rowY + 90
  const blocks: { label: string; text: string; draw: (x: number, y: number) => void }[] = []
  if (data.topTransport) {
    blocks.push({
      label: tr('wrapped.topTransport'),
      text: known ? transports[known].label : tr('transport.unknown'),
      draw: (x, y) => icon && ctx.drawImage(icon, x, y + 6, 64, 64),
    })
  }
  if (data.mostVisitedCountry) {
    blocks.push({
      label: tr('wrapped.topCountry'),
      text: countryName(data.mostVisitedCountry),
      draw: (x, y) => {
        if (!topFlag) return
        ctx.save()
        roundRect(ctx, x, y + 12, 84, 63, 8)
        ctx.clip()
        ctx.drawImage(topFlag, x, y + 12, 84, 63)
        ctx.restore()
      },
    })
  }
  const bw = (W - 120 - 24) / 2
  blocks.forEach((b, i) => {
    const x = 60 + i * (bw + 24)
    ctx.fillStyle = 'rgb(7 28 35 / 0.7)'
    roundRect(ctx, x, hy, bw, 150, 28)
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = C.shoal
    ctx.stroke()
    ctx.font = `400 28px ${TEXT}`
    ctx.fillStyle = C.mist
    ctx.fillText(b.label, x + 28, hy + 46)
    b.draw(x + 28, hy + 62)
    const fitted = fitText(ctx, b.text, bw - 28 - 100 - 24, 1, 44, 28, 700)
    ctx.font = `700 ${fitted.size}px ${DISPLAY}`
    ctx.fillStyle = C.ink
    ctx.textBaseline = 'middle'
    ctx.fillText(fitted.lines[0]!, x + 28 + 100, hy + 62 + 44)
    ctx.textBaseline = 'alphabetic'
  })

  // Drapeaux
  const drawn = flags.filter(Boolean) as HTMLImageElement[]
  const fy = hy + 150 + 50
  const fw = 84, fh = 63, gap = 20
  drawn.forEach((img, i) => {
    const x = 60 + i * (fw + gap)
    ctx.save()
    roundRect(ctx, x, fy, fw, fh, 8)
    ctx.clip()
    ctx.drawImage(img, x, fy, fw, fh)
    ctx.restore()
    roundRect(ctx, x, fy, fw, fh, 8)
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgb(241 233 216 / 0.35)'
    ctx.stroke()
  })
  if (data.countries.length > drawn.length) {
    ctx.font = `700 36px ${TEXT}`
    ctx.fillStyle = C.mist
    ctx.textBaseline = 'middle'
    ctx.fillText(`+${data.countries.length - drawn.length}`, 60 + drawn.length * (fw + gap), fy + fh / 2)
  }

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image vide'))), 'image/png'))
}

export const yearRecapFileName = (year: number) => `trackmytravels-${year}.png`
