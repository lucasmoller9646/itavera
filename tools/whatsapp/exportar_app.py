"""Exporta para o app (dados/historico_whatsapp.json) a lotação mensal reconstruída e a lista de transferências.
Sem textos nem autores das mensagens: o index.html é público para quem tiver o endereço."""
import json, sys, re
sys.path.insert(0, '.')
import lotacao as LT

R = json.load(open('rastro.json')); L = json.load(open('lotacao.json'))
F = R['fichas']; HOJE = LT.HOJE; D = LT.D
OUT = sys.argv[1] if len(sys.argv) > 1 else '../app_itavera/dados/historico_whatsapp.json'

meses = {}
for m in L['meses']:
    mm = {}
    for p, serie in L['por_pasto'].items():
        x = serie[m]
        if x['ua'] > 0: mm[p] = [x['ua'], x['cab'], ' + '.join(x['lotes'][:3]), x['conf']]
    for c, serie in L['fora_mapa'].items():
        x = serie.get(m)
        if x and x['ua'] > 0: mm['~' + c + (' (arrendado)' if c in ('26', '26R', '22', '21A') else '')] = [x['ua'], x['cab'], '', '']
    meses[m] = mm
faz = {m: [v['ua_total'], v['ua_mapa'], v['ua_fora_mapa'], v['ua_lugar_incerto']] for m, v in L['fazenda'].items()}

transf = []
for fid, f in F.items():
    ts = f['trechos']
    for i, t in enumerate(ts):
        ant = ts[i - 1] if i else None
        if ant and ant['ate'] < t['de']:
            transf.append([ant['ate'], fid, ant['pasto'], '', 'S'])
        if t['entrada'].startswith('WhatsApp') or t['entrada'].startswith('inferida'):
            de = ant['pasto'] if ant and ant['ate'] == t['de'] else ''
            transf.append([t['de'], fid, de, t['pasto'], 'W' if t['entrada'].startswith('WhatsApp') else 'I'])
        if i == len(ts) - 1 and t['ate'] < HOJE and not t['saida'].startswith('hoje'):
            transf.append([t['ate'], fid, t['pasto'], '', 'S'])
transf.sort()
transf = [[d, LT.nome_em(fid, D(d))[0], de, para, o] for d, fid, de, para, o in transf]

out = dict(corte=HOJE, fonte='WhatsApp "Estancia Itavera" (fev/2024–out/2026) + estoque do capataz de 23/10/2026',
           nota='Média de cada mês, reconstruída: trocas escritas no WhatsApp + trocas inferidas. Lotes sem composição conhecida = lote médio do rebanho.',
           meses=meses, fazenda=faz, transf=transf)
import os; os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(out, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print('ok', OUT, os.path.getsize(OUT), 'bytes ·', len(transf), 'transferências ·', len(meses), 'meses')
