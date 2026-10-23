"""Extrai os polígonos (pastos) do GeoPDF do QGIS e calcula a área em hectares.
Uso: python3 -I geo_extract.py mapa.pdf out_dir
Georreferência: /VP /Measure (GPTS = cantos em lat/lon, CRS SIRGAS 2000 UTM 21S). Página -> UTM por afinidade entre os cantos.
"""
import sys, os, json, math
import pikepdf, pdfplumber

PDF, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

# ---- georreferência
pdf = pikepdf.open(PDF); pg = pdf.pages[0]; vp = pg['/VP'][0]; m = vp['/Measure']
gpts = [float(x) for x in m['/GPTS']]; lpts = [float(x) for x in m['/LPTS']]; bbox = [float(x) for x in vp['/BBox']]
W, H = bbox[2] - bbox[0], bbox[3] - bbox[1]

# lat/lon -> UTM zona 21 sul (GRS80 / SIRGAS 2000), fórmulas padrão
def utm(lat, lon, zone=21, south=True):
    a = 6378137.0; f = 1 / 298.257222101; e2 = f * (2 - f); ep2 = e2 / (1 - e2); k0 = 0.9996
    lon0 = math.radians((zone - 1) * 6 - 180 + 3); phi = math.radians(lat); lam = math.radians(lon)
    N = a / math.sqrt(1 - e2 * math.sin(phi) ** 2); T = math.tan(phi) ** 2; C = ep2 * math.cos(phi) ** 2; A = math.cos(phi) * (lam - lon0)
    M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * phi) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * phi) - (35 * e2 ** 3 / 3072) * math.sin(6 * phi))
    x = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T ** 2 + 72 * C - 58 * ep2) * A ** 5 / 120) + 500000
    y = k0 * (M + N * math.tan(phi) * (A ** 2 / 2 + (5 - T + 9 * C + 4 * C ** 2) * A ** 4 / 24 + (61 - 58 * T + T ** 2 + 600 * C - 330 * ep2) * A ** 6 / 720))
    if south: y += 10000000
    return x, y

# cantos: LPTS são frações (x, y) com y=0 embaixo; GPTS lat, lon
corners = []
for i in range(4):
    lx, ly = lpts[2 * i], lpts[2 * i + 1]; lat, lon = gpts[2 * i], gpts[2 * i + 1]
    X, Y = utm(lat, lon); corners.append((bbox[0] + lx * W, bbox[1] + ly * H, X, Y))
# afinidade por mínimos quadrados (6 parâmetros) com os 4 cantos
import numpy as np
A = np.array([[px, py, 1] for px, py, _, _ in corners]); bx = np.array([X for *_, X, _ in corners]); by = np.array([Y for *_, Y in corners])
cx, *_ = np.linalg.lstsq(A, bx, rcond=None); cy, *_ = np.linalg.lstsq(A, by, rcond=None)
def to_utm(px, py_bottom):  # py medido de baixo (como no PDF)
    return cx[0] * px + cx[1] * py_bottom + cx[2], cy[0] * px + cy[1] * py_bottom + cy[2]
res = max(abs(to_utm(px, py)[0] - X) + abs(to_utm(px, py)[1] - Y) for px, py, X, Y in corners)
escala = math.hypot(cx[0], cy[0])  # metros por ponto
print(f'georef: {escala:.3f} m/pt · resíduo cantos {res:.2f} m · página {W*escala/1000:.2f} x {H*escala/1000:.2f} km')

# ---- polígonos
pl = pdfplumber.open(PDF); page = pl.pages[0]; PH = page.height
def area_shoelace(pts):
    s = 0.0
    for i in range(len(pts)):
        x1, y1 = pts[i]; x2, y2 = pts[(i + 1) % len(pts)]
        s += x1 * y2 - x2 * y1
    return s / 2.0
polys = []
for c in page.curves:
    if not c.get('fill'): continue
    pts = c['pts']
    if len(pts) < 4: continue
    w = c['x1'] - c['x0']; h = c['bottom'] - c['top']
    if w < 12 or h < 12: continue            # glifos de texto, símbolos
    col = c.get('non_stroking_color'); col = tuple(round(float(x), 3) for x in (col if isinstance(col, (list, tuple)) else [col] * 3))
    if col in ((0.0, 0.0, 0.0), (1.0, 1.0, 1.0)): continue   # texto preto / halos brancos
    upts = [to_utm(x, PH - y) for x, y in pts]   # pdfplumber: y medido de cima
    a = area_shoelace(upts)
    cxp = sum(p[0] for p in pts) / len(pts); cyp = sum(p[1] for p in pts) / len(pts)
    polys.append(dict(area_m2=abs(a), ha=abs(a) / 10000, cor=col, n=len(pts), cx=cxp, cy=cyp, x0=c['x0'], x1=c['x1'], top=c['top'], bottom=c['bottom'], pts_page=[(round(x, 2), round(y, 2)) for x, y in pts], pts_utm=[(round(x, 1), round(y, 1)) for x, y in upts]))
polys.sort(key=lambda p: -p['ha'])
json.dump(dict(escala_m_por_pt=escala, corners=corners, poligonos=polys), open(os.path.join(OUT, 'poligonos.json'), 'w'), ensure_ascii=False)
from collections import Counter
print('polígonos', len(polys)); print(Counter(p['cor'] for p in polys).most_common())
for p in polys[:60]: print(f"{p['ha']:9.2f} ha  cor={p['cor']}  n={p['n']:4d}  centro=({p['cx']:.0f},{p['cy']:.0f})  bbox x {p['x0']:.0f}-{p['x1']:.0f} y {p['top']:.0f}-{p['bottom']:.0f}")
