"""Monta a tabela final dos pastos da Itaverá a partir dos polígonos extraídos do GeoPDF (geo_extract.py).
Uso: python3 -I geo_tabela.py geo/out/poligonos.json out/Itavera_pastos_areas.xlsx geo/out/pastos_itavera.geojson

Rótulos "Pasto NN / Área XX ha": o PDF leva o texto como contorno (sem caracteres), então foram lidos nos recortes a 300 dpi
(OCR + conferência visual, um por um). Partes múltiplas: Pasto 27 tem dois polígonos; Pasto 1 tem um buraco (lagoa) que o
QGIS desenha como sub-caminho e aqui aparece como polígono separado (#36) -> descontado.
"""
import sys, json, math
import numpy as np
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

SRC, XLSX, GEOJSON = sys.argv[1], sys.argv[2], sys.argv[3]
D = json.load(open(SRC)); P = D['poligonos']

# índice do polígono -> (nome do pasto, área impressa no mapa em ha, papel)
ROTULOS = {
    1: ('14', 352.03), 2: ('27', 250.23), 3: ('1', 189.60), 4: ('12', 162.06), 5: ('13', 137.04), 6: ('30', 133.97),
    7: ('2A', 127.39), 8: ('22', 123.39), 9: ('26', 118.62), 10: ('29', 107.33), 11: ('2B', 90.89), 12: ('28', 90.11),
    13: ('21A', 83.18), 14: ('18', 82.79), 15: ('23A', 78.23), 16: ('25A', 77.61), 17: ('15', 74.54), 18: ('17A', 73.81),
    19: ('21B', 73.69), 20: ('10', 71.26), 21: ('9', 55.81), 22: ('25B', 50.24), 23: ('8', 44.94), 24: ('24A', 44.04),
    25: ('7', 43.88), 26: ('24B', 41.82), 27: ('11', 39.11), 28: ('17B', 38.48), 29: ('5', 28.77), 30: ('23B', 26.56),
    31: ('3', 19.87), 32: ('6', 18.97), 33: ('16', 18.05), 35: ('4', 11.48),
}
PARTES_EXTRA = {34: '27'}       # segunda parte (sem rótulo próprio) do Pasto 27
BURACOS = {36: '1'}             # lagoa dentro do Pasto 1 (sub-caminho) -> desconta da área
PERIMETRO = 0                   # polígono cinza grande = perímetro da fazenda

LEGENDA = [  # cor de preenchimento (RGB 0-1) lida nos quadradinhos da legenda do próprio PDF
    ('Agricultura', (0.790676737, 0.554619668, 0.8)),
    ('Destocado nunca gradeado', (0.727504386, 0.882352941, 0.262973983)),
    ('Destocado, gradeado / gradeado e reformado', (0.407888914, 0.642862592, 0.0)),  # as duas classes têm a MESMA cor na legenda
    ('Humidicola limpo', (0.703135728, 0.898039215, 0.607492179)),
    ('Humidicola sujo', (0.898039215, 0.739879453, 0.607492179)),
    ('MG4 limpo', (0.256610971, 0.807843137, 0.320912489)),
    ('Dictyoneura sujo', (0.747676813, 0.50186923, 0.34538796)),
    ('Reserva Legal', (0.453788052, 0.453788052, 0.453788052)),
]
def categoria(cor):
    return min(LEGENDA, key=lambda l: sum((a - b) ** 2 for a, b in zip(l[1], cor)))[0]

# UTM 21S (SIRGAS 2000 / GRS80) -> lat/lon
def utm_inv(E, N, zone=21, south=True):
    a = 6378137.0; f = 1 / 298.257222101; e2 = f * (2 - f); ep2 = e2 / (1 - e2); k0 = 0.9996
    x = E - 500000; y = N - (10000000 if south else 0)
    M = y / k0; mu = M / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256))
    e1 = (1 - math.sqrt(1 - e2)) / (1 + math.sqrt(1 - e2))
    phi1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * math.sin(4 * mu) + (151 * e1 ** 3 / 96) * math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * math.sin(8 * mu)
    N1 = a / math.sqrt(1 - e2 * math.sin(phi1) ** 2); T1 = math.tan(phi1) ** 2; C1 = ep2 * math.cos(phi1) ** 2
    R1 = a * (1 - e2) / (1 - e2 * math.sin(phi1) ** 2) ** 1.5; Dd = x / (N1 * k0)
    lat = phi1 - (N1 * math.tan(phi1) / R1) * (Dd ** 2 / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * ep2) * Dd ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * ep2 - 3 * C1 ** 2) * Dd ** 6 / 720)
    lon = math.radians((zone - 1) * 6 - 180 + 3) + (Dd - (1 + 2 * T1 + C1) * Dd ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * ep2 + 24 * T1 ** 2) * Dd ** 5 / 120) / math.cos(phi1)
    return math.degrees(lat), math.degrees(lon)

def area_centroide(pts):  # shoelace; retorna (área m², cx, cy)
    x = np.array([p[0] for p in pts]); y = np.array([p[1] for p in pts])
    x2 = np.roll(x, -1); y2 = np.roll(y, -1); cr = x * y2 - x2 * y; A = cr.sum() / 2
    if abs(A) < 1e-9: return 0.0, x.mean(), y.mean()
    return abs(A), ((x + x2) * cr).sum() / (6 * A), ((y + y2) * cr).sum() / (6 * A)

# ---- monta os pastos
pastos = {}
for i, (nome, ha_mapa) in ROTULOS.items():
    p = P[i]; A, cx, cy = area_centroide(p['pts_utm'])
    pastos[nome] = dict(nome=nome, ha_mapa=ha_mapa, categoria=categoria(p['cor']), cor=p['cor'], partes=[dict(idx=i, pts=p['pts_utm'], tipo='parte', area=A)],
                        area=A, mx=A * cx, my=A * cy)
for i, nome in PARTES_EXTRA.items():
    p = P[i]; A, cx, cy = area_centroide(p['pts_utm']); q = pastos[nome]
    assert categoria(p['cor']) == q['categoria'], (i, nome)
    q['partes'].append(dict(idx=i, pts=p['pts_utm'], tipo='parte', area=A)); q['area'] += A; q['mx'] += A * cx; q['my'] += A * cy
for i, nome in BURACOS.items():
    p = P[i]; A, cx, cy = area_centroide(p['pts_utm']); q = pastos[nome]
    q['partes'].append(dict(idx=i, pts=p['pts_utm'], tipo='buraco', area=A)); q['area'] -= A; q['mx'] -= A * cx; q['my'] -= A * cy
for q in pastos.values():
    q['ha'] = q['area'] / 10000; q['E'] = q['mx'] / q['area']; q['N'] = q['my'] / q['area']; q['lat'], q['lon'] = utm_inv(q['E'], q['N'])

def chave(n):
    import re; m = re.match(r'(\d+)([A-Z]?)', n); return (int(m.group(1)), m.group(2))
ordem = sorted(pastos.values(), key=lambda q: chave(q['nome']))
perim = P[PERIMETRO]; A_per, cxp, cyp = area_centroide(perim['pts_utm'])
soma_calc = sum(q['ha'] for q in ordem); soma_mapa = sum(q['ha_mapa'] for q in ordem)
print(f'{len(ordem)} pastos · soma calculada {soma_calc:.2f} ha · soma impressa {soma_mapa:.2f} ha · perímetro {A_per/1e4:.2f} ha · fora dos pastos {A_per/1e4-soma_calc:.2f} ha')
for q in ordem: print(f"  Pasto {q['nome']:<4} {q['categoria']:<45} calc {q['ha']:8.2f}  mapa {q['ha_mapa']:8.2f}  dif {q['ha']-q['ha_mapa']:+6.2f}  ({len(q['partes'])} parte(s))")

# ---- Excel
wb = Workbook(); ws = wb.active; ws.title = 'Pastos'
F = 'Arial'; th = Font(name=F, bold=True, color='FFFFFF'); fill = PatternFill('solid', fgColor='04522B'); fn = Font(name=F)
thin = Side(style='thin', color='BBBBBB'); bd = Border(top=thin, bottom=thin, left=thin, right=thin)
cab = ['Pasto', 'Categoria (legenda do mapa)', 'Área calculada (ha)', 'Área impressa no mapa (ha)', 'Diferença (ha)', 'Diferença (%)', 'Partes', 'Centroide E (UTM 21S, m)', 'Centroide N (UTM 21S, m)', 'Latitude', 'Longitude', 'Cor do mapa']
ws.append(cab)
for c in range(1, len(cab) + 1):
    x = ws.cell(row=1, column=c); x.font = th; x.fill = fill; x.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True); x.border = bd
ws.row_dimensions[1].height = 42
for r, q in enumerate(ordem, start=2):
    hexcor = '%02X%02X%02X' % tuple(int(round(v * 255)) for v in q['cor'])
    partes = ' + '.join(f"#{p['idx']}" for p in q['partes'] if p['tipo'] == 'parte') + ''.join(f" − #{p['idx']} (lagoa)" for p in q['partes'] if p['tipo'] == 'buraco')
    vals = [f"Pasto {q['nome']}", q['categoria'], round(q['ha'], 2), q['ha_mapa'], f'=C{r}-D{r}', f'=IF(D{r}=0,0,(C{r}-D{r})/D{r})', partes, round(q['E'], 1), round(q['N'], 1), round(q['lat'], 6), round(q['lon'], 6), '']
    ws.append(vals)
    for c in range(1, len(cab) + 1):
        x = ws.cell(row=r, column=c); x.font = fn; x.border = bd
    ws.cell(row=r, column=12).fill = PatternFill('solid', fgColor=hexcor)
    ws.cell(row=r, column=3).number_format = '0.00'; ws.cell(row=r, column=4).number_format = '0.00'; ws.cell(row=r, column=5).number_format = '+0.00;-0.00;0.00'
    ws.cell(row=r, column=6).number_format = '+0.00%;-0.00%;0.00%'; ws.cell(row=r, column=8).number_format = '#,##0.0'; ws.cell(row=r, column=9).number_format = '#,##0.0'
    ws.cell(row=r, column=10).number_format = '0.000000'; ws.cell(row=r, column=11).number_format = '0.000000'
last = len(ordem) + 1; tr = last + 1
ws.cell(row=tr, column=1, value='Total dos pastos').font = Font(name=F, bold=True)
ws.cell(row=tr, column=3, value=f'=SUM(C2:C{last})').number_format = '0.00'; ws.cell(row=tr, column=4, value=f'=SUM(D2:D{last})').number_format = '0.00'
ws.cell(row=tr, column=5, value=f'=C{tr}-D{tr}').number_format = '+0.00;-0.00;0.00'; ws.cell(row=tr, column=6, value=f'=IF(D{tr}=0,0,(C{tr}-D{tr})/D{tr})').number_format = '+0.00%;-0.00%;0.00%'
for c in range(1, len(cab) + 1): ws.cell(row=tr, column=c).font = Font(name=F, bold=True); ws.cell(row=tr, column=c).border = bd
for c, w in zip(range(1, len(cab) + 1), [12, 42, 14, 16, 12, 12, 22, 16, 16, 12, 12, 10]): ws.column_dimensions[get_column_letter(c)].width = w
ws.freeze_panes = 'A2'
notas = [
    'Fonte: Mapa_Itavera_2.pdf (GeoPDF exportado do QGIS, "Arroyito - Concepción, PY, 2026"). Georreferência do próprio arquivo (/VP /Measure): SIRGAS 2000 / UTM zona 21S (EPSG:31981); resíduo nos cantos 0 m; 10,93 m por ponto.',
    'Área calculada: fórmula do polígono (shoelace) sobre as coordenadas UTM dos vértices do PDF. Área impressa: o número "Área XX ha" que o QGIS escreveu em cada pasto (área elipsoidal). A diferença sistemática de ≈ −0,05 % é a distorção da projeção UTM; o valor impresso é o oficial.',
    'Rótulos lidos no PDF: o texto está como contorno (sem caracteres), lido por OCR nos recortes a 300 dpi e conferido visualmente um a um.',
    'Pasto 27 = dois polígonos (#2 + #34). Pasto 1 tem uma lagoa (#36, 8,14 ha) descontada da área. Não existem no mapa os pastos 19 e 20.',
    'Categoria pela cor de preenchimento: "Destocado, gradeado" e "Destocado, gradeado e reformado" têm exatamente a mesma cor na legenda do PDF, por isso ficaram juntas.',
    'Centroide = centro de massa do polígono (UTM 21S e WGS84/SIRGAS 2000). Coordenadas de cada vértice na aba "Vértices".',
]
for k, n in enumerate(notas): ws.cell(row=tr + 2 + k, column=1, value=n).font = Font(name=F, italic=True, size=9)

# resumo
ws2 = wb.create_sheet('Resumo')
ws2.append(['Resumo', 'ha calculado', 'ha impresso', 'Pastos']);
for c in range(1, 5): x = ws2.cell(row=1, column=c); x.font = th; x.fill = fill; x.border = bd
cats = []
for cat, _ in LEGENDA:
    qs = [q for q in ordem if q['categoria'] == cat]
    if qs: cats.append(cat)
r = 2
for cat in cats:
    ws2.append([cat, f'=SUMIF(Pastos!$B$2:$B${last},A{r},Pastos!$C$2:$C${last})', f'=SUMIF(Pastos!$B$2:$B${last},A{r},Pastos!$D$2:$D${last})', f'=COUNTIF(Pastos!$B$2:$B${last},A{r})']); r += 1
ws2.append(['Total dos pastos', f'=SUM(B2:B{r-1})', f'=SUM(C2:C{r-1})', f'=SUM(D2:D{r-1})']); rt = r; r += 1
ws2.append(['Perímetro da fazenda (polígono cinza)', round(A_per / 1e4, 2), '', '']); rp = r; r += 1
ws2.append(['Fora dos pastos (reserva legal, estradas, corredores, lagoa)', f'=B{rp}-B{rt}', '', '']); r += 1
for rr in range(2, r):
    for c in range(1, 5):
        x = ws2.cell(row=rr, column=c); x.font = Font(name=F, bold=(rr >= rt)); x.border = bd
        if c in (2, 3): x.number_format = '#,##0.00'
ws2.column_dimensions['A'].width = 58; ws2.column_dimensions['B'].width = 14; ws2.column_dimensions['C'].width = 14; ws2.column_dimensions['D'].width = 9

# vértices
ws3 = wb.create_sheet('Vértices')
ws3.append(['Pasto', 'Parte', 'Tipo', 'Nº', 'E (UTM 21S)', 'N (UTM 21S)', 'Latitude', 'Longitude'])
for c in range(1, 9): x = ws3.cell(row=1, column=c); x.font = th; x.fill = fill
for q in ordem:
    for k, part in enumerate(q['partes'], start=1):
        for j, (E, N) in enumerate(part['pts'], start=1):
            lat, lon = utm_inv(E, N)
            ws3.append([f"Pasto {q['nome']}", k, 'contorno' if part['tipo'] == 'parte' else 'lagoa (buraco)', j, round(E, 1), round(N, 1), round(lat, 6), round(lon, 6)])
for c, w in zip('ABCDEFGH', [12, 7, 16, 6, 13, 13, 12, 12]): ws3.column_dimensions[c].width = w
ws3.freeze_panes = 'A2'
for row in ws3.iter_rows(min_row=2):
    for x in row: x.font = fn
wb.save(XLSX); print('->', XLSX)

# ---- GeoJSON (WGS84; SIRGAS 2000 ≡ WGS84 na prática)
feats = []
for q in ordem:
    rings_out = [[list(utm_inv(E, N))[::-1] for E, N in part['pts']] for part in q['partes'] if part['tipo'] == 'parte']
    holes = [[list(utm_inv(E, N))[::-1] for E, N in part['pts']] for part in q['partes'] if part['tipo'] == 'buraco']
    for ring in rings_out + holes:
        if ring[0] != ring[-1]: ring.append(ring[0])
    if len(rings_out) == 1:
        geom = dict(type='Polygon', coordinates=[rings_out[0]] + holes)
    else:
        geom = dict(type='MultiPolygon', coordinates=[[r] for r in rings_out])
    feats.append(dict(type='Feature', properties=dict(nome=f"Pasto {q['nome']}", pasto=q['nome'], categoria=q['categoria'], ha=round(q['ha_mapa'], 2), ha_calc=round(q['ha'], 2), lat=round(q['lat'], 6), lon=round(q['lon'], 6)), geometry=geom))
per_ring = [list(utm_inv(E, N))[::-1] for E, N in perim['pts_utm']]; per_ring.append(per_ring[0])
feats.append(dict(type='Feature', properties=dict(nome='Perímetro Itaverá', pasto=None, categoria='Perímetro', ha=round(A_per / 1e4, 2)), geometry=dict(type='Polygon', coordinates=[per_ring])))
json.dump(dict(type='FeatureCollection', crs=dict(type='name', properties=dict(name='EPSG:4326')), features=feats), open(GEOJSON, 'w'), ensure_ascii=False)
print('->', GEOJSON, len(feats), 'feições')
