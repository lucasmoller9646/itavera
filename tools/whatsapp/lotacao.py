"""Lotação histórica por pasto (UA/ha, média de cada mês) a partir da reconstrução (rastro.json).
UA = peso ÷ 450 kg. Peso dos lotes:
  - lotes de hoje (estoque do capataz 23/10/26), a partir de quando a composição de hoje vale:
      lotes 'Mês' (parição 2026): vacas e bezerros entram no lote à medida que as vacas parem (rampa no período de
      parição); bezerro = 35 kg + 0,74 kg/dia de idade;
      Prenhadas: 310 vacas + as que ainda não pariram dos lotes Mês 7-8, 9 e 10 (a partir de 1/8/2026);
      demais (Machos, Fêmeas, Desmama fêmeas, Touros, PO): composição de hoje a partir de 1/7/2026;
  - os outros lotes (antes disso, ou que não chegaram até hoje): dividem por igual o que sobra do rebanho
    (UA total da fazenda − UA dos lotes conhecidos), num mínimo de 14 lotes (o número de lotes de hoje + 1).
UA total da fazenda no mês = UA de hoje × cabeças do mês ÷ cabeças de hoje (cabeças: controle mensal de 2026;
antes de 2026, o mesmo mês de 2026 como referência).
Saída: lotacao.json"""
import json, re, datetime
from collections import defaultdict, Counter

r = json.load(open('rastro.json'))
base = json.load(open('../app_itavera/base_itavera.json'))
ARRENDADOS = {'Pasto 21A', 'Pasto 22', 'Pasto 26'}   # lavoura: fora da área e da lotação
AREA = {p['nome']: p['ha'] for p in base['pastos'] if p['nome'] not in ARRENDADOS}
AREA_ARR = {p['nome']: p['ha'] for p in base['pastos'] if p['nome'] in ARRENDADOS}
F = r['fichas']
HOJE = '2026-10-23'
D = lambda s: datetime.date.fromisoformat(s)
N_ESP = 14

def mapa(c):
    if c in ('17C', '19', '20'): return None
    n, l = re.match(r'(\d+)([A-Z]?)', c).groups()
    if n == '18': p = 'Pasto 18'
    elif n in ('26', '27'): p = 'Pasto ' + n
    elif n in ('2', '17', '21', '23', '24', '25'): p = 'Pasto ' + n + (l or 'A')
    else: p = 'Pasto ' + n
    return None if p in ARRENDADOS else p

PESO = dict(vaca=410, vaca_po=410, touro=700, novilha=330, novilha_desm=285, macho=315)   # vaca 410 e macho desmamado 315: informados pela fazenda
def peso_bezerro(idade_dias): return 35 + 0.74 * max(idade_dias, 0)
COORTE = {'Mês 1-2': ('2026-01-01', '2026-02-28'), 'Mês 3-4': ('2026-03-01', '2026-04-30'), 'Mês 5-6': ('2026-05-01', '2026-06-30'),
          'Mês 7-8': ('2026-07-01', '2026-08-31'), 'Mês 9': ('2026-09-01', '2026-09-30'), 'Mês 10': ('2026-10-01', HOJE)}
VALE_DESDE = {'Prenhadas': '2026-08-01'}
VALE_PADRAO = '2026-07-01'

def frac(nome, t):
    a, b = COORTE[nome]; a, b = D(a), D(b)
    return min(1.0, max(0.0, ((t - a).days + 1) / ((b - a).days + 1)))

def composicao(s, t):
    """(ua, cab, kg) do lote do estoque s no dia t, ou None se a composição de hoje ainda não vale"""
    nome, c = s['nome'], s['comp']
    if nome in COORTE:
        a, b = map(D, COORTE[nome])
        if t < a: return None
        fr = frac(nome, t)
        fim = min(t, b); idade = (t - (a + (fim - a) / 2)).days
        vac, bez = c.get('vaca', 0) * fr, c.get('bezerro', 0) * fr
        kg = vac * PESO['vaca'] + c.get('touro', 0) * PESO['touro'] + bez * peso_bezerro(idade)
        cab = vac + bez + c.get('touro', 0)
        return kg / 450, cab, kg
    if t < D(VALE_DESDE.get(nome, VALE_PADRAO)): return None
    kg, cab = 0, 0
    for k, n in c.items():
        p = 150 if k == 'bezerro' else PESO[k]
        kg += n * p; cab += n
    if nome == 'Prenhadas':
        for coo in ('Mês 7-8', 'Mês 9', 'Mês 10'):
            ss = next(x for x in SEM if x['nome'] == coo); falta = ss['comp']['vaca'] * (1 - frac(coo, t))
            kg += falta * PESO['vaca']; cab += falta
    return kg / 450, cab, kg

SEM = [f['semente'] for f in F.values() if 'semente' in f]
# rebanho de hoje (UA) e cabeças por mês
UA_HOJE = sum(composicao(s, D(HOJE))[0] for s in SEM)
CAB_HOJE = sum(sum(s['comp'].values()) for s in SEM) + 1          # + 1 vaca pura na guachera
CAB_MES_2026 = {1: 2495, 2: 2433, 3: 2323, 4: 2319, 5: 2244, 6: 2122, 7: 2206, 8: 2434, 9: 2468, 10: CAB_HOJE}
def rebanho(t):
    m = t.month if t.year == 2026 or t.month <= 10 else 10
    cab = CAB_MES_2026[m]
    return UA_HOJE * cab / CAB_HOJE, cab, t.year == 2026

# ---- nomes prováveis ----
def rot_fmt(rot, quando):
    m = re.match(r'\s*m[eê]s\s*([\d\-y,. ]+)', rot, re.I)
    if not m: return rot[0].upper() + rot[1:]
    ms = [int(x) for x in re.findall(r'\d+', m.group(1))]
    ano = quando.year if quando.month >= ms[0] else quando.year - 1
    return 'Mês ' + '-'.join(map(str, ms)) + '/' + str(ano)
def nome_em(fid, t):
    f = F[fid]; s = f.get('semente')
    if s and composicao(s, t) is not None: return s['nome'], 'estoque de hoje'
    rs = sorted([(D(d), rot) for d, rot, fonte in f['rotulos'] if fonte != 'estoque do capataz'], key=lambda x: x[0])
    ant = [x for x in rs if x[0] <= t and (t - x[0]).days <= 180]
    dep = [x for x in rs if x[0] > t and (x[0] - t).days <= 90]
    if ant: return rot_fmt(ant[-1][1], ant[-1][0]), 'nome dado em ' + ant[-1][0].strftime('%d/%m/%Y')
    if dep: return rot_fmt(dep[0][1], dep[0][0]), 'nome dado em ' + dep[0][0].strftime('%d/%m/%Y')
    if s: return 'Lote %s (hoje: %s)' % (fid, s['nome']), 'rastro que termina no lote de hoje'
    return 'Lote sem nome ' + fid, 'sem nome'

def tipo_ponta(txt):
    if txt.startswith('WhatsApp'): return 'W'
    if txt.startswith('hoje'): return 'E'
    if txt.startswith('inferida'): return 'I'
    return '?'
def confianca(tr):
    a, b = tipo_ponta(tr['entrada']), tipo_ponta(tr['saida'])
    n = sum(x in 'WE' for x in (a, b))
    return ['baixa', 'média', 'alta'][n]

# ---- dia a dia ----
ini = min(D(t['de']) for f in F.values() for t in f['trechos'])
dias = [ini + datetime.timedelta(n) for n in range((D(HOJE) - ini).days + 1)]
ativos_dia = defaultdict(list)       # dia -> [(fid, trecho)]
for fid, f in F.items():
    for tr in f['trechos']:
        a, b = D(tr['de']), D(tr['ate'])
        if b == a and tr['ate'] == HOJE: b = a + datetime.timedelta(1)
        d = a
        while d < b or (d == b and tr['ate'] == HOJE):
            if d <= D(HOJE): ativos_dia[d].append((fid, tr))
            d += datetime.timedelta(1)
            if d > D(HOJE): break

mes_pasto = defaultdict(lambda: defaultdict(lambda: dict(ua=0.0, cab=0.0, dias=0, lotes=Counter(), conf=Counter(), est=0.0)))
fora = defaultdict(lambda: defaultdict(lambda: dict(ua=0.0, cab=0.0)))
fazenda = defaultdict(lambda: dict(T=0.0, cab_T=0.0, mapa=0.0, fora=0.0, n_lotes=0.0, conhecida=0.0, dias=0, ref2026=True))
diario_lote = []   # para a planilha de estadias: UA média por trecho
ua_trecho = defaultdict(list)
for d in dias:
    T, CT, r26 = rebanho(d)
    at = ativos_dia.get(d, [])
    conhecidos, desconhecidos = [], []
    for fid, tr in at:
        s = F[fid].get('semente'); c = composicao(s, d) if s else None
        (conhecidos if c else desconhecidos).append((fid, tr, c))
    K = sum(c[0] for *_, c in conhecidos); KC = sum(c[1] for *_, c in conhecidos)
    den = max(len(desconhecidos), N_ESP - len(conhecidos), 1)
    u, uc = max(T - K, 0) / den, max(CT - KC, 0) / den
    mk = d.strftime('%Y-%m'); fz = fazenda[mk]; fz['T'] += T; fz['cab_T'] += CT; fz['dias'] += 1; fz['ref2026'] = r26
    fz['n_lotes'] += len(at); fz['conhecida'] += K
    for fid, tr, c in conhecidos + desconhecidos:
        ua, cab = (c[0], c[1]) if c else (u, uc)
        ua_trecho[(fid, tr['de'], tr['pasto'])].append((ua, cab, bool(c)))
        pm = mapa(tr['pasto'])
        if pm:
            x = mes_pasto[pm][mk]; x['ua'] += ua; x['cab'] += cab; x['lotes'][nome_em(fid, d)[0]] += 1
            x['conf'][confianca(tr)] += ua; x['est'] += 0 if c else ua; fz['mapa'] += ua
        else:
            y = fora[tr['pasto']][mk]; y['ua'] += ua; y['cab'] += cab; fz['fora'] += ua

meses = sorted(fazenda)
ndias = {m: fazenda[m]['dias'] for m in meses}
saida = dict(meses=meses, area=AREA, ua_hoje=UA_HOJE, cab_hoje=CAB_HOJE, por_pasto={}, fora_mapa={}, fazenda={})
for pm in AREA:
    saida['por_pasto'][pm] = {}
    for m in meses:
        x = mes_pasto[pm].get(m)
        if not x: saida['por_pasto'][pm][m] = dict(ua=0, cab=0, uaha=0, lotes=[], conf='', parte_estimada=0); continue
        nd = ndias[m]; ua = x['ua'] / nd
        conf = max(x['conf'], key=lambda k: x['conf'][k]) if x['conf'] else ''
        saida['por_pasto'][pm][m] = dict(ua=round(ua, 1), cab=round(x['cab'] / nd), uaha=round(ua / AREA[pm], 3),
                                         lotes=[n for n, _ in x['lotes'].most_common()], conf=conf,
                                         parte_estimada=round(x['est'] / x['ua'], 2) if x['ua'] else 0,
                                         dias_ocupado=max(x['lotes'].values()) if x['lotes'] else 0)
for p, mm in fora.items():
    saida['fora_mapa'][p] = {m: dict(ua=round(v['ua'] / ndias[m], 1), cab=round(v['cab'] / ndias[m])) for m, v in mm.items()}
for m in meses:
    fz = fazenda[m]; nd = fz['dias']
    saida['fazenda'][m] = dict(ua_total=round(fz['T'] / nd), cab_total=round(fz['cab_T'] / nd), ua_mapa=round(fz['mapa'] / nd),
                               ua_fora_mapa=round(fz['fora'] / nd), ua_lugar_incerto=round(max(fz['T'] - fz['mapa'] - fz['fora'], 0) / nd),
                               lotes_localizados=round(fz['n_lotes'] / nd, 1), ua_composicao_conhecida=round(fz['conhecida'] / nd),
                               referencia_cabecas='controle mensal 2026' if fz['ref2026'] else 'mesmo mês de 2026 (referência)')
saida['ua_trecho'] = {'|'.join(k): [round(sum(v[0] for v in vs) / len(vs), 1), round(sum(v[1] for v in vs) / len(vs)), any(v[2] for v in vs)]
                      for k, vs in ua_trecho.items()}
json.dump(saida, open('lotacao.json', 'w'), ensure_ascii=False, indent=0)

if __name__ == "__main__":
    print('UA hoje %.0f · cabeças %d · área mapa %.0f ha · lotação hoje %.2f UA/ha' % (UA_HOJE, CAB_HOJE, sum(AREA.values()), UA_HOJE / sum(AREA.values())))
    for m in meses:
        z = saida['fazenda'][m]
        print(m, 'UA', z['ua_total'], 'mapa', z['ua_mapa'], 'fora', z['ua_fora_mapa'], 'incerto', z['ua_lugar_incerto'], 'lotes', z['lotes_localizados'], 'conhecida', z['ua_composicao_conhecida'])
