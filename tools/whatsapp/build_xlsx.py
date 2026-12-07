"""Planilha de entrega: lotes, transferências e lotação histórica da Itavera reconstruídos do WhatsApp."""
import json, sys, datetime, re
from collections import Counter, defaultdict
sys.path.insert(0, '.')
import lotacao as LT
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter as CL
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.worksheet.table import Table, TableStyleInfo
from openpyxl.comments import Comment

OUT = sys.argv[1] if len(sys.argv) > 1 else '../out/Itavera_historico_lotes_pastos.xlsx'
R = json.load(open('rastro.json')); L = json.load(open('lotacao.json'))
M = json.load(open('msgs.json')); EV = json.load(open('eventos.json'))
F = R['fichas']; HOJE = LT.HOJE; D = LT.D
AREA = L['area']; MESES = L['meses']
PASTOS = list(AREA)

ARIAL = 'Arial'
fH = Font(name=ARIAL, bold=True, color='FFFFFF', size=10)
fN = Font(name=ARIAL, size=10); fB = Font(name=ARIAL, size=10, bold=True)
fT = Font(name=ARIAL, size=14, bold=True, color='1E4D2B'); fS = Font(name=ARIAL, size=10, italic=True, color='5A5A5A')
fBlue = Font(name=ARIAL, size=10, color='0000FF')
fillH = PatternFill('solid', fgColor='1E4D2B'); fillSub = PatternFill('solid', fgColor='E8F0E9'); fillIn = PatternFill('solid', fgColor='FFF2CC')
thin = Side(style='thin', color='C9D3CB'); BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
WRAP = Alignment(wrap_text=True, vertical='top'); CEN = Alignment(horizontal='center', vertical='center')
FAIXAS = [('4F86E8', 'FFFFFF'), ('D93A2B', 'FFFFFF'), ('F2C230', '000000'), ('62B85C', '000000'), ('1E6B34', 'FFFFFF')]

def msg(idx):
    m = M[idx]; return m['autor'].split(' - ')[0].split()[0], (m.get('texto') or '').replace('\n', ' / ')
def dt(s): return datetime.datetime.strptime(s, '%Y-%m-%d') if s else None
def header(ws, row, cols, widths=None):
    for j, c in enumerate(cols, 1):
        x = ws.cell(row, j, c); x.font = fH; x.fill = fillH; x.alignment = Alignment(wrap_text=True, vertical='center'); x.border = BOX
    if widths:
        for j, w in enumerate(widths, 1): ws.column_dimensions[CL(j)].width = w
def put(ws, row, vals, fmt=None, font=fN):
    for j, v in enumerate(vals, 1):
        x = ws.cell(row, j, v); x.font = font; x.border = BOX
        if fmt and j in fmt: x.number_format = fmt[j]
def tabela(ws, ref, nome):
    t = Table(displayName=nome, ref=ref); t.tableStyleInfo = TableStyleInfo(name='TableStyleLight1', showRowStripes=True); ws.add_table(t)

def pmapa(c):
    if c in ('(lugar incerto)', '', None): return ''
    return LT.mapa(c) or 'fora do mapa'

wb = Workbook()
# ===================================================================== Transferências
wsT = wb.active; wsT.title = 'Transferências'
linhas = []
for fid, f in F.items():
    ts = f['trechos']
    for i, t in enumerate(ts):
        ant = ts[i - 1] if i else None
        if ant and ant['ate'] < t['de']:
            # saiu sem aviso e reapareceu depois
            linhas.append((ant['ate'], fid, ant['pasto'], '(lugar incerto)', 'Saída sem aviso', ant['saida'], None))
        e = t['entrada']
        if e.startswith('WhatsApp'):
            linhas.append((t['de'], fid, ant['pasto'] if ant and ant['ate'] == t['de'] else '(lugar incerto)', t['pasto'], 'WhatsApp', '', t.get('ev')))
        elif e.startswith('inferida'):
            de = ant['pasto'] if ant and ant['ate'] == t['de'] else '(lugar incerto)'
            como = re.search(r'\((.*)\)', e).group(1)
            exp = {'volta ao par': 'voltou ao pasto vizinho sem aviso (rodízio de dois piquetes)',
                   'reaparece perto': 'reapareceu num pasto perto de onde se perdeu',
                   'veio do vizinho': 'veio de um pasto vizinho sem aviso', 'mesmo nome': 'lote com o mesmo nome citado nesse pasto',
                   'mesmo pasto': 'continuava no mesmo pasto'}.get(como, como)
            linhas.append((t['de'], fid, de, t['pasto'], 'Inferida', exp, None))
        if i == len(ts) - 1 and t['ate'] < HOJE and t['saida'] != 'hoje (estoque do capataz)':
            linhas.append((t['ate'], fid, t['pasto'], '(lugar incerto)', 'Saída sem aviso', t['saida'], None))
linhas.sort(key=lambda x: (x[0], x[6] or 0, x[1]))
cols = ['Data', 'Lote (ficha)', 'Nome provável do lote', 'De (campo)', 'Para (campo)', 'De (mapa)', 'Para (mapa)', 'Origem', 'Detalhe', 'Autor', 'Mensagem original']
wsT['A1'] = 'Transferências de pasto: informadas no WhatsApp e inferidas'; wsT['A1'].font = fT
wsT['A2'] = ('"WhatsApp" = troca escrita no grupo. "Inferida" = troca que não foi escrita mas tem de ter acontecido para as mensagens '
             'seguintes fazerem sentido. "Saída sem aviso" = o lote deixou o pasto sem mensagem e não se sabe para onde.'); wsT['A2'].font = fS
header(wsT, 4, cols, [11, 9, 24, 9, 12, 12, 12, 15, 42, 11, 70])
r = 5
for data, fid, de, para, origem, det, idx in linhas:
    nome = LT.nome_em(fid, D(data))[0]
    autor, txt = msg(idx) if idx is not None else ('', '')
    put(wsT, r, [dt(data), fid, nome, de, para, pmapa(de), pmapa(para), origem, det, autor, txt], {1: 'dd/mm/yyyy'})
    if origem != 'WhatsApp':
        for j in range(1, 12): wsT.cell(r, j).font = Font(name=ARIAL, size=10, color='7A5A00' if origem == 'Inferida' else '9A3A2B')
    r += 1
N_T = r - 1
tabela(wsT, 'A4:K%d' % N_T, 'Transferencias'); wsT.freeze_panes = 'B5'

# ===================================================================== Estadias
wsE = wb.create_sheet('Estadias')
wsE['A1'] = 'Estadias de cada lote em cada pasto'; wsE['A1'].font = fT
wsE['A2'] = ('Confiança: alta = entrada e saída escritas no WhatsApp (ou confirmadas pelo estoque de hoje); média = uma das duas; '
             'baixa = as duas inferidas. UA e cabeças são a média da estadia (composição de hoje quando vale; senão, lote médio do rebanho).'); wsE['A2'].font = fS
cols = ['Lote (ficha)', 'Nome provável', 'Pasto (campo)', 'Pasto (mapa)', 'Área (ha)', 'Entrada', 'Saída', 'Dias', 'Como entrou', 'Como saiu',
        'Confiança', 'Cabeças (est.)', 'UA (est.)', 'UA/ha', 'Composição conhecida?']
header(wsE, 4, cols, [9, 24, 9, 12, 9, 11, 11, 7, 40, 40, 10, 10, 9, 8, 12])
r = 5
est = []
for fid, f in F.items():
    for t in f['trechos']: est.append((t['de'], fid, t))
est.sort(key=lambda x: (x[0], x[1]))
for de, fid, t in est:
    pm = LT.mapa(t['pasto'])
    k = '|'.join((fid, t['de'], t['pasto'])); ua, cab, conh = L['ua_trecho'].get(k, [0, 0, False])
    meio = D(t['de']) + (D(t['ate']) - D(t['de'])) / 2
    put(wsE, r, [fid, LT.nome_em(fid, meio)[0], t['pasto'], pm or 'fora do mapa', AREA.get(pm) if pm else None, dt(t['de']), dt(t['ate']),
                 '=G%d-F%d' % (r, r), t['entrada'], t['saida'], LT.confianca(t), cab, ua,
                 '=IF(AND(ISNUMBER(E{0}),E{0}>0),M{0}/E{0},"")'.format(r), 'sim' if conh else 'não (lote médio)'],
        {6: 'dd/mm/yyyy', 7: 'dd/mm/yyyy', 8: '0', 12: '#,##0', 13: '#,##0.0', 14: '0.00', 5: '#,##0.0'})
    r += 1
N_E = r - 1
tabela(wsE, 'A4:O%d' % N_E, 'Estadias'); wsE.freeze_panes = 'C5'

# ===================================================================== Lotação mensal
wsL = wb.create_sheet('Lotação mensal')
wsL['A1'] = 'Lotação por pasto — média de cada mês (UA/ha)'; wsL['A1'].font = fT
wsL['A2'] = ('Azul = sem animais (descansando) · vermelho < 0,7 · amarelo 0,7 a 1,0 · verde 1,0 a 1,4 · verde escuro ≥ 1,4 UA/ha. '
             'Cores iguais às do Guia da Fazenda no app. Meses antes de jul/2024 têm poucas trocas informadas (ver linha "UA localizada").'); wsL['A2'].font = fS
c0 = 3  # primeira coluna de mês
cols = ['Pasto (mapa)', 'Área (ha)'] + [datetime.date(int(m[:4]), int(m[5:]), 1).strftime('%b/%y') for m in MESES] + ['Média 12 meses', 'Média período']
header(wsL, 4, cols, [12, 9] + [6.5] * len(MESES) + [9, 9])
r = 5
for p in PASTOS:
    vals = [p, AREA[p]] + [L['por_pasto'][p][m]['uaha'] for m in MESES]
    put(wsL, r, vals, {2: '#,##0.0'})
    for j in range(c0, c0 + len(MESES)): wsL.cell(r, j).number_format = '0.00'; wsL.cell(r, j).alignment = CEN
    a12, b12 = CL(c0 + len(MESES) - 12), CL(c0 + len(MESES) - 1)
    wsL.cell(r, c0 + len(MESES), '=AVERAGE(%s%d:%s%d)' % (a12, r, b12, r)).number_format = '0.00'
    wsL.cell(r, c0 + len(MESES) + 1, '=AVERAGE(%s%d:%s%d)' % (CL(c0), r, b12, r)).number_format = '0.00'
    for j in (c0 + len(MESES), c0 + len(MESES) + 1): wsL.cell(r, j).font = fB; wsL.cell(r, j).border = BOX
    r += 1
r1, r2 = 5, r - 1
rng = '%s%d:%s%d' % (CL(c0), r1, CL(c0 + len(MESES) + 1), r2)
regras = [('=0', 0), ('<0.7', 1), ('<1', 2), ('<1.4', 3), ('>=1.4', 4)]
tl = '%s%d' % (CL(c0), r1)
for cond, k in regras:
    bg, fg = FAIXAS[k]
    wsL.conditional_formatting.add(rng, FormulaRule(formula=['AND(ISNUMBER(%s),%s%s)' % (tl, tl, cond)], stopIfTrue=True,
                                                    fill=PatternFill('solid', fgColor=bg, bgColor=bg), font=Font(name=ARIAL, color=fg)))
r += 1
lin_faz = r
put(wsL, r, ['Mapa inteiro (UA/ha)', '=SUM(B%d:B%d)' % (r1, r2)], {2: '#,##0'}, fB)
for j in range(c0, c0 + len(MESES) + 2):
    c = CL(j); x = wsL.cell(r, j, '=SUMPRODUCT($B$%d:$B$%d,%s%d:%s%d)/$B$%d' % (r1, r2, c, r1, c, r2, r)); x.number_format = '0.00'; x.font = fB; x.border = BOX
r += 1
extra = [('UA do rebanho (estimada)', 'ua_total', '#,##0'), ('Cabeças do rebanho (referência)', 'cab_total', '#,##0'),
         ('UA nos pastos do mapa', 'ua_mapa', '#,##0'), ('UA fora do mapa (17C, 19, 20) ou em arrendados', 'ua_fora_mapa', '#,##0'),
         ('UA em lugar incerto', 'ua_lugar_incerto', '#,##0'), ('Lotes localizados (média do mês)', 'lotes_localizados', '0.0')]
lin_extra = {}
for rot, k, fmt in extra:
    put(wsL, r, [rot, ''], None, fN)
    for j, m in enumerate(MESES, c0):
        x = wsL.cell(r, j, L['fazenda'][m][k]); x.number_format = fmt; x.font = fN; x.border = BOX
    lin_extra[k] = r; wsL.merge_cells(start_row=r, start_column=1, end_row=r, end_column=2); r += 1
put(wsL, r, ['% da UA localizada', ''], None, fB); wsL.merge_cells(start_row=r, start_column=1, end_row=r, end_column=2)
for j in range(c0, c0 + len(MESES)):
    c = CL(j); x = wsL.cell(r, j, '=IF({0}{1}>0,({0}{2}+{0}{3})/{0}{1},"")'.format(c, lin_extra['ua_total'], lin_extra['ua_mapa'], lin_extra['ua_fora_mapa']))
    x.number_format = '0%'; x.font = fB; x.border = BOX
lin_loc = r; r += 1
put(wsL, r, ['Cabeças: referência', ''], None, fN); wsL.merge_cells(start_row=r, start_column=1, end_row=r, end_column=2)
for j, m in enumerate(MESES, c0):
    x = wsL.cell(r, j, '2026' if L['fazenda'][m]['referencia_cabecas'].startswith('controle') else 'ref.'); x.font = fS; x.alignment = CEN
r += 2
wsL.cell(r, 1, 'Pastos 21A, 22 e 26 (arrendados para lavoura) não entram. Pesos: vaca 410 kg, macho desmamado 315, fêmea desmamada 285, novilha 330, touro 700. Como se estima a UA: UA = peso ÷ 450 kg. Lotes de hoje: composição do estoque do capataz (23/10/26) a partir de quando ela vale '
         '(lotes Mês: desde a parição de 2026, com vacas e bezerros entrando aos poucos; bezerro = 35 kg + 0,74 kg/dia; Prenhadas desde 1/8/26; '
         'demais desde 1/7/26). Outros lotes: dividem por igual o restante do rebanho (mínimo de 14 lotes). Rebanho do mês = UA de hoje × cabeças '
         'do mês ÷ 2.446 (controle mensal de 2026; antes de 2026, o mesmo mês de 2026).').font = fS
wsL.merge_cells(start_row=r, start_column=1, end_row=r + 2, end_column=20); wsL.cell(r, 1).alignment = WRAP
wsL.freeze_panes = wsL.cell(5, c0)

# ===================================================================== Ocupação mensal (quem estava)
wsO = wb.create_sheet('Ocupação mensal')
wsO['A1'] = 'Quem ocupou cada pasto em cada mês (lote mais presente · dias · confiança)'; wsO['A1'].font = fT
cols = ['Pasto (mapa)'] + [datetime.date(int(m[:4]), int(m[5:]), 1).strftime('%b/%y') for m in MESES]
header(wsO, 3, cols, [12] + [16] * len(MESES))
r = 4
fill_conf = {'alta': PatternFill('solid', fgColor='D7EBD9'), 'média': PatternFill('solid', fgColor='FFF2CC'), 'baixa': PatternFill('solid', fgColor='F8D9D5')}
for p in PASTOS:
    wsO.cell(r, 1, p).font = fB
    for j, m in enumerate(MESES, 2):
        x = L['por_pasto'][p][m]
        if x['lotes']:
            v = ' + '.join(x['lotes'][:2]) + ' · %dd · %s' % (x['dias_ocupado'], x['conf'])
            c = wsO.cell(r, j, v); c.fill = fill_conf.get(x['conf'], PatternFill())
        else:
            c = wsO.cell(r, j, '—')
        c.font = Font(name=ARIAL, size=8); c.alignment = Alignment(wrap_text=True, vertical='top'); c.border = BOX
    wsO.row_dimensions[r].height = 34; r += 1
wsO.freeze_panes = 'B4'

# ===================================================================== Lotes
wsLo = wb.create_sheet('Lotes')
wsLo['A1'] = 'Lotes rastreados (fichas)'; wsLo['A1'].font = fT
wsLo['A2'] = ('Cada ficha é um grupo de animais que andou junto. As 13 fichas com nome de hoje fecham com o estoque do capataz de 23/10/2026; '
              'as outras são lotes que existiram antes (cortes de 2024–25, descarte, guachera…) e se desfizeram ou mudaram de nome.'); wsLo['A2'].font = fS
cols = ['Lote (ficha)', 'Nome hoje', 'Pasto hoje', 'Vacas', 'Touros', 'Bezerros', 'Novilhas / desmama', 'Machos', 'Cabeças hoje',
        'Nomes que recebeu (data · nome · fonte)', 'Primeira notícia', 'Última estadia até', 'Estadias', 'Dias com lugar conhecido', 'Estadias confiança alta']
header(wsLo, 4, cols, [9, 16, 10, 8, 8, 9, 10, 8, 10, 60, 12, 12, 9, 10, 10])
r = 5
for fid, f in F.items():
    s = f.get('semente') or {}; c = s.get('comp', {})
    nomes = '; '.join('%s · %s · %s' % (D(d).strftime('%d/%m/%y'), LT.rot_fmt(rot, D(d)) if fonte != 'estoque do capataz' else rot, fonte)
                      for d, rot, fonte in f['rotulos'])
    ts = f['trechos']
    dias = sum((D(t['ate']) - D(t['de'])).days for t in ts)
    put(wsLo, r, [fid, s.get('nome', '— (não existe hoje)'), s.get('pasto', ''), (c.get('vaca', 0) + c.get('vaca_po', 0)) or None, c.get('touro') or None,
                  c.get('bezerro') or None, (c.get('novilha', 0) + c.get('novilha_desm', 0)) or None, c.get('macho') or None,
                  '=SUM(D{0}:H{0})'.format(r) if s else None, nomes, dt(ts[0]['de']) if ts else None, dt(ts[-1]['ate']) if ts else None,
                  len(ts), dias, sum(1 for t in ts if LT.confianca(t) == 'alta')], {11: 'dd/mm/yyyy', 12: 'dd/mm/yyyy'})
    wsLo.cell(r, 10).alignment = WRAP
    for j in range(4, 9):
        if wsLo.cell(r, j).value is not None: wsLo.cell(r, j).font = fBlue
    r += 1
put(wsLo, r, ['Total', '', '', '=SUM(D5:D%d)' % (r - 1), '=SUM(E5:E%d)' % (r - 1), '=SUM(F5:F%d)' % (r - 1), '=SUM(G5:G%d)' % (r - 1),
              '=SUM(H5:H%d)' % (r - 1), '=SUM(I5:I%d)' % (r - 1)], None, fB)
wsLo.cell(r + 1, 1, 'Composição de hoje (azul) = contagem do capataz de 23/10/2026; + 1 vaca pura na guachera, fora dos lotes. Vacas inclui as PO.').font = fS
wsLo.freeze_panes = 'C5'

# ===================================================================== Âncoras
wsA = wb.create_sheet('Âncoras')
wsA['A1'] = 'Conferência: mensagens que dizem onde estava um lote'; wsA['A1'].font = fT
wsA['A2'] = ('Força "forte" = mensagem diz o lote e o pasto ("Lote mes 7y8 no pasto 12"); "fraca" = só um animal visto ("vaca preñada no pasto 12"). '
             'Quando a âncora forte encontrou o pasto vazio no rastro, acrescentou-se a troca que faltava.'); wsA['A2'].font = fS
cols = ['Data', 'Pasto citado', 'Lote citado', 'Força', 'Resultado', 'Ficha(s)', 'Autor', 'Mensagem']
header(wsA, 4, cols, [11, 9, 18, 8, 60, 10, 11, 70])
r = 5
for a in R['ancoras']:
    autor, txt = msg(a['idx'])
    put(wsA, r, [dt(a['data']), a['pasto_n'], a['rotulo'], a['forca'], a['resultado'], ', '.join(a['fichas']), autor, txt], {1: 'dd/mm/yyyy'})
    r += 1
N_A = r - 1
tabela(wsA, 'A4:H%d' % N_A, 'Ancoras'); wsA.freeze_panes = 'B5'

# ===================================================================== Pastos
wsP = wb.create_sheet('Pastos')
wsP['A1'] = 'Pastos: nomes do campo × mapa (GeoPDF) e quanto aparecem no WhatsApp'; wsP['A1'].font = fT
cols = ['Pasto (mapa)', 'Área (ha)', 'Nomes usados no campo', 'Trocas informadas (entradas + saídas)', 'Última troca informada',
        'Meses ocupados (últimos 12)', 'Lotação média 12 meses (UA/ha)', 'Observação']
header(wsP, 3, cols, [12, 9, 22, 14, 14, 12, 14, 70])
trocas = [e for e in EV if e['tipo'] == 'troca']
nomes_campo = defaultdict(set); cont = Counter(); ult = {}
for e in trocas:
    for c in (LT.P if hasattr(LT, 'P') else (lambda x: x))(e['de']), e['para']:
        pass
NORM = {'2': '2A', '17': '17A', '18': '18A', '24': '24A', '25': '25A', '23': '23A'}
for e in trocas:
    for c in (e['de'], e['para']):
        cn = NORM.get(c, c); pm = LT.mapa(cn) or ({'26': 'Pasto 26', '26R': 'Pasto 26', '22': 'Pasto 22', '21A': 'Pasto 21A', '21': 'Pasto 21A'}.get(cn) or cn)
        nomes_campo[pm].add(c); cont[pm] += 1; ult[pm] = max(ult.get(pm, ''), e['data'])
OBS = {'Pasto 26X': '', 'Pasto 18': 'No campo: 18A, 18B e 18C (o mapa tem um polígono só). Confirmar se as três divisões cabem nos 82,8 ha.',
       'Pasto 27': 'No campo: 27 e "27 reserva" — tratados como as duas partes do Pasto 27 do mapa.',
       'Pasto 3': 'Só aparece em 2024 (Carimbo 5, depois levado ao 9).', 'Pasto 16': 'Última troca em abr/2025.',
       'Pasto 23A': '"23" no campo foi lido como 23A.', 'Pasto 24A': '"24" no campo foi lido como 24A.', 'Pasto 25A': '"25" no campo foi lido como 25A.',
       'Pasto 2A': '"2" no campo foi lido como 2A.', 'Pasto 17A': '"17" no campo foi lido como 17A.'}
r = 4
for p in PASTOS:
    obs = OBS.get(p, '')
    if not cont[p]: obs = 'Nunca aparece no WhatsApp (fora do rodízio? reserva?)'
    put(wsP, r, [p, AREA[p], ', '.join(sorted(nomes_campo[p])) or '—', cont[p], dt(ult.get(p)) if ult.get(p) else None,
                 '=COUNTIF(INDEX(\'Lotação mensal\'!$%s$5:$%s$%d,MATCH(A%d,\'Lotação mensal\'!$A$5:$A$%d,0),0),">0")' % (CL(c0 + len(MESES) - 12), CL(c0 + len(MESES) - 1), r2, r, r2),
                 '=INDEX(\'Lotação mensal\'!$%s$5:$%s$%d,MATCH(A%d,\'Lotação mensal\'!$A$5:$A$%d,0))' % (CL(c0 + len(MESES)), CL(c0 + len(MESES)), r2, r, r2),
                 obs], {2: '#,##0.0', 5: 'dd/mm/yyyy', 7: '0.00'})
    wsP.cell(r, 8).alignment = WRAP
    r += 1
put(wsP, r, ['Total de pastoreio', '=SUM(B4:B%d)' % (r - 1)], {2: '#,##0.0'}, fB); r += 2
wsP.cell(r, 1, 'Arrendados para lavoura (fora da lotação)').font = fB; r += 1
for p, ha in LT.AREA_ARR.items():
    put(wsP, r, [p, ha, ', '.join(sorted(nomes_campo[p])) or '—', cont[p], dt(ult.get(p)) if ult.get(p) else None, '', '', 'Arrendado para lavoura: fora da área e da lotação.'], {2: '#,##0.0', 5: 'dd/mm/yyyy'}); r += 1
r += 1
wsP.cell(r, 1, 'Pastos do campo que não existem no mapa').font = fB; r += 1
header(wsP, r, ['Pasto (campo)', '', 'Lote hoje', 'Trocas informadas', 'Última troca', '', '', 'Observação']); r += 1
for c, lote, obs in [('17C', 'PO 17C (4 vacas + 16 vacas puras)', 'Não há 17C no GeoPDF: é uma divisão do 17A/17B ou outro pasto?'),
                     ('19', 'Desmama fêmeas (124, em 19-20)', 'Não há 19 nem 20 no GeoPDF. Onde ficam? Têm área conhecida?'),
                     ('20', 'Desmama fêmeas (124, em 19-20)', 'Idem.')]:
    put(wsP, r, [c, '', lote, cont[c], dt(ult.get(c)) if ult.get(c) else None, '', '', obs], {5: 'dd/mm/yyyy'}); wsP.cell(r, 8).alignment = WRAP; r += 1
wsP.freeze_panes = 'B4'

# ===================================================================== Notas
wsN = wb.create_sheet('Notas')
wsN['A1'] = 'Outros fatos do WhatsApp que mexem nos lotes'; wsN['A1'].font = fT
header(wsN, 3, ['Data', 'Tipo', 'Autor', 'Mensagem'], [11, 34, 11, 100])
tipos = {'saida': 'Saída de animais', 'fusao': 'Junção de lotes', 'desmama': 'Desmama', 'incompleta': 'Troca sem destino informado'}
r = 4
for e in EV:
    if e['tipo'] in tipos or (e['tipo'] == 'ocupado'):
        pass
for e in sorted([e for e in EV if e['tipo'] in tipos], key=lambda e: e['data']):
    autor, txt = msg(e['idx']); put(wsN, r, [dt(e['data']), tipos[e['tipo']], autor, txt], {1: 'dd/mm/yyyy'}); r += 1
for data, tipo, txt in R['notas']:
    if tipo.startswith('animal visto') or tipo.startswith('âncora fraca'):
        put(wsN, r, [dt(data), tipo[0].upper() + tipo[1:], '', txt], {1: 'dd/mm/yyyy'}); r += 1
wsN.freeze_panes = 'A4'

# ===================================================================== Resumo (primeira aba)
ws = wb.create_sheet('Resumo', 0)
ws.column_dimensions['A'].width = 52; ws.column_dimensions['B'].width = 16; ws.column_dimensions['C'].width = 70
ws['A1'] = 'Itavera · lotes, transferências e lotação reconstruídos do WhatsApp'; ws['A1'].font = fT
ws['A2'] = 'Grupo "Estancia Itavera" (fev/2024 – 23/10/2026) + estoque do capataz de 23/10/2026 + controle mensal de 2026. Gerado em %s.' % datetime.date.today().strftime('%d/%m/%Y'); ws['A2'].font = fS
r = 4
def sec(t):
    global r
    c = ws.cell(r, 1, t); c.font = fH; c.fill = fillH
    ws.cell(r, 2).fill = fillH; ws.cell(r, 3).fill = fillH; r += 1
def kv(k, v, nota='', fmt=None):
    global r
    a = ws.cell(r, 1, k); a.font = fN; b = ws.cell(r, 2, v); b.font = fB; b.alignment = Alignment(horizontal='right')
    if fmt: b.number_format = fmt
    c = ws.cell(r, 3, nota); c.font = fS; c.alignment = WRAP
    for j in (1, 2, 3): ws.cell(r, j).border = BOX
    r += 1
sec('Números')
kv('Mensagens lidas', len(M), 'texto e mídia (fotos e áudios aparecem só como "mídia oculta")', '#,##0')
kv('Trocas de pasto escritas no WhatsApp', sum(1 for e in EV if e['tipo'] == 'troca'), 'depois da revisão manual (3 leituras automáticas descartadas, 3 corrigidas)')
kv('Linhas de troca na aba Transferências — WhatsApp', '=COUNTIF(Transferencias[Origem],"WhatsApp")', 'pode passar das trocas escritas quando uma mensagem moveu dois lotes')
kv('Trocas inferidas (não escritas, mas necessárias)', '=COUNTIF(Transferencias[Origem],"Inferida")', 'p. ex. a volta 30→29 que ninguém escreveu antes de um novo "29 a 30"')
kv('Saídas sem aviso (lote some de um pasto)', '=COUNTIF(Transferencias[Origem],"Saída sem aviso")')
kv('Parte das trocas que foi escrita', '=B7/(B7+B8)', 'estimativa: escritas ÷ (escritas + inferidas)', '0%')
kv('Lotes rastreados (fichas)', len(F), '13 fecham com o estoque de hoje; os demais se desfizeram antes')
kv('Lotes de hoje com rastro no WhatsApp', sum(1 for f in F.values() if 'semente' in f and len(f['trechos']) > 1), 'Touros (17B) e PO 17C não aparecem em nenhuma troca')
kv('Âncoras fortes que confirmaram o rastro', '=COUNTIFS(Ancoras[Força],"forte",Ancoras[Resultado],"confirmou*")')
kv('Âncoras fortes que corrigiram o rastro', '=COUNTIFS(Ancoras[Força],"forte",Ancoras[Resultado],"corrigiu*")+COUNTIFS(Ancoras[Força],"forte",Ancoras[Resultado],"lote novo*")', 'o pasto estava vazio no rastro: faltava uma troca não escrita')
kv('Estadias com confiança alta', '=COUNTIF(Estadias[Confiança],"alta")/COUNTA(Estadias[Confiança])', 'entrada e saída escritas', '0%')
kv('Lotação do mapa hoje (estimada, UA/ha)', "='Lotação mensal'!%s%d" % (CL(c0 + len(MESES) - 1), lin_faz), 'média de out/2026; ver aba Lotação mensal', '0.00')
kv('Lotação do mapa — média 12 meses (UA/ha)', "='Lotação mensal'!%s%d" % (CL(c0 + len(MESES)), lin_faz), '', '0.00')
kv('Área de pastoreio (ha)', "='Lotação mensal'!B%d" % lin_faz, '31 pastos do GeoPDF; sem 21A, 22 e 26 (arrendados para lavoura)', '#,##0')
r += 1
sec('Como foi feito')
for t in [
    'Cada troca escrita ("Canbio de pasto de 29 a 30") move o lote que está no pasto de origem para o destino.',
    'Quando a origem está vazia no rastro, a troca anterior não foi escrita: procura-se o lote que voltou sem aviso — primeiro o do par de rodízio (29↔30, 14↔15, 12↔13…), depois um que se perdeu ali perto, depois um vizinho parado há tempo. Se nenhum serve, começa uma ficha nova.',
    'Quando um lote entra num pasto ocupado, o lote que estava lá saiu antes sem aviso ("lugar incerto") até reaparecer.',
    'Lote parado mais de 90 dias sem nenhuma notícia: considera-se que saiu sem aviso 35 dias depois da última notícia (90% das estadias escritas duram até 42 dias). Se depois aparece saindo do mesmo pasto, a estadia é reaberta.',
    'Mensagens com lote e pasto ("Lote mes 7y8 no pasto 12") dão nome às fichas e corrigem a posição. O estoque do capataz de 23/10/2026 é a última âncora: dá o nome e a composição dos 13 lotes de hoje.',
    'Pastos do campo → mapa: 2=2A, 17=17A, 18A/B/C=18, 23=23A, 24=24A, 25=25A, 26R=26, 27 reserva=27. 17C, 19 e 20 não existem no GeoPDF.',
    'Pastos 21A, 22 e 26 estão arrendados para lavoura: ficam fora da área e da lotação (o 26 teve lotes em 2024; essa UA aparece como "fora do mapa ou arrendado").',
    'Pesos sem pesagem: vaca 410 kg, macho desmamado 315 kg (informados pela fazenda); fêmea desmamada 285, novilha 330, touro 700; bezerro 35 kg + 0,74 kg/dia. UA = peso ÷ 450 kg. Os lotes de hoje usam a contagem do capataz desde quando ela vale; os outros lotes dividem por igual o restante do rebanho do mês (rebanho = UA de hoje × cabeças do mês ÷ 2.446, pelo controle mensal de 2026; antes de 2026, o mesmo mês de 2026).',
]:
    c = ws.cell(r, 1, '• ' + t); c.font = fN; c.alignment = WRAP; ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=3)
    ws.row_dimensions[r].height = 14 * -(-len(t) // 150); r += 1
r += 1
sec('Para confirmar (as respostas mudam o mapa de lotação)')
for t in [
    '17C, 19 e 20 não existem no GeoPDF. Hoje estão lá o PO 17C (20 vacas) e as Desmama fêmeas (124). Onde ficam e qual a área?',
    'Pastos 5, 21B e 23B (≈ 129 ha) nunca aparecem no WhatsApp; 3 e 16 só até 2024–25. Estão fora do rodízio? (21A, 22 e 26 já estão fora: arrendados para lavoura.)',
    'Peso padrão da fêmea desmamada: usei 285 kg (só foram informados vaca 410 e macho desmamado 315). Qual usar?',
    '18A, 18B e 18C são divisões do Pasto 18 do mapa (82,8 ha)? E "27 reserva" é a segunda parte do Pasto 27?',
    'Mês 7-8 (452 cabeças) no Pasto 11 (39 ha) dá 6,8 UA/ha: o "11" do capataz é mesmo o Pasto 11 do mapa (maternidade)?',
]:
    c = ws.cell(r, 1, '• ' + t); c.font = fN; c.alignment = WRAP; ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=3)
    ws.row_dimensions[r].height = 14 * -(-len(t) // 150); r += 1
r += 1
sec('Abas')
for k, v in [('Transferências', 'todas as trocas, escritas e inferidas, com a mensagem original'), ('Estadias', 'cada lote em cada pasto: entrada, saída, dias, confiança, UA'),
             ('Lotação mensal', 'UA/ha por pasto e mês, nas cores do Guia da Fazenda; totais do rebanho e % localizada'),
             ('Ocupação mensal', 'qual lote ocupou cada pasto em cada mês'), ('Lotes', 'as fichas e os nomes que receberam'),
             ('Âncoras', 'conferência das mensagens que dizem onde estava um lote'), ('Pastos', 'nomes do campo × mapa e frequência'),
             ('Notas', 'vendas, junções, desmama e animais vistos em pastos dados como vazios')]:
    ws.cell(r, 1, k).font = fB; c = ws.cell(r, 2, v); c.font = fN; ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=3); r += 1
ws.sheet_view.showGridLines = False
for w in wb.worksheets:
    w.sheet_properties.tabColor = '1E4D2B' if w.title == 'Resumo' else None
wb.save(OUT)
print('ok', OUT, 'transferências', N_T - 4, 'estadias', N_E - 4)
