"""Leitura normalizada das planilhas novas (sem cabeçalho). Nada é descartado: cada linha guarda o texto original."""
import os, re, warnings
from collections import defaultdict
warnings.filterwarnings('ignore')
import pandas as pd

ZIP = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'new', 'zip')

def rows(fname):
    p = os.path.join(ZIP, fname)
    df = pd.read_excel(p, header=None, dtype=str)
    out = []
    for i, r in df.iterrows():
        vals = ['' if (isinstance(v, float) or v is None or str(v) == 'nan') else str(v).strip() for v in r.tolist()]
        out.append((i + 1, vals))
    return out

def norm_rfid(s):
    s = (s or '').strip()
    d = re.sub(r'\D', '', s)
    if len(d) == 15 and d[:3] in ('982', '600'):
        return f'{d[:3]} {d[3:]}'
    return ''

def norm_num(s):
    s = (s or '').strip()
    if re.fullmatch(r'\d+(\.0)?', s):
        return int(float(s))
    return None

def bimestre(s):
    """'3/4 25' -> (2025,[3,4]); '9 25' -> (2025,[9]); '10' -> (None,[10]); '6/7/8 24' -> (2024,[6,7,8])"""
    s = (s or '').strip().lower().replace('mês', '').replace('mes', '').strip()
    m = re.fullmatch(r'([\d/\s]+?)\s+(\d{2})', s)
    if m:
        months = [int(x) for x in re.findall(r'\d+', m.group(1))]
        return 2000 + int(m.group(2)), months
    m = re.fullmatch(r'[\d\s/e]+', s)
    if m:
        return None, [int(x) for x in re.findall(r'\d+', s)]
    if s == 'abril': return None, [4]
    return None, []

SRC = {}
def add(name, desc): SRC[name] = desc

# ---------------- cadastro mestre Itaverá ----------------
def master():
    out = []
    for ln, v in rows('VACA_ITAVERA_1_26.xlsx'):
        v = (v + [''] * 20)[:20]
        out.append(dict(linha=ln, vaca_raw=v[0], vaca=norm_num(re.sub(r'\D.*$', '', v[0]) if v[0] else ''), rfid=norm_rfid(v[1]), rfid_raw=v[1],
                        origem=v[2], anos=v[3:20]))
    return out

def generic(fname, layout):
    out = []
    for ln, v in rows(fname):
        v = v + [''] * 12
        d = dict(arquivo=fname, linha=ln, bruto=' | '.join(x for x in v if x))
        for k, idx in layout.items():
            d[k] = v[idx]
        out.append(d)
    return out

LISTAS_PARICAO = [  # arquivo, (ano, meses), coluna de mês exato?
    ('vaca mes 11 e 12 25.xls', 2025, [11, 12]),
    ('vaca mes 1 e 2 26.xlsx', 2026, [1, 2]),
    ('vaca mes 3 e 4.xlsx', 2026, [3, 4]),
    ('vaca mes 5  e 6.xlsx', 2026, [5, 6]),
    ('vaca mes 7.xlsx', 2026, [7]),
    ('vaca mes 8.xlsx', 2026, [8]),
    ('vaca mes 9.xlsx', 2026, [9]),
    ('vaca mes 10 26.xls', 2026, [10]),   # controle de 07/12/2026
]
ATUAL = os.path.join(os.path.dirname(ZIP), 'atual_2026-12-07')   # controle atual enviado por Lucas em 07/12/2026

# listas do controle atual que dizem em que lote do capataz o animal está hoje (arquivo → lote da contagem)
LOTE_ATUAL = {
    'vaca mes 1 e 2 26.xlsx': 'Mês 1-2', 'mes 1 e 2 26.xls': 'Mês 1-2',
    'vaca mes 3 e 4.xlsx': 'Mês 3-4', 'mes 3 e 4.xls': 'Mês 3-4',
    'vaca mes 5  e 6.xlsx': 'Mês 5-6', 'mes 5 e 6.xlsx': 'Mês 5-6',
    'vaca mes 7 e 8.xlsx': 'Mês 7-8', 'mes 7 e 8.xlsx': 'Mês 7-8',
    'vaca mes 9.xlsx': 'Mês 9', 'mes 9.xlsx': 'Mês 9',
    'vaca mes 10 26.xls': 'Mês 10',
    'vaca prenhas.xlsx': 'Prenhadas', 'vaca prenha compra 39.xlsx': 'Prenhadas',
    'vaca Simental 4 26.xlsx': 'PO',            # vacas PO e bezerros PO: 17A/17C pela regra do parto
    'macho recria.xlsx': 'Machos', 'macho desmame 11 12 25.xlsx': 'Machos',   # correção de Lucas (07/12): 161 + 64 = 225 ≈ 224 da contagem
}

def controle_atual():
    """RFID → (lote, arquivo, linha) pelas listas do controle atual. Na lista PO entram também os bezerros (blocos à direita)."""
    out = {}
    if not os.path.isdir(ATUAL): return out
    for f, lote in LOTE_ATUAL.items():
        p = os.path.join(ATUAL, f)
        if not os.path.exists(p): continue
        df = pd.read_excel(p, header=None, dtype=str).fillna('')
        for i, r in enumerate(df.values.tolist()):
            cols = (0, 3, 7) if f.startswith('vaca Simental') else (0,)
            for c in cols:
                if c < len(r):
                    rf = norm_rfid(str(r[c]))
                    if rf and rf not in out: out[rf] = (lote, f, i + 1)
    return out

def rfids_atual():
    """Todos os RFIDs que aparecem em qualquer planilha do controle atual (com ou sem lote definido)."""
    out = {}
    if not os.path.isdir(ATUAL): return out
    for f in sorted(os.listdir(ATUAL)):
        df = pd.read_excel(os.path.join(ATUAL, f), header=None, dtype=str).fillna('')
        for r in df.values.tolist():
            for c in r:
                rf = norm_rfid(str(c))
                if rf: out.setdefault(rf, f)
    return out

def rfid_atual_78():
    """nº → RFID na lista 'vaca mes 7 e 8' do controle atual: corrige o RFID das listas antigas 'vaca mes 7' e 'vaca mes 8'
    (5 vacas — 17, 328, 811, 909, 1445 — vinham com o RFID de outra vaca; a lista nova bate com o cadastro mestre)."""
    p = os.path.join(ATUAL, 'vaca mes 7 e 8.xlsx')
    if not os.path.exists(p): return {}
    df = pd.read_excel(p, header=None, dtype=str).fillna('')
    return {norm_num(str(r[1]).strip()): norm_rfid(str(r[0])) for r in df.values.tolist() if norm_num(str(r[1]).strip()) is not None}

def paricao():
    out = []
    fix78 = rfid_atual_78()
    CA = controle_atual()
    mest = {}
    for m in master():
        if m['vaca'] is not None and m['rfid']: mest.setdefault(m['vaca'], set()).add(m['rfid'])
    for f, yr, ms in LISTAS_PARICAO:
        for ln, v in rows(f):
            v = v + [''] * 5
            d = dict(arquivo=f, linha=ln, rfid=norm_rfid(v[0]), rfid_raw=v[0], vaca_raw=v[1], vaca=norm_num(v[1]), ano=yr, meses=ms,
                     col3=v[2], col4=v[3])
            if f in ('vaca mes 7.xlsx', 'vaca mes 8.xlsx') and fix78.get(d['vaca']) and fix78[d['vaca']] != d['rfid']:
                d['rfid_lista_antiga'] = d['rfid']; d['rfid'] = fix78[d['vaca']]
            elif CA and d['rfid'] and d['rfid'] not in CA and len(mest.get(d['vaca'], ())) == 1:
                mr = next(iter(mest[d['vaca']]))
                if mr in CA and mr != d['rfid']: d['rfid_lista_antiga'] = d['rfid']; d['rfid'] = mr
            if f.startswith('vaca mes 1 e 2'):
                m = re.match(r'(\d+)\s+26', v[2]); d['mes_exato'] = int(m.group(1)) if m else None; d['obs'] = v[3]
            elif f.startswith('vaca mes 8'):
                d['obs'] = v[2]
            elif f.startswith('vaca mes 9'):
                d['parto_anterior'] = v[2]; d['obs'] = ''
            else:
                d['obs'] = v[2]
            out.append(d)
    return out

# ---------------- demais cadastros de vacas ----------------
def alltec():
    out = []
    for ln, v in rows('brincos alltec vacas.xlsx'):
        v = v + [''] * 8
        if not v[0] and not v[1]:
            continue
        num_raw = v[1]
        out.append(dict(arquivo='brincos alltec vacas.xlsx', linha=ln, rfid=norm_rfid(v[0]), rfid_raw=v[0], vaca_raw=num_raw,
                        vaca=norm_num(re.sub(r'\s*\?\s*$', '', num_raw)), data=v[2] if re.match(r'\d\d/\d\d/\d{4}', v[2]) else '',
                        obs=('' if re.match(r'\d\d/\d\d/\d{4}', v[2]) else v[2]), raca=v[3], sexo=v[4], num_anterior=v[5], extra=' '.join(x for x in v[6:] if x)))
    return out

def po_femeas():
    """3 blocos lado a lado: (A) vacas PO; (B) bezerras PO (RFID 600 + nº de nascimento); (C) bezerros PO machos."""
    vacas, bez = [], []
    for ln, v in rows('brinco allflex Simental PO Femeas.xlsx'):
        v = v + [''] * 12
        if v[0] or v[1]:
            peso = norm_num(v[2])
            vacas.append(dict(arquivo='brinco allflex Simental PO Femeas.xlsx', linha=ln, rfid=norm_rfid(v[0]), rfid_raw=v[0], vaca_raw=v[1],
                              vaca=norm_num(v[1]), peso=peso, peso_raw=v[2] if peso is None else '', obs=v[3]))
        if v[4] or v[5]:
            bez.append(dict(arquivo='brinco allflex Simental PO Femeas.xlsx', linha=ln, bloco='bezerras PO', rfid=norm_rfid(v[4]), rfid_raw=v[4],
                            num_raw=v[5], sexo=(v[6] or 'f').upper()[:1].replace('F', 'F')))
        if v[8] or v[9]:
            bez.append(dict(arquivo='brinco allflex Simental PO Femeas.xlsx', linha=ln, bloco='bezerros PO machos', rfid=norm_rfid(v[8]), rfid_raw=v[8],
                            num_raw=v[9], sexo=(v[10] or 'm').upper()[:1]))
    return vacas, bez

def po_atual():
    """Lista 'vaca Simental 4 26' (controle de 07/12/2026), mesmo desenho da lista PO antiga com uma coluna de conferência no lugar do
    peso: (A) vaca RFID · nº · conferência ('parindo', nº repetido) · (B) bezerra RFID · nº · sexo · obs · (C) bezerro RFID · nº · sexo."""
    f = 'vaca Simental 4 26.xlsx'; p = os.path.join(ATUAL, f)
    vacas, bez = [], []
    if not os.path.exists(p): return vacas, bez
    df = pd.read_excel(p, header=None, dtype=str).fillna('')
    for i, v in enumerate(df.values.tolist()):
        v = [str(x).strip() for x in v] + [''] * 12; ln = i + 1
        if v[0] or v[1]:
            conf = v[2]
            obs = 'parindo (controle 07/12/2026)' if conf.lower() == 'parindo' else (f'conferência: "{conf}"' if conf and conf.split()[0].lstrip('0') != v[1].lstrip('0') else '')
            vacas.append(dict(arquivo=f, linha=ln, rfid=norm_rfid(v[0]), rfid_raw=v[0], vaca_raw=v[1].split('/')[0], vaca=norm_num(v[1].split('/')[0]),
                              peso=None, peso_raw='', obs=obs))
        if v[3] or v[4]:
            bez.append(dict(arquivo=f, linha=ln, bloco='bezerras PO', rfid=norm_rfid(v[3]), rfid_raw=v[3], num_raw=v[4], sexo=(v[5] or 'f').upper()[:1]))
        if v[7] or v[8]:
            bez.append(dict(arquivo=f, linha=ln, bloco='bezerros PO machos', rfid=norm_rfid(v[7]), rfid_raw=v[7], num_raw=v[8], sexo=(v[9] or 'm').upper()[:1]))
    return vacas, bez

def novilha_touro():
    out = []
    for ln, v in rows('novilha Nelore com touro.xlsx'):
        v = v + [''] * 4
        out.append(dict(arquivo='novilha Nelore com touro.xlsx', linha=ln, rfid=norm_rfid(v[0]), rfid_raw=v[0], vaca=norm_num(v[1]), vaca_raw=v[1],
                        obs=' '.join(x for x in v[2:] if x)))
    return out

def prenhas():
    out = []
    for ln, v in rows('vaca prenhas.xlsx'):
        v = v + [''] * 4
        out.append(dict(arquivo='vaca prenhas.xlsx', linha=ln, rfid=norm_rfid(v[0]), rfid_raw=v[0], vaca=norm_num(v[1]), vaca_raw=v[1],
                        info=v[2], obs=v[3]))
    return out

def compra39():
    """Vacas prenhas compradas (lista 'vaca prenha compra 39', controle de 07/12/2026): RFID + nº novo (1531-1569)."""
    out = []
    for ln, v in rows('vaca prenha compra 39.xlsx'):
        v = v + [''] * 3
        if not v[0] and not v[1]: continue
        out.append(dict(arquivo='vaca prenha compra 39.xlsx', linha=ln, rfid=norm_rfid(v[0]), rfid_raw=v[0], vaca=norm_num(v[1]), vaca_raw=v[1], obs=v[2]))
    return out

def descarte():
    out = []
    for ln, v in rows('vaca descarte.xlsx'):
        v = v + [''] * 3
        out.append(dict(arquivo='vaca descarte.xlsx', linha=ln, rfid=norm_rfid(v[0]), rfid_raw=v[0], vaca=norm_num(v[1]), vaca_raw=v[1], motivo=v[2]))
    return out

# ---------------- animais jovens / touros (RFID 600 e 982) ----------------
def animais():
    """Uma linha por aparição de animal jovem/touro. Campos padronizados + texto bruto."""
    A = []
    def rec(f, ln, v, **kw):
        d = dict(arquivo=f, linha=ln, bruto=' | '.join(x for x in v if x), rfid='', rfid_raw='', sexo='', nasc_txt='', nasc_ano=None,
                 nasc_meses=[], raca_obs='', num_bezerro='', mes_bez=None, pesos=[], obs='', categoria='')
        d.update(kw)
        if d['nasc_txt']:
            y, ms = bimestre(d['nasc_txt']); d['nasc_ano'] = y; d['nasc_meses'] = ms
        A.append(d)
    f = 'mes 1 e 2 26.xls'
    for ln, v in rows(f):
        v += [''] * 3
        rec(f, ln, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], sexo={'MACHO': 'M', 'HEMBRA': 'F'}.get(v[1].upper(), ''), nasc_txt='1/2 26',
            raca_obs=v[2] if v[2] not in ('FALTOU', 'sem brinco') else '', obs=v[2] if v[2] in ('FALTOU', 'sem brinco') else '', categoria='Bezerro(a) 2026')
    f = 'mes 3 e 4.xls'
    for ln, v in rows(f):
        v += [''] * 6
        m = norm_num(v[2])
        rec(f, ln, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], num_bezerro=v[1], mes_bez=m, sexo=v[3].strip().upper()[:1],
            nasc_txt=(f'{m} 26' if m else '3/4 26'), raca_obs=v[4] if v[4] and not v[4].startswith('leu') else '', obs=v[4] if v[4].startswith('leu') else '',
            categoria='Bezerro(a) 2026')
    f = 'mes 5 e 6.xlsx'
    for ln, v in rows(f):
        v += [''] * 5
        if v[1].startswith('anotado'):
            rec(f, ln, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], obs=v[1], categoria='Nota'); continue
        r = norm_rfid(v[0])
        obs = ' '.join(x for x in (v[3] if v[3].startswith(('leu', '29', '33')) or '?' in v[3] else '', v[4], '' if r else (v[0] or 'sem RFID')) if x)
        rec(f, ln, v, rfid=r, rfid_raw=v[0], num_bezerro=v[1], sexo=v[2].strip().upper()[:1], nasc_txt='5/6 26',
            raca_obs=v[3] if (v[3] and not v[3].startswith(('leu', '29', '33')) and '?' not in v[3]) else '', obs=obs, categoria='Bezerro(a) 2026')
    f = 'mes 7 e 8.xlsx'   # controle de 07/12/2026: RFID · nº de nascimento · sexo · raça
    for ln, v in rows(f):
        v += [''] * 4
        rec(f, ln, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], num_bezerro=v[1], sexo=v[2].strip().upper()[:1], nasc_txt='7/8 26',
            raca_obs=v[3], categoria='Bezerro(a) 2026')
    f = 'mes 9.xlsx'
    for ln, v in rows(f):
        v += [''] * 4
        sx = {'MACHO': 'M', 'HEMBRA': 'F', 'FEMEA': 'F'}.get(v[2].strip().upper(), v[2].strip().upper()[:1])
        rc = {'SIMENTAL': 'Simental', 'NELORE': 'Ne'}.get(v[3].strip().upper(), v[3])
        rec(f, ln, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], num_bezerro=v[1], sexo=sx, nasc_txt='9 26', mes_bez=9, raca_obs=rc, categoria='Bezerro(a) 2026')
    f = 'macho recria.xlsx'   # controle atual: os machos de 2025 (3/4 a 7/8) que formam o lote dos machos junto com os de nov-dez/25
    p = os.path.join(ATUAL, f)
    if os.path.exists(p):
        for i, v in enumerate(pd.read_excel(p, header=None, dtype=str).fillna('').values.tolist()):
            v = [str(x).strip() for x in v] + [''] * 7
            if norm_rfid(v[0]): rec(f, i + 1, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], sexo='M', nasc_txt=v[1] if bimestre(v[1])[1] else '',
                                    categoria='Macho recria (lista "macho recria")')
    f = 'macho desmame.xlsx'
    for ln, v in rows(f):
        v += [''] * 6
        if v[1] in ('MACHO', 'guacho'):
            rec(f, ln, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], sexo='M', obs=' '.join(x for x in v[1:] if x), categoria='Macho desmama'); continue
        rec(f, ln, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], sexo='M', nasc_txt=v[1], raca_obs=v[2] if not v[2].endswith('?') else '',
            obs=((v[2] if v[2].endswith('?') else '') + ' ' + ' '.join(x for x in v[5:7] if x)).strip(), pesos=[('Peso 1', v[3]), ('Peso 2', v[4])], categoria='Macho desmama')
    for f, sx, cat in (('macho desmame 11 12 25.xlsx', 'M', 'Macho desmama'), ('novilha desmame 11 12.xlsx', 'F', 'Fêmea desmama')):
        for ln, v in rows(f):
            v += [''] * 5
            rec(f, ln, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], sexo=sx, nasc_txt=v[2].strip() + ' 25',
                raca_obs=v[3] if v[3].lower().startswith('ne') else '', obs=v[3] if not v[3].lower().startswith('ne') else '',
                pesos=[('Peso', v[4])], categoria=cat)
    f = 'novilha Itavera chipada.xlsx'
    for ln, v in rows(f):
        v += [''] * 11
        if not v[0]:
            rec(f, ln, v, obs=' '.join(x for x in v if x), categoria='Nota'); continue
        nas = v[2] if (bimestre(v[2])[1] or v[2].upper() == 'ABRIL') else ''
        o = [x for x in (v[2] if not nas else '', v[5], v[10]) if x]
        ro = v[1] if v[1] and v[1].lower() not in ('guacho', 'machucada', 'sem brinco', 'leite', 'descarte desmame') and not v[1].startswith(('leu', '4060', '731')) else ''
        o2 = v[1] if (v[1] and not ro) else ''
        if nas and not bimestre(nas)[0] and re.fullmatch(r'\d+', nas.strip()):
            nas = nas.strip() + ' 25'
        nb = v[1] if re.fullmatch(r'\d+', v[1]) else ''
        if nb: o2 = ''
        if v[2].startswith('f 1/2'): o.insert(0, v[2]); nas = ''
        rec(f, ln, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], sexo='F' if 'MACHO' not in v[10] else 'M', nasc_txt=nas, raca_obs=ro,
            obs=' '.join(x for x in [o2] + o if x), pesos=[('Peso 1', v[3]), ('Peso 2', v[4])], categoria='Novilha (fêmea de recria)', num_bezerro=nb)
    f = 'animal leve.xlsx'
    for ln, v in rows(f):
        v += [''] * 6
        rec(f, ln, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], sexo='F', nasc_txt=v[2], raca_obs=v[1] if v[1] != 'guacho' else '',
            obs='guacho' if v[1] == 'guacho' else '', pesos=[('Peso 1', v[3]), ('Peso 2', v[4])], categoria='Fêmea leve (lista "animal leve")')
    f = 'lucas macho 1.xlsx'
    for ln, v in rows(f):
        v += [''] * 7
        r2 = norm_rfid(v[4])
        nas = v[5] if bimestre(v[5])[1] else ''
        rec(f, ln, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], sexo='M', nasc_txt=(nas if ' ' in nas else (nas + ' 25' if nas else '')),
            obs=(f'2º RFID registrado: {v[4]}' if r2 and r2 != norm_rfid(v[0]) else '') + (' col. nascimento = "M"' if v[5] == 'M' else ''),
            pesos=[('Pesagem A', v[1]), ('Pesagem B', v[2]), ('Pesagem C', v[3]), ('Pesagem D', v[6])], categoria='Macho recria (lista "lucas macho 1")')
    f = 'touro simental.xlsx'
    for ln, v in rows(f):
        v += [''] * 6
        rec(f, ln, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], num_bezerro=v[1], sexo='M', raca_obs='Simental',
            obs=' '.join(x for x in (v[3], v[4], v[5]) if x), categoria='Touro Simental')
    f = 'SIMENTAL MACHO SEPARADO.xlsx'
    for ln, v in rows(f):
        v += [''] * 7
        dt = v[3] if re.match(r'\d\d/\d\d/\d{4}', v[3]) else ''
        rec(f, ln, v, rfid=norm_rfid(v[0]), rfid_raw=v[0], num_bezerro=v[1], sexo='M', raca_obs='Simental PO',
            obs=' '.join(x for x in ((v[3] if not dt else ''), v[6], (v[2] if norm_num(v[2]) is None else '')) if x),
            pesos=[(f'Peso {dt}' if dt else 'Peso', v[2])], categoria='Macho Simental PO')
    vacas, bez = po_femeas()
    bez = bez + po_atual()[1]
    for b in bez:
        rec(b['arquivo'], b['linha'], [b['rfid_raw'], b['num_raw']], rfid=b['rfid'], rfid_raw=b['rfid_raw'], num_bezerro=b['num_raw'], sexo=b['sexo'],
            raca_obs='Simental PO', obs=('' if b['rfid'] else b['rfid_raw']), categoria=b['bloco'].capitalize())
    return A
