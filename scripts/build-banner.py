#!/usr/bin/env python3
"""Génère docs/banner.svg, la bannière du README (style « Carnet de nuit »).

Tout est dessiné en chemins SVG, sans police externe, pour s'afficher à l'identique sur GitHub :
le globe vient de public/countries.geojson (projection orthographique), le texte est converti en
chemins avec Bricolage Grotesque (npm install, puis pip install fonttools brotli).

Usage : python3 scripts/build-banner.py
"""
import json
import math
import random
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FONTS = Path('/usr/share/fonts/truetype/liberation')

W, H = 1280, 400
GX, GY, R = 1010, 228, 236          # globe : centre et rayon
LON0, LAT0 = 8.0, 40.0              # point de vue (Europe et Afrique du Nord)
VISITED = {'FR', 'ES', 'PT', 'IT', 'NO', 'FI', 'MA', 'IS'}

rad = math.radians


def project(lon, lat):
    """Orthographique ; les points de l'autre hémisphère sont ramenés sur le bord du globe."""
    l, p = rad(lon - LON0), rad(lat)
    p0 = rad(LAT0)
    cosc = math.sin(p0) * math.sin(p) + math.cos(p0) * math.cos(p) * math.cos(l)
    x = math.cos(p) * math.sin(l)
    y = math.cos(p0) * math.sin(p) - math.sin(p0) * math.cos(p) * math.cos(l)
    if cosc < 0:
        n = math.hypot(x, y) or 1
        x, y = x / n, y / n
    return GX + R * x, GY - R * y, cosc


def simplify(pts, tol):
    """Douglas-Peucker."""
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    norm = math.hypot(dx, dy) or 1e-9
    idx, dmax = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / norm
        if d > dmax:
            idx, dmax = i, d
    if dmax > tol:
        return simplify(pts[: idx + 1], tol)[:-1] + simplify(pts[idx:], tol)
    return [pts[0], pts[-1]]


def ring_path(ring):
    pts = []
    visible = 0
    for lon, lat in ring:
        x, y, c = project(lon, lat)
        pts.append((x, y))
        if c > 0:
            visible += 1
    if visible < 3:
        return None
    # Contour fermé : on coupe au point le plus éloigné du départ avant de simplifier.
    far = max(range(len(pts)), key=lambda i: (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2)
    pts = simplify(pts[: far + 1], 0.55)[:-1] + simplify(pts[far:], 0.55)
    if len(pts) < 3:
        return None
    # Trop petit pour se voir
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    if (max(xs) - min(xs)) < 1.2 and (max(ys) - min(ys)) < 1.2:
        return None
    return 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + 'Z'


def land_paths():
    data = json.loads((ROOT / 'public/countries.geojson').read_text())
    other, visited = [], []
    for f in data['features']:
        g = f['geometry']
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        target = visited if f['properties']['code'] in VISITED else other
        for poly in polys:
            for ring in poly[:1]:  # contour extérieur seulement
                d = ring_path(ring)
                if d:
                    target.append(d)
    return ''.join(other), ''.join(visited)


def great_circle(a, b, n=40):
    (lo1, la1), (lo2, la2) = [(rad(a[0]), rad(a[1])), (rad(b[0]), rad(b[1]))]
    d = 2 * math.asin(math.sqrt(math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2))
    out = []
    for i in range(n + 1):
        f = i / n
        A, B = math.sin((1 - f) * d) / math.sin(d), math.sin(f * d) / math.sin(d)
        x = A * math.cos(la1) * math.cos(lo1) + B * math.cos(la2) * math.cos(lo2)
        y = A * math.cos(la1) * math.sin(lo1) + B * math.cos(la2) * math.sin(lo2)
        z = A * math.sin(la1) + B * math.sin(la2)
        out.append((math.degrees(math.atan2(y, x)), math.degrees(math.atan2(z, math.hypot(x, y)))))
    return out


_fonts = {}


def load_font(name):
    """Police Bricolage Grotesque (npm @fontsource-variable) figée à la graisse 700, ou une police Liberation."""
    if name not in _fonts:
        if name == 'bricolage':
            from fontTools.varLib import instancer
            src = ROOT / 'node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2'
            _fonts[name] = instancer.instantiateVariableFont(TTFont(src), {'wght': 700})
        else:
            _fonts[name] = TTFont(FONTS / name)
    return _fonts[name]


def text_path(text, font_file, size, x, y, tracking=0.0):
    """Texte converti en chemins : renvoie (d, largeur)."""
    font = load_font(font_file)
    gs, cmap, hmtx = font.getGlyphSet(), font.getBestCmap(), font['hmtx']
    scale = size / font['head'].unitsPerEm
    kern = {}
    cx, parts = x, []
    for ch in text:
        name = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[name].draw(pen)
        d = pen.getCommands()
        if d:
            parts.append(f'<path transform="translate({cx:.2f} {y}) scale({scale:.5f} {-scale:.5f})" d="{d}"/>')
        cx += hmtx[name][0] * scale + tracking
    return ''.join(parts), cx - x


def build():
    land, visited = land_paths()

    # Route dorée : Lisbonne, Rome, Oslo, cap Nord
    stops = [(-9.14, 38.72), (12.5, 41.9), (10.75, 59.91), (25.78, 71.17)]
    route = []
    for a, b in zip(stops, stops[1:]):
        route += great_circle(a, b)[1:] if route else great_circle(a, b)
    rp = [project(*p)[:2] for p in route]
    route_d = 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in rp)
    dots = [project(*s)[:2] for s in stops]

    # Graticule
    grat = []
    for lon in range(-180, 180, 30):
        pts = [project(lon, lat) for lat in range(-80, 81, 4)]
        seg = [p for p in pts if p[2] > 0.02]
        if len(seg) > 2:
            grat.append('M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y, _ in seg))
    for lat in range(-60, 90, 30):
        pts = [project(lon, lat) for lon in range(-180, 181, 4)]
        seg = [p for p in pts if p[2] > 0.02]
        if len(seg) > 2:
            grat.append('M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y, _ in seg))

    # Étoiles
    rnd = random.Random(7)
    stars = []
    for _ in range(95):
        x, y = rnd.uniform(10, W - 10), rnd.uniform(10, H - 10)
        if math.hypot(x - GX, y - GY) < R + 14:
            continue
        r = rnd.choice([0.6, 0.8, 1.0, 1.3, 1.7])
        o = rnd.choice([0.25, 0.4, 0.55, 0.75])
        stars.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r}" fill="#e8d9b0" fill-opacity="{o}"/>')

    # Texte
    track = -0.035 * 104
    tm, w1 = text_path('TrackMy', 'bricolage', 104, 72, 296, tracking=track)
    tv, w2 = text_path('Travels', 'bricolage', 104, 72 + w1, 296, tracking=track)

    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-labelledby="t">
  <title id="t">TrackMyTravels</title>
  <defs>
    <radialGradient id="bg" cx="76%" cy="55%" r="85%">
      <stop offset="0" stop-color="#1d4b57"/>
      <stop offset=".55" stop-color="#0d2a33"/>
      <stop offset="1" stop-color="#06151b"/>
    </radialGradient>
    <radialGradient id="ocean" cx="38%" cy="30%" r="80%">
      <stop offset="0" stop-color="#2c6572"/>
      <stop offset=".5" stop-color="#133a45"/>
      <stop offset="1" stop-color="#0a222a"/>
    </radialGradient>
    <radialGradient id="halo" cx="{GX}" cy="{GY}" r="{R + 70}" gradientUnits="userSpaceOnUse">
      <stop offset=".78" stop-color="#7fe6d3" stop-opacity=".0"/>
      <stop offset=".86" stop-color="#7fe6d3" stop-opacity=".16"/>
      <stop offset="1" stop-color="#7fe6d3" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#f2b632"/>
      <stop offset="1" stop-color="#ffe08a"/>
    </linearGradient>
    <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".38"/>
    </linearGradient>
    <clipPath id="globe"><circle cx="{GX}" cy="{GY}" r="{R}"/></clipPath>
    <clipPath id="card"><rect width="{W}" height="{H}" rx="28"/></clipPath>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4"/></filter>
  </defs>

  <g clip-path="url(#card)">
    <rect width="{W}" height="{H}" fill="url(#bg)"/>
    {''.join(stars)}

    <!-- Globe -->
    <circle cx="{GX}" cy="{GY}" r="{R + 70}" fill="url(#halo)"/>
    <circle cx="{GX}" cy="{GY}" r="{R}" fill="url(#ocean)"/>
    <g clip-path="url(#globe)">
      <path d="{''.join(grat)}" fill="none" stroke="#cdb98a" stroke-opacity=".14" stroke-width="1"/>
      <path d="{land}" fill="#2f6b78" fill-opacity=".92" stroke="#7fb3b4" stroke-opacity=".35" stroke-width=".7" stroke-linejoin="round"/>
      <path d="{visited}" fill="#e8d2a2" stroke="#f6e7c0" stroke-opacity=".6" stroke-width=".7" stroke-linejoin="round"/>
      <rect x="{GX - R}" y="{GY - R}" width="{2 * R}" height="{2 * R}" fill="url(#shade)"/>
      <path d="{route_d}" fill="none" stroke="#ffd166" stroke-opacity=".7" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"/>
      <path d="{route_d}" fill="none" stroke="url(#gold)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      {''.join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="5" fill="#071c23" stroke="#ffd166" stroke-width="2.4"/>' for x, y in dots[:-1])}
      <circle cx="{dots[-1][0]:.1f}" cy="{dots[-1][1]:.1f}" r="17" fill="none" stroke="#ffe08a" stroke-opacity=".5" stroke-width="2"/>
      <circle cx="{dots[-1][0]:.1f}" cy="{dots[-1][1]:.1f}" r="8.5" fill="#ffe08a"/>
    </g>
    <circle cx="{GX}" cy="{GY}" r="{R}" fill="none" stroke="#cdb98a" stroke-width="2.6"/>
    <circle cx="{GX}" cy="{GY}" r="{R + 14}" fill="none" stroke="#cdb98a" stroke-opacity=".18" stroke-width="1"/>

    <!-- Logo -->
    <g transform="translate(66 86) scale(.44)">
      <rect x="10" y="10" width="280" height="280" rx="64" fill="#0d2a33" stroke="#cdb98a" stroke-opacity=".5" stroke-width="3"/>
      <circle cx="150" cy="150" r="78" fill="url(#ocean)"/>
      <g clip-path="url(#logoClip)" fill="none" stroke="#cdb98a" stroke-opacity=".45" stroke-width="2">
        <ellipse cx="150" cy="150" rx="32" ry="78"/><ellipse cx="150" cy="150" rx="62" ry="78"/>
        <line x1="72" y1="150" x2="228" y2="150"/><path d="M78 116Q150 96 222 116"/><path d="M78 184Q150 204 222 184"/>
      </g>
      <circle cx="150" cy="150" r="78" fill="none" stroke="#cdb98a" stroke-width="3.4"/>
      <path d="M102 190C118 96 184 86 206 118" fill="none" stroke="#ffd166" stroke-opacity=".6" stroke-width="12" stroke-linecap="round" filter="url(#soft)"/>
      <path d="M102 190C118 96 184 86 206 118" fill="none" stroke="url(#gold)" stroke-width="6" stroke-linecap="round"/>
      <circle cx="102" cy="190" r="8" fill="#f2b632"/>
      <circle cx="206" cy="118" r="17" fill="none" stroke="#ffe08a" stroke-opacity=".5" stroke-width="2.6"/>
      <circle cx="206" cy="118" r="10" fill="#ffe08a"/>
    </g>
    <clipPath id="logoClip"><circle cx="150" cy="150" r="78"/></clipPath>

    <!-- Texte, en chemins -->
    <g fill="#e8d9b0">{tm}</g>
    <g fill="#ffd166">{tv}</g>
  </g>
  <rect x=".75" y=".75" width="{W - 1.5}" height="{H - 1.5}" rx="27.5" fill="none" stroke="#cdb98a" stroke-opacity=".28" stroke-width="1.5"/>
</svg>
'''


if __name__ == '__main__':
    out = ROOT / 'docs' / 'banner.svg'
    out.parent.mkdir(exist_ok=True)
    out.write_text(build())
    print(f'{out} : {out.stat().st_size // 1024} Ko')
