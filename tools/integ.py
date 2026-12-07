"""Integração: nascimentos (folhas) + cadastros de vacas + animais com RFID + pesagens + conciliação."""
import sys, os, re, datetime
from collections import defaultdict, Counter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import parse, sources as S

ANO_COL = {i: 2006 + i for i in range(3, 20)}   # coluna 19 do cadastro (índice 16 de `anos`) = 2025 (confirmado: 780/812 partos de 2025 batem); anteriores = um ano por coluna recuando (provável)

def nums_of(s):
    return [int(x) for x in re.findall(r'\d+', s or '')]

def run():
    B, E, N = parse.load(); parse.enrich(B)
    for b in B:
        b['rebanho'] = 'PO' if b['raca'] == 'Simental PO' else 'Comercial'
        b['chave'] = '' if b['vaca_num'] is None else (f"PO-{b['vaca_num']}" if b['rebanho'] == 'PO' else str(b['vaca_num']))
        b['anomes'] = f"{b['ano']}-{b['mes_ref']:02d}"
    bid = {b['id']: b for b in B}
    M = S.master(); AL = S.alltec(); POV, _ = S.po_femeas(); NT = S.novilha_touro(); PR = S.prenhas(); DE = S.descarte(); PA = S.paricao(); CP = S.compra39()
    AN = S.animais()

    # ================= VACAS =================
    vacas = {}   # chave interna = RFID (ou 'SEM-RFID:<fonte>:<n>')
    def vk(rfid, rebanho, num, fonte, linha):
        return rfid if rfid else f'SEM-RFID:{fonte}:{linha}'
    def get(rfid, rebanho, num, fonte, linha):
        k = vk(rfid, rebanho, num, fonte, linha)
        if k not in vacas:
            vacas[k] = dict(rfid=rfid, rebanho=rebanho, nums=Counter(), fontes=[], origem='', num_anterior='', hist={}, data_brinco='', raca_reg='',
                            peso='', obs=[], prenhe='', descarte='', novilha_touro='', paricao=[], categoria='Vaca')
        return vacas[k]
    for m in M:
        v = get(m['rfid'], 'Comercial', m['vaca'], 'cadastro', m['linha'])
        v['nums'][m['vaca_raw']] += 1; v['fontes'].append(f"Cadastro Itaverá l.{m['linha']}")
        v['origem'] = m['origem'] if not re.fullmatch(r'\d+', m['origem']) else ''
        if re.fullmatch(r'\d+', m['origem']): v['num_anterior'] = m['origem']
        for i, a in enumerate(m['anos']):
            col = i + 3
            if not a: continue
            if col == 3:
                v['num_anterior'] = v['num_anterior'] or a
            elif col == 4:
                v['origem'] = (v['origem'] + ' / ' + a).strip(' /')
            else:
                v['hist'][ANO_COL[col]] = a
        if '46 falta' in m['vaca_raw']: v['obs'].append('cadastro: "46 falta"')
    for a in AL:
        if not a['rfid'] and not a['vaca_raw']: continue
        v = get(a['rfid'], 'Comercial', a['vaca'], 'alltec', a['linha'])
        v['nums'][a['vaca_raw']] += 1; v['fontes'].append(f"Brincagem Alltec l.{a['linha']}")
        v['data_brinco'] = a['data']; v['raca_reg'] = a['raca']
        if a['obs']: v['obs'].append(f"brincagem: {a['obs']}")
        if a['num_anterior']: v['num_anterior'] = v['num_anterior'] or a['num_anterior']
    for p in POV:
        v = get(p['rfid'], 'PO', p['vaca'], 'po', p['linha'])
        v['rebanho'] = 'PO'; v['nums'][p['vaca_raw']] += 1; v['fontes'].append(f"Fêmeas Simental PO l.{p['linha']}")
        v['peso'] = p['peso'] if p['peso'] is not None else ''
        if p['peso_raw']: v['obs'].append(f"lista PO: {p['peso_raw']}")
        if p['obs']: v['obs'].append(f"lista PO: {p['obs']}")
    for p in S.po_atual()[0]:
        v = get(p['rfid'], 'PO', p['vaca'], 'po26', p['linha'])
        v['rebanho'] = 'PO'; v['nums'][p['vaca_raw']] += 1; v['fontes'].append(f"Vacas Simental (controle 07/12/2026) l.{p['linha']}")
        if p['obs']: v['obs'].append(f"lista PO dez/26: {p['obs']}")
    for n in NT:
        v = get(n['rfid'], 'Comercial', n['vaca'], 'novtouro', n['linha'])
        v['nums'][n['vaca_raw']] += 1; v['fontes'].append(f"Novilha Nelore com touro l.{n['linha']}"); v['novilha_touro'] = 'Sim'
        v['categoria'] = 'Novilha'
        if n['obs']: v['obs'].append(f"novilha c/ touro: {n['obs']}")
    for p in PR:
        v = get(p['rfid'], 'Comercial', p['vaca'], 'prenhas', p['linha'])
        v['nums'][p['vaca_raw']] += 1; v['fontes'].append(f"Vacas prenhas l.{p['linha']}")
        v['prenhe'] = p['info'] or 'Sim'
        if p['info'] == 'novilha': v['categoria'] = 'Novilha'
        if p['obs']: v['obs'].append(f"prenhas: {p['obs']}")
    for c in CP:
        v = get(c['rfid'], 'Comercial', c['vaca'], 'compra39', c['linha'])
        v['nums'][c['vaca_raw']] += 1; v['fontes'].append(f"Vaca prenha compra 39 l.{c['linha']}")
        v['origem'] = v['origem'] or 'Compra (lote de 39 vacas prenhas, controle de 07/12/2026)'; v['prenhe'] = v['prenhe'] or 'Sim (compra)'
        if c['obs']: v['obs'].append(f"compra 39: {c['obs']}")
    for d in DE:
        v = get(d['rfid'], 'Comercial', d['vaca'], 'descarte', d['linha'])
        v['nums'][d['vaca_raw']] += 1; v['fontes'].append(f"Vaca descarte l.{d['linha']}"); v['descarte'] = d['motivo'] or 'Sim'
    for p in PA:
        v = get(p['rfid'], 'Comercial', p['vaca'], 'paricao', p['linha'])
        v['nums'][p['vaca_raw']] += 1
        per = (f"{p['mes_exato']}/{p['ano']}" if p.get('mes_exato') else '/'.join(str(x) for x in p['meses']) + f"/{p['ano']}")
        v['paricao'].append(per); v['fontes'].append(f"{p['arquivo']} l.{p['linha']}")
        if p.get('obs'): v['obs'].append(f"{p['arquivo'].replace('.xlsx','').replace('.xls','')}: {p['obs']}")
        if p.get('parto_anterior'): v['obs'].append(f"lista set/26: parto anterior {p['parto_anterior']}")
    # número principal e conflitos
    for k, v in vacas.items():
        normal = Counter()
        for raw, c in v['nums'].items():
            n = S.norm_num(re.sub(r'\s*\?\s*$', '', raw)) if raw else None
            if n is None and raw: n = S.norm_num(re.sub(r'\D.*$', '', raw))
            if n is not None: normal[n] += c
        v['num'] = normal.most_common(1)[0][0] if normal else None
        v['num_conflito'] = sorted(normal) if len(normal) > 1 else []
        v['chave'] = '' if v['num'] is None else (f"PO-{v['num']}" if v['rebanho'] == 'PO' else str(v['num']))
    # brinco reposto: o controle atual (07/12/2026) traz para a vaca um RFID que não está em nenhum cadastro, e o nº dela bate com
    # uma única vaca do cadastro mestre/brincagem → é a mesma vaca com brinco novo (fica o id antigo; o brinco passa a ser o novo)
    CA = S.controle_atual()
    def so_atual(v): return v['rfid'] in CA and not any(f.startswith(('Cadastro', 'Brincagem', 'Fêmeas Simental PO')) for f in v['fontes'])
    pc = defaultdict(list)
    for k, v in vacas.items():
        if v['chave']: pc[v['chave']].append(k)
    for ch, ks in pc.items():
        if len(ks) != 2: continue
        novos = [k for k in ks if so_atual(vacas[k])]; cad = [k for k in ks if vacas[k]['rfid'] not in CA]
        if len(novos) == 1 and len(cad) == 1 and novos[0] != cad[0] and vacas[cad[0]]['rfid'] not in CA:
            n, c = vacas[novos[0]], vacas[cad[0]]
            c['brinco_ant'] = c['rfid']; c['rfid'] = n['rfid']
            c['obs'].append(f"brinco reposto: o controle de 07/12/2026 traz o RFID {n['rfid']} (antes {c['brinco_ant']})")
            c['fontes'] += n['fontes']; c['paricao'] += n['paricao']; c['obs'] += n['obs']; c['prenhe'] = c['prenhe'] or n['prenhe']
            for kk, cc in n['nums'].items(): c['nums'][kk] += cc
            del vacas[novos[0]]
    # mesmo nº em mais de um RFID (dentro do mesmo rebanho)
    por_chave = defaultdict(list)
    for k, v in vacas.items():
        if v['chave']: por_chave[v['chave']].append(k)

    # ================= ligação nascimento -> vaca =================
    for b in B:
        ks = por_chave.get(b['chave'], []) if b['chave'] else []
        b['vaca_rfid'] = vacas[ks[0]]['rfid'] if len(ks) == 1 else ''
        b['vaca_rfid_obs'] = (f'{len(ks)} vacas com o nº {b["chave"]} nos cadastros' if len(ks) > 1 else ('' if ks or not b['chave'] else 'vaca não encontrada nos cadastros'))
        b['vaca_cad'] = ks
    # partos da base por vaca
    for k, v in vacas.items():
        v['partos'] = sorted([b for b in B if k in b['vaca_cad'] and not b['status'].startswith('Anulado')], key=lambda b: (b['ano'], b['num']))

    # ================= evidência por nascimento =================
    lists = defaultdict(set); covered = set()
    for p in PA:
        for mo in p['meses']:
            lists[(p['ano'], mo)].add(p['vaca']); covered.add((p['ano'], mo))
    prenhas_nums = {p['vaca'] for p in PR} | {c['vaca'] for c in CP}
    mby = defaultdict(list)
    for m in M:
        if m['vaca'] is not None: mby[m['vaca']].append(m)
    existe = {v['num'] for v in vacas.values() if v['num'] is not None and v['rebanho'] == 'Comercial'}
    existe_po = {v['num'] for v in vacas.values() if v['num'] is not None and v['rebanho'] == 'PO'}
    for b in B:
        ev, ok = [], None
        n = b['vaca_num']
        if b['rebanho'] == 'PO' or n is None or b['status'].startswith('Anulado'):
            if b['rebanho'] == 'PO' and n is not None:
                ok = n in existe_po
                ev.append(f'vaca PO {n} {"consta" if ok else "não consta"} na lista de fêmeas Simental PO')
            b['ev'] = '; '.join(ev); b['ev_ok'] = ok; continue
        if b['ano'] == 2025:
            if n in mby:
                ms = sum((nums_of(m['anos'][16]) for m in mby[n]), [])
                raw = ' / '.join(m['anos'][16] or '—' for m in mby[n])
                if b['mes_ref'] in ms: ok = True; ev.append(f'cadastro: parto 2025 no mês "{raw}" ✔')
                elif any(abs(b['mes_ref'] - x) == 1 for x in ms): ok = True; ev.append(f'cadastro: parto 2025 no mês "{raw}" (±1 mês)')
                else: ok = False; ev.append(f'cadastro: parto 2025 = "{raw}" ✘')
            else:
                ev.append('vaca fora do cadastro mestre' + (' (mas foi brincada em ago/25)' if n in existe else ''))
        if (b['ano'], b['mes_ref']) in covered:
            inl = n in lists[(b['ano'], b['mes_ref'])]
            near = any(n in lists[(b['ano'], b['mes_ref'] + d)] for d in (-1, 1))
            ev.append(f'lista de parição {b["mes_ref"]}/{b["ano"]}: ' + ('consta ✔' if inl else ('consta no período vizinho' if near else 'não consta ✘')))
            ok = (ok is not False and (inl or near)) if ok is not None else (inl or near)
        elif b['ano'] == 2026 and b['mes_ref'] >= 10:
            inp = n in prenhas_nums
            in10 = n in lists.get((2026, 10), set())
            ev.append('lista de prenhas: ' + ('consta ✔' if inp else ('não consta; está na lista do lote Mês 10' if in10 else 'não consta')))
            inp = inp or in10
            ok = inp if ok is None else ok
        if n not in existe and b['ano'] == 2026:
            ev.append('vaca não encontrada em nenhum cadastro')
        b['ev'] = '; '.join(ev); b['ev_ok'] = ok
        # leitura incerta confirmada pela fonte independente
        if ok and b['vaca_status'] == 'INCERTA':
            b['vaca_status'] = 'OK (confirmada por cruzamento)'

    # ================= animais com RFID =================
    def link_calf(a):
        raw = a['num_bezerro']
        if not raw or a['arquivo'] in ('touro simental.xlsx', 'SIMENTAL MACHO SEPARADO.xlsx'): return [], ''
        cands = nums_of(raw)
        if a['arquivo'] in ('mes 3 e 4.xls', 'mes 5 e 6.xlsx', 'mes 7 e 8.xlsx', 'mes 9.xlsx'):
            years = [2026]
        else:
            years = [2025, 2026]
        opts = []
        for y in years:
            for c in cands:
                b = bid.get(f'{y}-{c:04d}')
                if not b: continue
                score = 0
                if a['sexo'] and b['sexo_n'] == a['sexo']: score += 2
                if 'PO' in a['categoria'] or a['raca_obs'] == 'Simental PO':
                    score += 2 if b['raca'] == 'Simental PO' else -3
                if a.get('mes_bez') and b['mes_ref'] == a['mes_bez']: score += 1
                if a['nasc_meses'] and b['mes_ref'] in a['nasc_meses'] and (a['nasc_ano'] in (None, b['ano'])): score += 1
                opts.append((score, b['id']))
        if not opts: return [], 'nº de bezerro não encontrado na base'
        opts.sort(reverse=True)
        best = [o for o in opts if o[0] == opts[0][0]]
        if len(best) == 1 and best[0][0] >= 2: return [best[0][1]], ''
        if len(best) == 1 and best[0][0] < 0:   # nº existe, mas raça/sexo não batem (ex.: macho PO de 2025 × bezerro Nelore de 2026)
            return [], 'nº de bezerro não bate com o nascimento ' + best[0][1] + ' (raça/sexo diferentes)'
        return [o[1] for o in best], 'ligação ambígua: ' + ', '.join(o[1] for o in best)
    for a in AN:
        a['link'], a['link_obs'] = link_calf(a)
        a['nasc_id'] = a['link'][0] if len(a['link']) == 1 else ''
        a['checks'] = []
        if a['nasc_id']:
            b = bid[a['nasc_id']]
            if a['sexo'] and b['sexo_n'] != a['sexo']: a['checks'].append(f'sexo diverge (lista {a["sexo"]} × folha {b["sexo_n"]})')
            if a.get('mes_bez') and a['mes_bez'] != b['mes_ref']: a['checks'].append(f'mês diverge (lista {a["mes_bez"]} × folha {b["mes_ref"]})')
            if a['raca_obs'].lower().startswith(('ne', 'nel')) and b['raca'] != 'Nelore PO': a['checks'].append(f'raça: lista "{a["raca_obs"]}" × folha {b["raca"]}')
            if a['raca_obs'].lower().startswith('sim') and b['raca'] == 'Nelore PO': a['checks'].append(f'raça: lista "{a["raca_obs"]}" × folha Nelore')
            if b['raca'] == 'Nelore PO' and a['arquivo'] in ('mes 3 e 4.xls', 'mes 5 e 6.xlsx', 'mes 7 e 8.xlsx') and not a['raca_obs']:
                a['checks'].append('folha anota Nelore; lista sem anotação de raça')
    # agrupa por RFID
    animais = defaultdict(list)
    for a in AN:
        if a['categoria'] == 'Nota': continue
        key = a['rfid'] or f"SEM-RFID:{a['arquivo']}:{a['linha']}"
        animais[key].append(a)
    # bezerros ligados por RFID (para a aba Nascimentos)
    rfid_by_birth = defaultdict(list)
    for key, ap in animais.items():
        for a in ap:
            if a['nasc_id']: rfid_by_birth[a['nasc_id']].append((key, a))

    # ================= pesagens =================
    pes = []
    for a in AN:
        for lab, val in a['pesos']:
            n = S.norm_num(val)
            if n is None:
                if val: pes.append(dict(rfid=a['rfid'], arquivo=a['arquivo'], linha=a['linha'], pesagem=lab, peso=None, obs=val, categoria=a['categoria'], nasc=a['nasc_txt']))
                continue
            pes.append(dict(rfid=a['rfid'], arquivo=a['arquivo'], linha=a['linha'], pesagem=lab, peso=n, obs='', categoria=a['categoria'], nasc=a['nasc_txt']))
    for p in POV:
        if p['peso'] is not None:
            pes.append(dict(rfid=p['rfid'], arquivo=p['arquivo'], linha=p['linha'], pesagem='Peso (lista fêmeas PO)', peso=p['peso'], obs=p['obs'], categoria=f'Vaca PO {p["vaca_raw"]}', nasc=''))

    return dict(B=B, E=E, N=N, bid=bid, M=M, AL=AL, POV=POV, NT=NT, PR=PR, DE=DE, PA=PA, CP=CP, AN=AN, vacas=vacas, por_chave=por_chave,
                animais=animais, rfid_by_birth=rfid_by_birth, CA=CA, pes=pes, lists=lists, covered=covered, mby=mby)

if __name__ == '__main__':
    R = run()
    B = R['B']
    print('vacas', len(R['vacas']), Counter(v['rebanho'] for v in R['vacas'].values()))
    print('sem rfid', sum(1 for k in R['vacas'] if k.startswith('SEM')))
    print('conflito nº', [(v['rfid'], dict(v['nums'])) for v in R['vacas'].values() if v['num_conflito']])
    print('chave duplicada', {k: len(v) for k, v in R['por_chave'].items() if len(v) > 1})
    print('ev', Counter(b['ev_ok'] for b in B))
    print('status vaca', Counter(b['vaca_status'] for b in B))
    print('animais', len(R['animais']), 'ligados', sum(1 for ap in R['animais'].values() if any(a['nasc_id'] for a in ap)))
    print('checks', [(a['arquivo'], a['linha'], a['nasc_id'], a['checks']) for a in R['AN'] if a['checks']])
    print('ambíguos', [(a['arquivo'], a['linha'], a['num_bezerro'], a['link_obs']) for a in R['AN'] if a['link_obs']])
    dup = Counter(b for b, l in R['rfid_by_birth'].items() for _ in {k for k, a in l})
    print('nascimento com >1 RFID', [(b, [k for k, a in l]) for b, l in R['rfid_by_birth'].items() if len({k for k, a in l}) > 1])
    print('pesagens', len(R['pes']))
