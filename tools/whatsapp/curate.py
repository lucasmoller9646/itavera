"""Curadoria dos eventos extraídos do WhatsApp: corrige o parser automático e acrescenta os eventos que só se
entendem lendo a conversa (destinos sem origem, âncoras de lote, vendas, ocupação por evidência).
Saída: eventos.json (ordenado por data/hora)."""
import json
msgs = json.load(open('msgs.json'))
auto = json.load(open('moves_auto.json'))

def m(i): x = msgs[i]; return dict(idx=i, data=x['data'], hora=x['hora'][:5], autor=x['autor'].split()[0], texto=x['texto'].replace('\n', ' / '))

REMOVER = {(110, '8', '9'), (111, '32', '25'), (1814, '11', '04')}
CORRIGIR = {  # (idx, de, para) -> (de, para)
    (711, '27', '27R'): ('27R', '27'),      # "27 rreserva a 27 linpo"
    (1193, '27A', '27'): ('27', '27R'),     # "27 a 27 rreserva"
    (1288, '25D', '25A'): ('25B', '25A'),   # "25 d 25 a" (d = b)
}
ROTULO = {  # rótulo explícito do lote movido
    (110, '30', '15'): 'mes 8-9 (2023)',
    (380, '25', '24'): 'novilhas', (380, '24', '25'): 'desmama',
}
eventos = []
for mv in auto:
    k = (mv['idx'], mv['de'], mv['para'])
    if k in REMOVER: continue
    de, para = CORRIGIR.get(k, (mv['de'], mv['para']))
    ev = dict(m(mv['idx']), tipo='troca', de=de, para=para, parte=mv.get('parte', 0))
    if k in ROTULO: ev['rotulo'] = ROTULO[k]
    eventos.append(ev)

def add(i, tipo, **kw): eventos.append(dict(m(i), tipo=tipo, parte=kw.pop('parte', 0), **kw))
# destinos sem origem informada
add(111, 'destino', para='25', rotulo='descarte (32 vacas)', cab=32)
add(112, 'destino', para='27R', rotulo='mes 12 (2023)')
add(353, 'destino', para='23', rotulo='novilhas cabeceira')
add(353, 'destino', para='8', rotulo='guachera', parte=1)
add(1712, 'destino', para='14', rotulo='mes 5-6')
add(1713, 'destino', para='13', rotulo='prenhadas')
add(2046, 'destino', para='14', rotulo='vacas (volta)')
add(2046, 'destino', para='12', rotulo='vacas (volta)', parte=1)
add(300, 'destino', para='9', rotulo='carimbo 5 (2024)', parte=1, obs='"está no 3, depois vou levar ao pasto 9" (data exata não informada)')
# âncoras: um lote nomeado está num pasto nessa data
for i, p, r, f in [
    (300, '3', 'carimbo 5 (2024)', 'forte'), (585, '25', 'desmama fêmeas', 'forte'),
    (659, '12', 'mes 7-8', 'forte'), (668, '17A', 'mes 9', 'forte'), (682, '30', 'mes 3-4', 'forte'), (683, '28', 'mes 1-2', 'forte'),
    (684, '27R', 'mes 5-6', 'forte'), (695, '17A', 'mes 9', 'forte'), (695, '30', 'mes 3-4', 'forte'), (695, '27', 'mes 5-6', 'forte'),
    (948, '14', 'mes 7-8', 'forte'), (1290, '14', 'mes 1-2', 'fraca'), (1357, '30', 'mes 9-10', 'forte'), (1503, '12', 'mes 1-2', 'fraca'),
    (1539, '18B', 'mes 7-8', 'forte'), (1542, '30', 'mes 3-4', 'fraca'), (1571, '13', 'desmama', 'forte'), (1651, '30', 'mes 3-4', 'fraca'),
    (1905, '14', 'mes 7-8', 'forte'), (1905, '30', 'mes 5-6', 'forte'), (1981, '12', 'mes 9-10', 'forte'), (2027, '12', 'mes 1', 'forte'),
    (2042, '6', 'mes 3', 'forte'), (2155, '14', 'mes 1-2', 'forte'), (2155, '12', 'mes 3-4', 'forte'), (2161, '7', 'mes 5', 'forte'),
    (2278, '28', 'mes 5', 'forte'), (2537, '11', 'mes 7-8', 'forte'),
    (1009, '18A', 'PO', 'fraca'), (130, '18', 'PO', 'fraca'), (1258, '12', 'prenhadas', 'fraca'), (1739, '13', 'prenhadas', 'fraca'),
    (1698, '25', 'desmama', 'fraca'), (1906, '23', 'novilhas', 'fraca'), (1920, '23', 'novilhas', 'fraca'), (2078, '24', 'novilhas cabeceira', 'fraca'),
    (147, '13', 'descarte', 'fraca'), (260, '13', 'descarte', 'fraca'), (363, '12', 'descarte', 'fraca'),
]:
    add(i, 'ancora', pasto=p, rotulo=r, forca=f, parte=[x[0] for x in []].count(i))
# ocupação: um animal (morto/doente) num pasto mostra que o pasto estava ocupado
for i, p in [(86, '10'), (177, '2'), (291, '2'), (339, '7'), (364, '30'), (453, '29'), (612, '30'), (1409, '14'), (1484, '14'), (1492, '13'),
             (1520, '27'), (1625, '29'), (1789, '1'), (1997, '2'), (2058, '29'), (2264, '28'), (2379, '30')]:
    add(i, 'ocupado', pasto=p)
# saídas e fusões
add(2170, 'saida', rotulo='novilhas', cab=160, destino='Ypoti')
add(2056, 'fusao', rotulos=['mes 12', 'mes 11'])
add(488, 'fusao', rotulos=['abortadas', 'mes 7'])
add(1883, 'desmama', rotulo='mes 3-4')
# trocas incompletas (registradas para a planilha)
add(559, 'incompleta', obs='"Canbio de pasto de 24" — destino não informado')

eventos.sort(key=lambda e: (e['data'], e['hora'], e['idx'], e.get('parte', 0)))
json.dump(eventos, open('eventos.json', 'w'), ensure_ascii=False, indent=0)
from collections import Counter
print(Counter(e['tipo'] for e in eventos))
print('primeira troca', next(e['data'] for e in eventos if e['tipo'] == 'troca'), '· última', [e['data'] for e in eventos if e['tipo'] == 'troca'][-1])
