"""Confronta cada nascimento com as fontes independentes (cadastro mestre col. 2025, listas de parição 2025-11..2026-09)
e sugere a leitura do nº da vaca que é coerente com elas."""
import sys, os, re
from collections import defaultdict
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sources as S, parse

def load_all():
    B, E, N = parse.load(); parse.enrich(B)
    for b in B: b['rebanho'] = 'PO' if b['raca'] == 'Simental PO' else 'Comercial'
    M = S.master(); P = S.paricao()
    master_by = defaultdict(list)
    for m in M:
        if m['vaca'] is not None: master_by[m['vaca']].append(m)
    lists = defaultdict(set)   # (ano, mes) -> vacas
    for p in P:
        for mo in p['meses']: lists[(p['ano'], mo)].add(p['vaca'])
    covered = {(p['ano'], mo) for p in P for mo in p['meses']}
    return B, E, M, P, master_by, lists, covered

def master_months_2025(master_by, v):
    out = []
    for m in master_by.get(v, []):
        out += [int(x) for x in re.findall(r'\d+', m['anos'][16])]
    return out

def evidence(v, ano, mes, master_by, lists, covered):
    """retorna (suporta: bool|None, texto)"""
    if v is None: return None, ''
    if ano == 2025:
        if v not in master_by: return None, f'{v}: não está no cadastro mestre'
        ms = master_months_2025(master_by, v)
        raw = ' / '.join(m['anos'][16] or '—' for m in master_by[v])
        sup = mes in ms or any(abs(mes - x) == 1 for x in ms)
        ev = f'{v}: cadastro 2025 = "{raw}"'
        if (ano, mes) in covered:
            inl = v in lists[(ano, mes)]
            ev += f'; lista de parição {"inclui" if inl else "não inclui"}'
            sup = sup or inl
        return sup, ev
    if (ano, mes) in covered:
        inl = v in lists[(ano, mes)]
        return inl, f'{v}: lista de parição {mes}/{ano} {"inclui" if inl else "não inclui"}'
    return None, f'{v}: sem lista para {mes}/{ano}'

def candidates(b):
    c = []
    raw = b['vaca_raw']
    for x in re.findall(r'\d{1,4}', b['duvida']):
        if len(x) >= 2: c.append(int(x))
    if '?' in raw:
        for d in '0123456789':
            for pat in (raw.replace('?', d, 1), raw.replace('?', '', 1)):
                if pat.isdigit(): c.append(int(pat))
    if b['vaca_num'] is not None: c.insert(0, b['vaca_num'])
    seen = []; [seen.append(x) for x in c if x not in seen]
    return seen

def one_digit(a, b):
    a, b = str(a), str(b)
    if len(a) == len(b): return sum(x != y for x, y in zip(a, b)) == 1
    if abs(len(a) - len(b)) == 1:
        s, l = (a, b) if len(a) < len(b) else (b, a)
        return any(l[:i] + l[i+1:] == s for i in range(len(l)))
    return False

if __name__ == '__main__':
    B, E, M, P, master_by, lists, covered = load_all()
    births_by = defaultdict(list)
    for b in B:
        if b['vaca_num'] is not None and not b['status'].startswith('Anulado'): births_by[(b['ano'], b['vaca_num'])].append(b)
    # vacas esperadas (cadastro/lista) sem nascimento no mês
    orphans = defaultdict(set)
    for (ano, mes), cows in lists.items():
        for v in cows:
            if not any(x['mes_ref'] == mes for x in births_by.get((ano, v), [])): orphans[(ano, mes)].add(v)
    for v, ms in master_by.items():
        for m in ms:
            for mo in [int(x) for x in re.findall(r'\d+', m['anos'][16])]:
                if not any(x['mes_ref'] == mo for x in births_by.get((2025, v), [])): orphans[(2025, mo)].add(v)
    for b in sorted(B, key=lambda x: (x['ano'], x['num'])):
        if b['rebanho'] == 'PO' or b['status'].startswith('Anulado'): continue
        sup, ev = evidence(b['vaca_num'], b['ano'], b['mes_ref'], master_by, lists, covered)
        doubtful = b['vaca_status'] not in ('OK', 'OK (confirmada por cruzamento)') or bool(re.search(r'\d+ ou \d+|_|\?', b['duvida'] + b['vaca_raw']))
        if sup is True and not doubtful: continue
        if sup is None and not doubtful: continue
        cands = candidates(b)
        near = sorted(o for o in orphans[(b['ano'], b['mes_ref'])] | orphans[(b['ano'], b['mes_ref'] - 1)] | orphans[(b['ano'], b['mes_ref'] + 1)]
                      if b['vaca_num'] is not None and one_digit(o, b['vaca_num']))
        res = []
        for c in cands + [n for n in near if n not in cands]:
            s, e = evidence(c, b['ano'], b['mes_ref'], master_by, lists, covered)
            other = [x['id'] for x in births_by.get((b['ano'], c), []) if x['id'] != b['id']]
            res.append(f'{"✔" if s else ("✘" if s is False else "·")} {e}' + (f' [outros partos {b["ano"]}: {",".join(other)}]' if other else ''))
        print(f"{b['id']} m{b['mes_ref']} vaca={b['vaca_raw']} ({b['vaca_status']}) dúvida={b['duvida'][:60]}")
        for r in res:
            if r.startswith('✔') or r == res[0]: print('      ', r)
