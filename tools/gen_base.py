"""Gera a base semente do app Itaverá (animais, lotes, pastos) a partir da integração (integ.run()).

Saída: app_itavera/base_itavera.json  e  app_itavera/parts/base.js  (window.BASE_ITAVERA = {...})

Modelo de animal (compacto, para caber no telefone):
  id      identificador interno estável: RFID (ex. '982 000473664888') ou id de nascimento (ex. '2026-0242') ou 'SEM-RFID:...'
  anca    nº marcado a fogo / anotado (vacas: nº da vaca; bezerros: nº da folha, reinicia a cada ano)
  ano     ano do nº (só bezerros: o nº 242 de 2026 não é o 242 de 2025)
  brinco  RFID / SIAP (quando conhecido)
  cat     categoria atual (Vaca, Novilha, Bezerro, Bezerra, Macho desmama, Fêmea desmama, Macho recria, Touro, …)
  reb     rebanho: Comercial | PO
  sexo    F | M | ''
  raca    Nelore | Simental (F1) | Simental PO | Leiteira | ''
  nasc    'AAAA-MM' (folhas) ou texto da lista ('3/4 25')
  mae     nº (anca) da mãe · mae_id id da mãe quando única
  filhos  ids dos bezerros (vacas)
  partos  [[ano, mês, id_nasc, sexo, raça, status]] (vacas, 2025-26 pelas folhas)
  hist    {ano: 'mês'} partos anteriores (cadastro mestre, 2011-2025)
  pesos   [[rótulo, kg]]
  prenhe, desc (descarte), st (status: Vivo | Morreu | …), obs, lote, origem, n_ant (nº anterior), dup (nº repetido em mais de um RFID)
"""
import sys, os, json, datetime, re
from collections import Counter, defaultdict
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import integ

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(os.path.dirname(HERE), 'app_itavera')
os.makedirs(os.path.join(OUT_DIR, 'parts'), exist_ok=True)

R = integ.run()
V, B, AN, animais, rfid_by_birth = R['vacas'], R['B'], R['AN'], R['animais'], R['rfid_by_birth']

def clean(d):
    return {k: v for k, v in d.items() if v not in ('', None, [], {})}

def raca_vaca(v):
    if v['rebanho'] == 'PO': return 'Simental PO'
    r = (v['raca_reg'] or '').upper()
    return {'NELORE': 'Nelore', 'LECHE': 'Leiteira'}.get(r, '')

def raca_lista(txt, cat):
    t = (txt or '').lower()
    if 'po' in cat.lower() or 'simental po' in t: return 'Simental PO'
    if t.startswith('ne'): return 'Nelore'
    if t.startswith('sim'): return 'Simental (F1)'
    if 'leite' in t or 'lech' in t: return 'Leiteira'
    return ''

def cat_lista(c, sexo):
    m = {
        'Bezerro(a) 2026': 'Bezerra' if sexo == 'F' else 'Bezerro',
        'Novilha (fêmea de recria)': 'Novilha',
        'Macho desmama': 'Macho desmama',
        'Macho recria (lista "lucas macho 1")': 'Macho recria',
        'Fêmea desmama': 'Fêmea desmama',
        'Touro Simental': 'Touro',
        'Fêmea leve (lista "animal leve")': 'Novilha',
        'Bezerras po': 'Bezerra',
        'Macho Simental PO': 'Macho recria',
        'Bezerros po machos': 'Bezerro',
    }
    return m.get(c, c)

LOTE_LISTA = {   # lotes SUGERIDOS: cada lista/planilha recebida = um grupo de animais (o lote real vem da 1ª auditoria)
    'novilha Itavera chipada.xlsx': 'Novilhas (chipadas)',
    'animal leve.xlsx': 'Fêmeas leves',
    'novilha desmame 11 12.xlsx': 'Fêmeas desmama nov-dez/25',
    'macho desmame.xlsx': 'Machos desmama',
    'macho desmame 11 12 25.xlsx': 'Machos desmama nov-dez/25',
    'lucas macho 1.xlsx': 'Machos recria',
    'touro simental.xlsx': 'Touros Simental',
    'SIMENTAL MACHO SEPARADO.xlsx': 'Simental PO machos',
    'brinco allflex Simental PO Femeas.xlsx': 'Simental PO fêmeas',
    'mes 1 e 2 26.xls': 'Bezerros 2026 (jan-fev)',
    'mes 3 e 4.xls': 'Bezerros 2026 (mar-abr)',
    'mes 5 e 6.xlsx': 'Bezerros 2026 (mai-jun)',
    'mes 7 e 8.xlsx': 'Bezerros 2026 (jul-ago)',
    'mes 9.xlsx': 'Bezerros 2026 (set)',
}

out = []
ids = set()

# ---------------- vacas ----------------
por_chave = R['por_chave']
for k, v in V.items():
    a = dict(id=k, anca=str(v['num']) if v['num'] is not None else '', brinco=v['rfid'], cat=v['categoria'], reb=v['rebanho'],
             sexo='F', raca=raca_vaca(v), prenhe=v['prenhe'], desc=v['descarte'], obs=' · '.join(v['obs']),
             origem=v['origem'], n_ant=v['num_anterior'], data_brinco=v['data_brinco'],
             hist={str(y): m for y, m in sorted(v['hist'].items())},
             partos=[[b['ano'], b['mes_ref'], b['id'], b['sexo_n'], b['raca'], b['status']] for b in v['partos']],
             filhos=[b['id'] for b in v['partos']],
             pesos=[['Peso (lista PO)', v['peso']]] if v['peso'] not in ('', None) else [],
             paricao=v['paricao'], conflito=v['num_conflito'],
             dup=len(por_chave.get(v['chave'], [])) > 1,
             lote='Simental PO fêmeas' if v['rebanho'] == 'PO' else ('Vacas prenhas (lista dez/26)' if v['prenhe'] else 'Vacas de cria'),
             st='Vivo')
    out.append(clean(a)); ids.add(k)

# ---------------- bezerros das folhas (2025-26) ----------------
calf_rfid = {}
for b in B:
    if b['status'].startswith('Anulado'): continue
    links = rfid_by_birth.get(b['id'], [])
    rf = ''
    if len({k for k, _ in links}) == 1: rf = links[0][0]
    sexo = b['sexo_n'] if b['sexo_n'] in ('F', 'M') else ''
    cat = ('Bezerra' if sexo == 'F' else 'Bezerro' if sexo == 'M' else 'Bezerro(a)')
    if b['ano'] == 2025: cat = {'F': 'Fêmea desmama', 'M': 'Macho desmama'}.get(sexo, 'Desmama')
    pesos = []
    extra = {}
    if rf:
        for a in animais.get(rf, []):
            for lab, val in a['pesos']:
                try: pesos.append([lab, float(str(val).replace(',', '.'))])
                except Exception: pass
            if a['categoria'] and not extra.get('lote'): extra['lote'] = LOTE_LISTA.get(a['arquivo'], '')
            if a['raca_obs'] and not b['raca_anot']: extra['raca_lista'] = a['raca_obs']
            if a['checks']: extra['checks'] = '; '.join(a['checks'])
            if a['categoria'] == 'Touro Simental': extra['touro'] = ('lista de touros: ' + a['obs']).strip(': ')
        calf_rfid[rf] = b['id']
    if extra.get('touro'): cat = 'Touro'          # macho PO nascido aqui que hoje está na lista de touros
    mae_ids = b.get('vaca_cad', [])
    a = dict(id=b['id'], anca=str(b['num']), ano=b['ano'], brinco=rf, cat=cat, reb=b['rebanho'], sexo=sexo, raca=b['raca'],
             nasc=b['anomes'], mae=b['vaca_reg'] or '', mae_chave=b['chave'], mae_id=mae_ids[0] if len(mae_ids) == 1 else '',
             st=b['status'], obs=' · '.join(x for x in (b['obs'], extra.get('touro', '')) if x), pesos=pesos, gemeo=b['gemeo'], guacho=b['guacho'], leite=b['leite'],
             vaca_status=b['vaca_status'], lote=extra.get('lote', '') or ('Bezerros 2026 (ao pé)' if b['ano'] == 2026 else 'Desmama 2025'),
             checks=extra.get('checks', ''))
    out.append(clean(a)); ids.add(b['id'])

# ---------------- animais com RFID das listas, sem ligação com as folhas ----------------
for key, ap in animais.items():
    if key in calf_rfid or key in ids: continue
    a0 = ap[0]
    sexo = next((a['sexo'] for a in ap if a['sexo']), '')
    cat = cat_lista(a0['categoria'], sexo)
    if any(a['categoria'].startswith('Macho recria') for a in ap): cat = 'Macho recria'   # recria (pesados na lista "lucas macho 1"), hoje no lote dos machos
    pesos = []
    for a in ap:
        for lab, val in a['pesos']:
            try: pesos.append([lab, float(str(val).replace(',', '.'))])
            except Exception: pass
    raca = next((raca_lista(a['raca_obs'], a['categoria']) for a in ap if raca_lista(a['raca_obs'], a['categoria'])), '')
    if 'PO' in a0['categoria'] or 'Simental' in a0['categoria']:
        raca = 'Nelore' if raca == 'Nelore' else 'Simental PO'   # touros e lotes "Simental" = puros de origem
    nasc = next((a['nasc_txt'] for a in ap if a['nasc_txt']), '')
    obs = ' · '.join(x for x in [a['obs'] for a in ap] + [a['link_obs'] for a in ap] if x)
    num_bez = next((a['num_bezerro'] for a in ap if a['num_bezerro']), '')
    a = dict(id=key, anca=num_bez if re.fullmatch(r'\d+', num_bez or '') else '', brinco=key if not key.startswith('SEM-RFID') else '',
             cat=cat, reb='PO' if raca == 'Simental PO' else 'Comercial', sexo=sexo, raca=raca, nasc=nasc, obs=obs, pesos=pesos,
             lote=LOTE_LISTA.get(a0['arquivo'], ''), listas=sorted({a['arquivo'] for a in ap}), st='Vivo')
    out.append(clean(a)); ids.add(key)

# ---------------- lotes sugeridos ----------------
cont = Counter(a.get('lote', '') for a in out)
lotes = [dict(nome=n, pasto='', cabecas=c, sugerido=True)
         for n, c in cont.most_common() if n]
lote_ix = {l['nome']: i for i, l in enumerate(lotes)}

# ---------------- pastos (do GeoPDF Mapa_Itavera_2.pdf, via tools/geo_extract.py + geo_tabela.py) ----------------
# geo/out/pastos_itavera.geojson: 34 pastos com nome, categoria da legenda, hectares impressos no mapa e polígono (WGS84).
GEOJSON = next((p for p in [os.path.join(os.path.dirname(HERE), 'geo', 'out', 'pastos_itavera.geojson'), os.path.join(os.path.dirname(HERE), 'geo', 'pastos_itavera.geojson')] if os.path.exists(p)), '')
pastos, perimetro = [], None
def _dp(pts, tol_deg):  # Douglas-Peucker simples (graus; 0.00002° ≈ 2 m) para o polígono não pesar no app
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]; dx, dy = x2 - x1, y2 - y1; L = (dx * dx + dy * dy) ** .5 or 1e-12
    imax, dmax = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L
        if d > dmax: imax, dmax = i, d
    if dmax > tol_deg: return _dp(pts[:imax + 1], tol_deg)[:-1] + _dp(pts[imax:], tol_deg)
    return [pts[0], pts[-1]]
def _anel(r):
    r = [(x, y) for x, y in r]
    if r[0] == r[-1]: r = r[:-1]
    k = max(range(len(r)), key=lambda i: (r[i][0] - r[0][0]) ** 2 + (r[i][1] - r[0][1]) ** 2)  # anel fechado: parte em dois arcos
    s = _dp(r[:k + 1], 0.00002)[:-1] + _dp(r[k:] + [r[0]], 0.00002)[:-1]
    return [[round(x, 5), round(y, 5)] for x, y in s]
if os.path.exists(GEOJSON):
    for f in json.load(open(GEOJSON, encoding='utf-8'))['features']:
        pr, g = f['properties'], f['geometry']
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        aneis = [_anel(p[0]) for p in polys]; furos = [_anel(h) for p in polys for h in p[1:]]
        if pr['categoria'] == 'Perímetro':
            perimetro = dict(ha=pr['ha'], pol=aneis[0]); continue
        p = dict(nome=pr['nome'], ha=pr['ha'], cat=pr['categoria'], lat=pr['lat'], lon=pr['lon'], pol=aneis)
        if furos: p['furos'] = furos
        pastos.append(p)
    print('pastos', len(pastos), 'do GeoPDF ·', sum(len(a) for p in pastos for a in p['pol']), 'vértices após simplificar')

# ---------------- compactação (o JSON vai embutido no app) ----------------
RACA = {'Nelore': 'NE', 'Simental (F1)': 'F1', 'Simental PO': 'PO', 'Leiteira': 'LE', 'Nelore PO': 'NE'}
def compact(a):
    c = {}
    if a.get('id') != a.get('brinco'): c['id'] = a['id']
    for k in ('anca', 'ano', 'brinco', 'cat', 'sexo', 'nasc', 'mae', 'mae_id', 'prenhe', 'desc', 'obs', 'origem', 'n_ant', 'gemeo', 'guacho', 'leite', 'checks', 'conflito'):
        if a.get(k) not in ('', None, [], False): c[k] = a[k]
    if a.get('reb') == 'PO': c['po'] = 1
    if a.get('raca'): c['raca'] = RACA.get(a['raca'], a['raca'])
    if a.get('st') and a['st'] != 'Vivo': c['st'] = a['st']
    if a.get('vaca_status') and not a['vaca_status'].startswith('OK'): c['vs'] = a['vaca_status']
    if a.get('dup'): c['dup'] = 1
    if a.get('lote'): c['l'] = lote_ix[a['lote']]
    if a.get('hist'): c['hist'] = a['hist']
    if a.get('pesos'): c['pesos'] = a['pesos']
    if a.get('partos'):
        c['partos'] = [[p[0], p[1], p[2], p[3], RACA.get(p[4], p[4])] + ([p[5]] if p[5] != 'Vivo' else []) for p in a['partos']]
    return c
comp = [compact(a) for a in out]

base = dict(versao='base-itavera/1', gerado_em=datetime.datetime.now().strftime('%Y-%m-%d %H:%M'), estancia='Itaverá',
            fonte='Base_Nascimentos_Itavera_v2_integrada.xlsx (folhas de nascimento jan/2025 a dez/2026, fotos até 07/12/2026 + 24 planilhas)',
            racas={'NE': 'Nelore', 'F1': 'Simental (F1)', 'PO': 'Simental PO', 'LE': 'Leiteira'},
            animais=comp, lotes=lotes, pastos=pastos, perimetro=perimetro,
            pastos_fonte='Mapa_Itavera_2.pdf (GeoPDF QGIS 2026, SIRGAS 2000 / UTM 21S) — hectares impressos no mapa')
import aplicar_estoque   # lotes reais do capataz + histórico do WhatsApp (app_itavera/dados/), quando existirem
base = aplicar_estoque.aplicar(base)
js = json.dumps(base, ensure_ascii=False, separators=(',', ':'))
open(os.path.join(OUT_DIR, 'base_itavera.json'), 'w', encoding='utf-8').write(js)
open(os.path.join(OUT_DIR, 'parts', 'base.js'), 'w', encoding='utf-8').write('window.BASE_ITAVERA=' + js + ';\n')
print('animais', len(out), Counter(a['cat'] for a in out))
print('com brinco', sum(1 for a in out if a.get('brinco')), 'com anca', sum(1 for a in out if a.get('anca')))
print('lotes', [(l['nome'], l['cabecas']) for l in lotes])
print('tamanho', len(js) // 1024, 'KB')
