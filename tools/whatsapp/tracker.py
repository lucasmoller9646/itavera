"""Reconstrói onde esteve cada lote da Estancia Itavera, a partir das trocas de pasto do WhatsApp (eventos.json)
e do estoque do capataz de 23/10/2026 (semente). Simulação para a frente com 'fichas' (lotes):
  - troca X→Y: a ficha que está em X vai para Y;
  - X vazio (troca anterior não informada): procura a ficha que voltou para X sem aviso — a que está em Y (rodízio
    de dois piquetes), uma que se perdeu perto de X, ou uma que está num pasto vizinho há tempo; senão nasce uma ficha;
  - Y ocupado por outra ficha: essa ficha saiu de Y sem aviso e fica 'em lugar incerto' até reaparecer;
  - ficha parada mais de 90 dias sem nenhuma notícia: considera-se que saiu sem aviso 35 dias depois da última notícia
    (90% das estadias informadas duram até 42 dias); se reaparece saindo do mesmo pasto, a estadia é reaberta;
  - âncoras ('Lote mes 7y8 no 11') dão nome à ficha que está no pasto (ou trazem para lá a ficha que falta);
  - no fim, o estoque do capataz (23/10/26) é a última âncora e dá o nome de cada lote de hoje.
Saída: rastro.json."""
import json, re, datetime
from collections import defaultdict, Counter
from itertools import groupby

ev = json.load(open('eventos.json'))
NORM = {'2': '2A', '17': '17A', '18': '18A', '24': '24A', '25': '25A', '23': '23A'}
def P(x): return NORM.get(x, x)

HOJE = '2026-10-23'
SEMENTE = [
    dict(pasto='2B', nome='Prenhadas', comp={'vaca': 310, 'touro': 5}),
    dict(pasto='6', nome='Mês 10', comp={'vaca': 89, 'bezerro': 86}, coorte=(10,)),
    dict(pasto='8', nome='Mês 9', comp={'vaca': 65, 'bezerro': 63}, coorte=(9,)),
    dict(pasto='11', nome='Mês 7-8', comp={'vaca': 232, 'bezerro': 220}, coorte=(7, 8)),
    dict(pasto='13', nome='Mês 3-4', comp={'vaca': 89, 'touro': 7, 'bezerro': 89}, coorte=(3, 4)),
    dict(pasto='17A', nome='PO 17A', comp={'vaca_po': 43, 'touro': 1, 'bezerro': 32}),
    dict(pasto='17B', nome='Touros', comp={'touro': 23}),
    dict(pasto='17C', nome='PO 17C', comp={'vaca': 4, 'vaca_po': 16}),
    dict(pasto='19', nome='Desmama fêmeas', comp={'novilha_desm': 124}),
    dict(pasto='24A', nome='Machos', comp={'macho': 224}),
    dict(pasto='25A', nome='Fêmeas', comp={'novilha': 198}),
    dict(pasto='27', nome='Mês 5-6', comp={'vaca': 144, 'touro': 9, 'bezerro': 136}, coorte=(5, 6)),
    dict(pasto='30', nome='Mês 1-2', comp={'vaca': 117, 'touro': 6, 'bezerro': 113}, coorte=(1, 2)),
]
MAXSEM, SAIDA_TIPICA = 90, 35

def dnum(d): return datetime.date.fromisoformat(d).toordinal()
def dstr(n): return datetime.date.fromordinal(int(n)).isoformat()

VIZ = defaultdict(Counter)
for e in ev:
    if e['tipo'] == 'troca':
        a, b = P(e['de']), P(e['para']); VIZ[a][b] += 1; VIZ[b][a] += 1
VIZ['19']['20'] += 3; VIZ['20']['19'] += 3

def fam(r):
    r = (r or '').lower()
    for k, v in [('prenh', 'prenhadas'), ('po', 'po'), ('touro', 'touros'), ('desmama f', 'desmama'), ('desmama', 'desmama'),
                 ('fêmea', 'novilhas'), ('novilh', 'novilhas'), ('macho', 'machos'), ('descarte', 'descarte'), ('guach', 'guachera'),
                 ('carimbo', 'carimbo')]:
        if k in r: return v
    m = re.search(r'm[eê]s\s*(\d+)', r)
    return 'mes' + m.group(1) if m else r

fichas, occ, limbo = {}, defaultdict(set), {}
diag, notas, inferidos, anc_log = Counter(), [], [], []
seq = [0]

def nova(pasto, data, motivo, rotulo=None):
    seq[0] += 1; fid = 'L%02d' % seq[0]
    fichas[fid] = dict(id=fid, pos=pasto, desde=data, entrada='primeira notícia (' + motivo + ')', trechos=[], rotulos=[],
                       criada=data, motivo=motivo, ult=data)
    if rotulo: fichas[fid]['rotulos'].append((data, rotulo, motivo))
    occ[pasto].add(fid); diag['fichas_novas'] += 1
    return fid

def fechar(fid, ate, saida):
    f = fichas[fid]
    if f['pos'] is not None:
        f['trechos'].append(dict(pasto=f['pos'], de=f['desde'], ate=ate, entrada=f['entrada'], saida=saida, ev=f.get('ev')))

def mover(fid, para, data, fonte, saida=None, ev=None):
    f = fichas[fid]
    if f['pos'] is not None: occ[f['pos']].discard(fid)
    fechar(fid, data, saida or fonte)
    f.update(pos=para, desde=data, entrada=fonte, ev=ev)
    occ[para].add(fid); limbo.pop(fid, None)

def perder(fid, data, motivo):
    f = fichas[fid]; occ[f['pos']].discard(fid); fechar(fid, data, motivo)
    limbo[fid] = (f['pos'], data, motivo); f.update(pos=None, desde=data); diag['perdas: ' + motivo] += 1

def reabrir(fid):
    """a ficha dada como 'saiu sem aviso' reaparece no mesmo pasto: na verdade ficou lá"""
    f = fichas[fid]; t = f['trechos'].pop(); limbo.pop(fid, None)
    f.update(pos=t['pasto'], desde=t['de'], entrada=t['entrada'], ev=t.get('ev')); occ[t['pasto']].add(fid); diag['estadias reabertas'] += 1

def noticia(fid, data): fichas[fid]['ult'] = max(fichas[fid]['ult'], data)

def caducar(data):
    for fid in sorted(fichas):
        f = fichas[fid]
        if f['pos'] is not None and dnum(data) - dnum(f['ult']) > MAXSEM:
            perder(fid, dstr(dnum(f['ult']) + SAIDA_TIPICA), 'sem notícia por mais de %d dias' % MAXSEM)

def candidato(X, Y, data, rotulo=None):
    """ficha que provavelmente estava em X sem aviso → (fid, como)"""
    if rotulo:
        for fid, f in fichas.items():
            if 'semente' not in f and f['rotulos'] and fam(f['rotulos'][-1][1]) == fam(rotulo) and f['pos'] != X:
                return fid, 'mesmo nome'
    livre = lambda i: 'semente' not in fichas[i]
    for fid, (ult, quando, _) in limbo.items():
        if ult == X and livre(fid): return fid, 'mesmo pasto'
    if Y is not None and [i for i in occ[Y] if livre(i)]:
        return sorted([i for i in occ[Y] if livre(i)], key=lambda i: fichas[i]['desde'])[0], 'volta ao par'
    best = None
    for fid, (ult, quando, _) in limbo.items():
        w = VIZ[X][ult]
        if w > 0 and livre(fid) and (best is None or w > best[0]): best = (w, fid)
    if best: return best[1], 'reaparece perto'
    best = None
    for Z, w in VIZ[X].items():
        if Z == Y: continue
        for fid in occ[Z]:
            if not livre(fid): continue
            idade = dnum(data) - dnum(fichas[fid]['desde'])
            sc = w * 10 + min(idade, 60) / 6
            if idade >= 3 and (best is None or sc > best[0]): best = (sc, fid)
    if best and best[0] >= 25: return best[1], 'veio do vizinho'
    return None, None

def trazer(fid, X, data, como, porque):
    """leva a ficha para X antes de 'data' (movimento não informado)"""
    f = fichas[fid]
    if f['pos'] == X: return
    if como == 'mesmo pasto' and fid in limbo:
        reabrir(fid); return
    quando = dstr((dnum(f['desde']) + dnum(data)) // 2) if f['pos'] is not None else dstr(max(dnum(f['desde']), dnum(data) - 15))
    if quando < f['desde']: quando = f['desde']
    de = f['pos']
    mover(fid, X, quando, 'inferida (' + como + ')', saida='inferida (' + como + ')')
    inferidos.append(dict(data=quando, ficha=fid, de=de or '(lugar incerto)', para=X, como=como, porque=porque))
    diag['inferidas: ' + como] += 1

def nomear(fid, data, rotulo, fonte):
    fichas[fid]['rotulos'].append((data, rotulo, fonte)); noticia(fid, data)

eventos = sorted(ev, key=lambda e: (e['data'], e['hora'], e['idx'], e.get('parte', 0)))
for (data, hora, idx), grupo in groupby(eventos, key=lambda e: (e['data'], e['hora'], e['idx'])):
    grupo = list(grupo)
    caducar(data)
    planos = []
    for e in grupo:
        t = e['tipo']
        if t == 'troca':
            X, Y = P(e['de']), P(e['para'])
            mov = sorted(occ[X])
            if e.get('rotulo') and len(mov) > 1:
                mov = [i for i in mov if fichas[i]['rotulos'] and fam(fichas[i]['rotulos'][-1][1]) == fam(e['rotulo'])] or mov
            if not mov:
                fid, como = candidato(X, Y, data, e.get('rotulo'))
                if fid is None: fid = nova(X, data, 'primeira troca informada')
                else: trazer(fid, X, data, como, e['texto'])
                mov = [fid]
            planos.append((mov, X, Y, e))
        elif t == 'destino':
            Y = P(e['para']); fid, como = candidato(Y, None, data, e['rotulo'])
            if fid is None: fid = nova(Y, data, 'destino informado', e['rotulo']); diag['destino: lote novo'] += 1
            else: planos.append(([fid], fichas[fid]['pos'], Y, e))
            nomear(fid, data, e['rotulo'], 'mensagem')
        elif t == 'ancora':
            X = P(e['pasto']); ocup = sorted(occ[X])
            if ocup:
                for fid in ocup: nomear(fid, data, e['rotulo'], 'âncora ' + e['forca'])
                diag['âncora confirmou pasto ocupado (' + e['forca'] + ')'] += 1
                anc_log.append(dict(e, pasto_n=X, resultado='confirmou: o rastro já tinha um lote no pasto', fichas=ocup))
            elif e['forca'] == 'forte':
                fid, como = candidato(X, None, data, e['rotulo'])
                if fid is None:
                    fid = nova(X, data, 'âncora', e['rotulo']); diag['âncora: lote novo'] += 1
                    anc_log.append(dict(e, pasto_n=X, resultado='lote novo: não havia lote rastreado que pudesse estar lá', fichas=[fid]))
                else:
                    trazer(fid, X, data, como, e['texto']); diag['âncora corrigiu a posição'] += 1
                    anc_log.append(dict(e, pasto_n=X, resultado='corrigiu: o rastro dava o pasto vazio; troca não informada acrescentada (' + como + ')', fichas=[fid]))
                nomear(fid, data, e['rotulo'], 'âncora forte')
            else:
                diag['âncora fraca em pasto dado como vazio'] += 1; notas.append((data, 'âncora fraca em pasto que a reconstrução dá como vazio', e['texto']))
                anc_log.append(dict(e, pasto_n=X, resultado='não confere: o rastro dá o pasto vazio (citação fraca, não usada)', fichas=[]))
        elif t == 'ocupado':
            X = P(e['pasto'])
            if occ[X]:
                for fid in occ[X]: noticia(fid, data)
                diag['animal visto em pasto ocupado'] += 1
            else:
                diag['animal visto em pasto dado como vazio'] += 1
                notas.append((data, 'animal visto num pasto que a reconstrução dá como vazio', e['texto']))
        elif t in ('saida', 'fusao', 'desmama', 'incompleta'):
            notas.append((data, t, e['texto']))
    moventes = set(i for mv, *_ in planos for i in mv)
    for mv, X, Y, e in planos:
        for outro in sorted(occ[Y] - moventes):
            perder(outro, data, 'outro lote entrou no pasto')
        for fid in mv:
            mover(fid, Y, data, 'WhatsApp %s %s: %s' % (e['data'], e['hora'], e['texto'][:70]), ev=e['idx'])
            noticia(fid, data)

# ---- fechamento com o estoque do capataz (23/10/2026) ----
for s in SEMENTE:
    P0 = s['pasto']; ocup = sorted(occ[P0])
    if ocup:
        fid = sorted(ocup, key=lambda i: fichas[i]['ult'])[-1]
        diag['estoque: lote já estava no pasto'] += 1
    else:
        fid, como = candidato(P0, None, HOJE, None)
        if fid is None:
            fid = nova(P0, HOJE, 'estoque do capataz'); diag['estoque: lote sem rastro no WhatsApp'] += 1
        else:
            trazer(fid, P0, HOJE, como, 'estoque do capataz 23/10/2026'); diag['estoque: lote trazido (inferido)'] += 1
    nomear(fid, HOJE, s['nome'], 'estoque do capataz'); fichas[fid]['semente'] = s
# fichas que não fecham com o estoque: a última estadia termina em lugar incerto
for fid, f in sorted(fichas.items()):
    if f['pos'] is not None and 'semente' not in f:
        quando = dstr(min(dnum(HOJE), dnum(f['ult']) + SAIDA_TIPICA))
        if quando < f['desde']: quando = f['desde']
        perder(fid, quando, 'não aparece no estoque de hoje')
for fid, f in fichas.items():
    if f['pos'] is not None: fechar(fid, HOJE, 'hoje (estoque do capataz)')
# a primeira estadia conhecida de cada lote começou antes da primeira notícia: assume-se a estadia típica (21 dias)
for fid, f in fichas.items():
    t = f['trechos'][0]
    if t['entrada'].startswith('primeira notícia') and 'estoque' not in t['entrada']:
        t['de'] = max('2024-02-01', dstr(dnum(t['de']) - 21)); t['entrada'] = 'antes da primeira notícia (estadia típica de 21 dias)'

json.dump(dict(fichas=fichas, notas=notas, diag=diag, limbo=limbo, inferidos=inferidos, ancoras=anc_log), open('rastro.json', 'w'),
          ensure_ascii=False, indent=0, default=list)
for k, v in sorted(diag.items()): print('%4d  %s' % (v, k))
print('fichas', len(fichas))
for fid, f in fichas.items():
    print(fid, f.get('semente', {}).get('nome', '—'), '· de', f['criada'], '· trechos', len(f['trechos']),
          '· nomes', sorted(set(fam(r[1]) for r in f['rotulos'])), '· fim', f['trechos'][-1]['ate'] if f['trechos'] else '', f['pos'])
