"""Aplica à base do app o estoque do capataz (lotes reais, com pasto e contagem por categoria) e o histórico de
lotação reconstruído do WhatsApp. Roda sozinho (python3 tools/aplicar_estoque.py) ou no fim do gen_base.py.

Entradas (app_itavera/dados/):
  estoque_capataz_AAAA-MM-DD.json   lotes de hoje: nome, pasto, contagem {vaca, vaca_po, touro, bezerro, novilha,
                                    femea_desmama, macho_desmama}, bez_nasc [início, fim] (idade dos bezerros), parto_meses
  historico_whatsapp.json           lotação média mensal por pasto + transferências (wa/exportar_app.py)
Saída: base_itavera.json e parts/base.js com
  lotes          os lotes do capataz (a lotação do app usa a CONTAGEM; os animais identificados servem à auditoria)
  lotes_antigos  nomes dos lotes sugeridos antes (cada animal guarda o índice em 'ls')
  hist_lotacao   histórico (corte = data do estoque)
Quem vai para cada lote (só o que a base permite dizer com segurança):
  vaca com parto em 2026 → lote 'Mês' do mês do parto (mês sem lote na contagem → Prenhadas) · vaca sem parto em 2026 → Prenhadas
  bezerro(a) nascido em 2026 → lote 'Mês' do mês de nascimento (mês sem lote na contagem → lote da mãe) · novilha da lista de prenhas → Prenhadas
  Simental PO: vaca com parto 2026 e bezerros PO 2026 → PO 17A · vaca PO sem parto 2026 → PO 17C
  touro: pela observação da lista ('mês 3 4' → Mês 3-4, 'prenha' → Prenhadas, 'PURO' → PO 17A, demais → Touros)
  desmama, novilhas, machos: ficam sem lote até a primeira auditoria (a base de 2025 tem animais que já saíram)."""
import os, sys, json, glob, re
from collections import Counter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    import sources as S
    CONTROLE = S.controle_atual()          # RFID → (lote, arquivo, linha) — listas do controle de 07/12/2026
    NO_CONTROLE = S.rfids_atual()          # RFID → 1ª planilha do controle atual em que aparece
except Exception as e:
    print('controle atual indisponível:', e); CONTROLE = {}; NO_CONTROLE = {}

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(os.path.dirname(HERE), 'app_itavera')
DADOS = os.path.join(APP, 'dados')

# nomes usados no campo (WhatsApp, folha do capataz) → polígono do GeoPDF. 17C, 19 e 20 não existem no mapa.
ALIAS = {'2': 'Pasto 2A', '17': 'Pasto 17A', '18a': 'Pasto 18', '18b': 'Pasto 18', '18c': 'Pasto 18', '21': 'Pasto 21A', '23': 'Pasto 23A',
         '24': 'Pasto 24A', '25': 'Pasto 25A', '26r': 'Pasto 26', '27r': 'Pasto 27', '27reserva': 'Pasto 27'}

# arrendados para lavoura (informado por Lucas, 24/10/2026): aparecem no mapa, fora da área e da lotação
ARRENDADOS = {'Pasto 21A', 'Pasto 22', 'Pasto 26'}

def ultimo_estoque():
    fs = sorted(glob.glob(os.path.join(DADOS, 'estoque_capataz_*.json')))
    return json.load(open(fs[-1], encoding='utf-8')) if fs else None

def lote_mes(lotes, m):
    for l in lotes:
        if m in (l.get('parto_meses') or []): return l['nome']
    return None

def aplicar(base, verbose=True):
    est = ultimo_estoque()
    if not est: return base
    antigos = base.get('lotes_antigos') or [l['nome'] for l in base['lotes']]
    lotes = []
    for l in est['lotes']:
        x = dict(nome=l['nome'], pasto=l.get('pasto', ''), cabecas=sum(l['contagem'].values()), contagem=l['contagem'],
                 data_contagem=est['data'], fonte=est['fonte'])
        for k in ('bez_nasc', 'parto_meses'):
            if l.get(k): x[k] = l[k]
        lotes.append(x)
    ix = {l['nome']: i for i, l in enumerate(lotes)}
    nomes = set(ix)
    def L(n): return ix[n] if n in ix else None
    TOURO = [(r'prenha', 'Prenhadas'), (r'puro', 'PO 17A'), (r'm[eê]s\s*1\D+2', 'Mês 1-2'), (r'm[eê]s\s*3\D+4', 'Mês 3-4'),
             (r'm[eê]s\s*(5\D+6|6\D+5)', 'Mês 5-6')]
    cont = Counter(); ao_pe = []; fora = []
    for a in base['animais']:
        old = a.pop('l', None)
        if 'ls' not in a and old is not None: a['ls'] = old
        velho = antigos[a['ls']] if a.get('ls') is not None and a['ls'] < len(antigos) else ''
        po = a.get('raca') == 'PO' or a.get('po')
        cat = a.get('cat', '')
        p26 = [p for p in a.get('partos', []) if p[0] == 2026]
        nasc = str(a.get('nasc', ''))
        destino = None
        ca = CONTROLE.get(a.get('brinco') or '') if CONTROLE else None
        a.pop('ctl', None)
        if NO_CONTROLE.get(a.get('brinco') or ''): a['ctl'] = NO_CONTROLE[a['brinco']]   # planilha do controle atual onde aparece
        bez = cat in ('Bezerro', 'Bezerra', 'Bezerro(a)')
        if ca and cat != 'Touro':
            destino = ca[0]
            if destino == 'PO':
                destino = 'PO 17A' if (cat != 'Vaca' or p26) else 'PO 17C'
        elif CONTROLE and (cat in ('Vaca', 'Novilha') or (bez and a.get('brinco') and nasc[:7] <= '2026-09')) and not a.get('ctl') and a.get('st', 'Vivo') == 'Vivo':
            destino = None                                   # não aparece em nenhuma planilha do controle atual → aguarda auditoria
            fora.append(a)
        elif CONTROLE and bez and nasc[:7] >= '2026-10' and not po:
            destino = 'AO_PE'                                # nascidos depois das listas com brinco → lote da mãe
        elif cat == 'Touro':
            obs = (a.get('obs') or '').lower(); destino = 'Touros'
            if 'lista de touros:' in obs: obs = obs.split('lista de touros:')[1]   # vale a observação da lista de touros
            for rx, n in TOURO:
                if re.search(rx, obs): destino = n; break
        elif po:
            if cat == 'Vaca': destino = 'PO 17A' if p26 else 'PO 17C'
            elif cat in ('Bezerro', 'Bezerra', 'Bezerro(a)') and nasc.startswith('2026'): destino = 'PO 17A'
        elif cat == 'Vaca':
            # pariu num mês que ainda não tem lote na contagem (depois do estoque) → continua onde estava na contagem
            destino = (lote_mes(lotes, p26[-1][1]) or 'Prenhadas') if p26 else 'Prenhadas'
        elif cat in ('Bezerro', 'Bezerra', 'Bezerro(a)') and re.match(r'2026-\d\d', nasc):
            destino = lote_mes(lotes, int(nasc[5:7])) or 'AO_PE'   # sem lote do mês → vai ao pé da mãe (resolvido abaixo)
        elif cat == 'Novilha' and velho.startswith('Vacas prenhas'):
            destino = 'Prenhadas'
        if destino == 'AO_PE': ao_pe.append(a); continue
        if destino in nomes: a['l'] = ix[destino]
        cont[destino or '(sem lote)'] += 1
    por_id = {(x.get('id') or x.get('brinco')): x for x in base['animais']}
    for a in ao_pe:
        mae = por_id.get(a.get('mae_id') or '')
        if mae is not None and mae.get('l') is not None:
            a['l'] = mae['l']; cont[lotes[mae['l']]['nome']] += 1
        else: cont['(sem lote)'] += 1
    base['lotes'] = lotes
    base['pastos_alias'] = ALIAS
    for p in base['pastos']:
        if p['nome'] in ARRENDADOS: p['arrendado'] = True
        else: p.pop('arrendado', None)
    base['lotes_antigos'] = antigos
    base['estoque'] = dict(data=est['data'], fonte=est['fonte'], cabecas=sum(l['cabecas'] for l in lotes), notas=est.get('notas', []))
    hp = os.path.join(DADOS, 'historico_whatsapp.json')
    if os.path.exists(hp): base['hist_lotacao'] = json.load(open(hp, encoding='utf-8'))
    if verbose:
        print('estoque', est['data'], '·', base['estoque']['cabecas'], 'cabeças em', len(lotes), 'lotes')
        for l in lotes: print('  %-16s pasto %-8s contagem %4d · identificados na base %4d' % (l['nome'], l['pasto'], l['cabecas'], cont[l['nome']]))
        print('  sem lote (aguardam auditoria):', cont['(sem lote)'])
        if CONTROLE: print('  controle atual: %d RFIDs nas listas · vacas/novilhas da base fora das listas: %d' % (len(CONTROLE), len(fora)))
        if 'hist_lotacao' in base: print('histórico:', len(base['hist_lotacao']['meses']), 'meses ·', len(base['hist_lotacao']['transf']), 'transferências')
    return base

def gravar(base):
    js = json.dumps(base, ensure_ascii=False, separators=(',', ':'))
    open(os.path.join(APP, 'base_itavera.json'), 'w', encoding='utf-8').write(js)
    open(os.path.join(APP, 'parts', 'base.js'), 'w', encoding='utf-8').write('window.BASE_ITAVERA=' + js + ';\n')
    print('tamanho', len(js) // 1024, 'KB')

if __name__ == '__main__':
    b = json.load(open(os.path.join(APP, 'base_itavera.json'), encoding='utf-8'))
    gravar(aplicar(b))
