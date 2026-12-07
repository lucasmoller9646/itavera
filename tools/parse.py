import re, glob, os, json, datetime, calendar
from collections import defaultdict, Counter

BASE = os.path.dirname(os.path.abspath(__file__))

PHOTO = {
 '2025_01':'WhatsApp Image 2026-10-22 at 22.09.27.jpeg','2025_02a':'WhatsApp Image 2026-10-22 at 22.09.36.jpeg',
 '2025_02b':'WhatsApp Image 2026-10-22 at 22.09.41.jpeg','2025_03':'WhatsApp Image 2026-10-22 at 22.09.55.jpeg',
 '2025_04':'WhatsApp Image 2026-10-22 at 22.10.03.jpeg','2025_05':'WhatsApp Image 2026-10-22 at 22.10.11.jpeg',
 '2025_06a':'WhatsApp Image 2026-10-22 at 22.10.25.jpeg','2025_06b':'WhatsApp Image 2026-10-22 at 22.10.33.jpeg',
 '2025_07a':'WhatsApp Image 2026-10-22 at 22.10.42.jpeg','2025_07b':'WhatsApp Image 2026-10-22 at 22.10.46.jpeg',
 '2025_08a':'WhatsApp Image 2026-10-22 at 22.11.00.jpeg','2025_08b':'WhatsApp Image 2026-10-22 at 22.11.06.jpeg',
 '2025_09a':'WhatsApp Image 2026-10-22 at 22.11.16.jpeg','2025_09b':'WhatsApp Image 2026-10-22 at 22.11.22.jpeg',
 '2025_10a':'WhatsApp Image 2026-10-22 at 22.11.40.jpeg','2025_10b':'WhatsApp Image 2026-10-22 at 22.11.48.jpeg',
 '2025_11a':'WhatsApp Image 2026-10-22 at 22.11.58.jpeg','2025_11b':'WhatsApp Image 2026-10-22 at 22.12.03.jpeg',
 '2025_12':'WhatsApp Image 2026-10-22 at 22.12.13.jpeg',
 '2026_01':'foto anexada (6e919767-image.jpg)','2026_02':'foto anexada (57e53963-image.jpg)','2026_03':'foto anexada (13a9addc-image.jpg)',
 '2026_04':'WhatsApp Image 2026-10-22 at 22.06.46.jpeg','2026_05':'WhatsApp Image 2026-10-22 at 22.06.52.jpeg',
 '2026_06a':'WhatsApp Image 2026-10-22 at 22.07.09.jpeg','2026_06b':'WhatsApp Image 2026-10-22 at 22.07.03.jpeg',
 '2026_07a':'WhatsApp Image 2026-10-22 at 22.07.25.jpeg','2026_07b':'WhatsApp Image 2026-10-22 at 22.07.19.jpeg',
 '2026_08a':'WhatsApp Image 2026-10-22 at 22.07.49.jpeg','2026_08b':'WhatsApp Image 2026-10-22 at 22.07.37.jpeg',
 '2026_09':'WhatsApp Image 2026-10-22 at 22.08.06.jpeg','2026_10a':'WhatsApp Image 2026-10-22 at 22.08.16.jpeg',
 '2026_10b':'WhatsApp Image 2026-10-22 at 22.08.20.jpeg (746-759 relidas nas fotos de 07/12/2026)',
 '2026_10c':'fotos enviadas por Lucas em 07/12/2026','2026_11a':'fotos enviadas por Lucas em 07/12/2026',
 '2026_11b':'fotos enviadas por Lucas em 07/12/2026','2026_12':'fotos enviadas por Lucas em 07/12/2026','vacas_rfid':'foto anexada (f4cf9c3b-image.jpg)',
}
ULTIMA_FOTO = datetime.date(2026, 12, 7)   # data das fotos mais recentes das folhas (nenhum nascimento depois disso)
MESES = ['','Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']

# ---- overrides (decisões explícitas de interpretação) ----
RACE_OVR = {  # (ano, nº): (raça, confiança, raça_anotada)
 (2025,245):('Simental PO','provável (texto cortado "pu...")','pu... (cortado)'),
 (2025,246):('Simental PO','provável (texto cortado "pu...")','pu... (cortado)'),
 (2025,785):('Nelore PO','provável (texto cortado "N...")','N... (cortado)'),
 (2025,704):('Simental PO','anotada','Puro'),
 (2026,472):('Simental PO','anotada','puro'),
 (2026,718):('Simental PO','anotada','puro'),
 (2026,250):('Simental PO','anotada','guacho puro'),
 (2026,473):('Simental PO','anotada','guacho puro'),
 (2025,533):('Simental (F1)','padrão (sem anotação)',''),
 (2026,44):('Simental PO','anotada (chave "} PO" com o gêmeo 2026-0043)','PO (chave)'),  # "PO 143" é referência, não raça
}
STATUS_OVR = {
 (2025,279):'Anulado (relançado como nº 321 em jun/25)',
 (2025,599):'A confirmar ("morreu ma..." — pode ser a vaca)',
 (2025,376):'A confirmar (possível "morreu")',
 (2025,704):'Nº riscado (motivo não anotado)',
 (2026,525):'Nº riscado (motivo não anotado)',
 (2026,653):'Nº riscado (motivo não anotado)',
 (2026,567):'Morreu (≈2 dias de vida)',
 (2026,783):'Nº riscado (motivo não anotado)',
 (2025,545):'Morreu (em 04/11)',
}
VACA_OVR = {  # (ano,nº): (vaca_registrada, vaca_num or None, status_leitura)
 (2025,704):('5456 (= "3 anca")',None,'INCERTA'),
 (2025,869):('5461 (= 1344?)',None,'INCERTA'),
 (2026,193):('35',35,'OK'),
 (2026,444):('1362',1362,'OK'),
 (2026,472):('1159',1159,'OK'),
 (2026,599):('1278',1278,'OK'),
 (2025,279):('321 / 775',None,'INCERTA'),
 (2026,718):('Melissa',None,'NOME'),
 (2026,871):('672 (brinco 4406)',672,'OK (pelo brinco 4406 = RFID 982 000473664406)'),
}
BRINCO_VACA = {(2026,193):'4781',(2026,444):'4383',(2026,472):'5451',(2026,599):'4608',(2025,714):'4532',
               (2025,704):'5456',(2025,869):'5461',(2026,152):'5355',(2026,871):'4406',(2026,160):'4788 (?)'}
GEMEOS = {(2026,43):'Gêmeo de 2026-0044',(2026,44):'Gêmeo de 2026-0043',(2026,563):'Gêmeo de 2026-0564',(2026,564):'Gêmeo de 2026-0563'}

CORR = {}
_cp = os.path.join(BASE, 't_correcoes.txt')
if os.path.exists(_cp):
    for _l in open(_cp, encoding='utf-8'):
        if _l.startswith('#') or not _l.strip(): continue
        _i, _v, _c, _e = [x.strip() for x in _l.rstrip('\n').split('|')]
        CORR[_i] = (int(_v), _c, _e)

def race_from_obs(obs):
    for seg in [s.strip() for s in obs.split(';')]:
        l = seg.lower()
        if re.match(r'^(sim po|po\b|p\.o\.|puro|pura|guacho puro)', l):
            return 'Simental PO', seg
        if re.match(r'^(ne|no|n|nelo|neleite|guacho ne)\b', l) or l.startswith('nelo(re)'):
            return 'Nelore PO', seg
        if re.match(r'^s($|\s|\b)', l) and not l.startswith('sexo') and not l.startswith('sinal'):
            return 'S', seg
    return None, ''

def parse_marker(m, year):
    m = m.strip()
    mm = re.fullmatch(r'(\d{1,2})\.(\d{1,2})', m)
    if not mm: return None
    d, mo = int(mm.group(1)), int(mm.group(2))
    try: return datetime.date(year, mo, d)
    except ValueError: return None

def load():
    births, events, notes = [], [], []
    files = sorted(glob.glob(os.path.join(BASE, 't_20*.txt')))
    for f in files:
        sheet = None; mode = 'b'; order = 0
        for line in open(f, encoding='utf-8'):
            line = line.rstrip('\n')
            if not line.strip() or line.startswith('# '): continue
            if line.startswith('#SHEET'):
                parts = [p.strip() for p in line[6:].split('|')]
                sid = parts[0]; title = parts[1]
                yr = int(sid[:4]); mo = int(sid[5:7])
                sheet = dict(id=sid, title=title, year=yr, month=mo, foto=PHOTO[sid]); mode = 'b'
                continue
            if line.startswith('#NOTA_FOLHA'):
                notes.append(dict(folha=sheet['id'], titulo=sheet['title'], foto=sheet['foto'], nota=line[len('#NOTA_FOLHA'):].strip()))
                continue
            if line.startswith('#EVENTOS'):
                mode = 'e'; continue
            if mode == 'e':
                p = line.split('|')
                assert len(p) == 4, (f, line)
                events.append(dict(folha=sheet['id'], titulo=sheet['title'], ano=sheet['year'], mes=sheet['month'], foto=sheet['foto'],
                                   vaca=p[0], tipo=p[1], descricao=p[2], texto=p[3]))
                continue
            p = line.split('|')
            assert len(p) == 7, (f, line, len(p))
            order += 1
            num, sexo, vaca, obs, mescol, marker, duv = [x.strip() for x in p]
            births.append(dict(folha=sheet['id'], titulo=sheet['title'], ano=sheet['year'], mes_folha=sheet['month'], foto=sheet['foto'],
                               ordem=order, num=int(num), sexo=sexo, vaca_raw=vaca, obs=obs, mescol=mescol, marker=marker, duvida=duv))
    return births, events, notes

def enrich(births):
    for b in births:
        k = (b['ano'], b['num'])
        b['id'] = f"{b['ano']}-{b['num']:04d}"
        # sexo
        b['sexo_n'] = {'m':'M','f':'F'}.get(b['sexo'], '?')
        # vaca
        v = b['vaca_raw']
        if k in VACA_OVR:
            b['vaca_reg'], b['vaca_num'], b['vaca_status'] = VACA_OVR[k]
        elif v == 'GUACHO':
            b['vaca_reg'], b['vaca_num'], b['vaca_status'] = 'GUACHO', None, 'GUACHO (mãe desconhecida)'
        elif re.fullmatch(r'\d+', v):
            b['vaca_reg'], b['vaca_num'] = v, int(v)
            b['vaca_status'] = 'INFERIDA' if 'INFERIDA' in b['duvida'] else ('INCERTA' if b['duvida'] and re.search(r'(vaca|dígito|sobrescrit|rasur|borrad|rabisc|corretivo|\?)', b['duvida'], re.I) and not re.search(r'^nº \d+ sobrescrito$|marcador', b['duvida']) else 'OK')
        else:
            b['vaca_reg'], b['vaca_num'], b['vaca_status'] = v, None, 'INCERTA'
        # refine: doubt only about marker / bezerro number → OK
        if b['vaca_status'] == 'INCERTA' and b['vaca_num'] is not None:
            d = b['duvida'].lower()
            if not re.search(r'vaca|dígito|rasur|borrad|rabisc|corretivo|\(\d+ ou \d+\)|_', d):
                b['vaca_status'] = 'OK'
        if 'lista rfid confirma' in b['duvida'].lower() and b['vaca_num'] is not None:
            b['vaca_status'] = 'OK (confirmada por cruzamento)'
        # leitura original da folha (antes de qualquer correção por cruzamento)
        b['vaca_folha'] = b['vaca_reg']
        b['correcao'] = ''; b['correcao_conf'] = ''
        if b['id'] in CORR:
            nv, conf, ev = CORR[b['id']]
            b['vaca_reg'], b['vaca_num'] = str(nv), nv
            b['vaca_status'] = 'CORRIGIDA por cruzamento' + (' (confirmar)' if conf != 'alta' else '')
            b['correcao'] = ev; b['correcao_conf'] = conf
        # raça
        if k in RACE_OVR:
            b['raca'], b['raca_conf'], b['raca_anot'] = RACE_OVR[k]
        else:
            r, seg = race_from_obs(b['obs'])
            if r == 'S':
                conf = 'anotada (coluna S/N da folha)' if (b['ano'], b['num']) >= (2026, 746) else 'interpretada ("S" = Simental)'
                b['raca'], b['raca_conf'], b['raca_anot'] = 'Simental (F1)', conf, seg
            elif r:
                b['raca'], b['raca_anot'] = r, seg
                b['raca_conf'] = 'anotada'
            else:
                b['raca'], b['raca_conf'], b['raca_anot'] = 'Simental (F1)', 'padrão (sem anotação)', ''
        # pelagem / notas
        ol = b['obs'].lower()
        b['pintado'] = 'Sim' if 'pint' in ol else ''
        # status
        if k in STATUS_OVR: b['status'] = STATUS_OVR[k]
        elif 'morr' in ol or 'morte' in ol: b['status'] = 'Morreu'
        else: b['status'] = 'Vivo'
        # brinco
        if 'brinco (destacado)' in ol: b['brinco_bez'] = 'Sim (destacado na folha)'
        elif re.search(r'(^|;\s*)br($|;)', ol) or ol.strip()=='br' or ol.endswith('; br') or ol.startswith('br;'): b['brinco_bez'] = 'Sim ("br")'
        else: b['brinco_bez'] = ''
        b['brinco_vaca'] = BRINCO_VACA.get(k, '')
        b['gemeo'] = GEMEOS.get(k, '')
        b['guacho'] = 'Sim' if (v == 'GUACHO' or 'guacho' in ol) else ''
        b['leite'] = 'pouco leite' if 'pouco leite' in ol else ('sem leite' if 'sem leite' in ol else ('vaca de leite' if 'leite' in ol else ''))
        # mês de referência
        b['mes_ref'] = b['mes_folha']
        if re.fullmatch(r'\d{1,2}', b['mescol']) and int(b['mescol']) != b['mes_folha']:
            b['mes_ref'] = int(b['mescol'])
    # datas
    groups = defaultdict(list)
    for b in births:
        groups[(b['ano'], b['mes_ref'], b['folha'][:7])].append(b)
    for key, rows in groups.items():
        yr, mo, _ = key
        # include rows from both folhas of same month in order
    bymonth = defaultdict(list)
    for b in births: bymonth[(b['ano'], b['mes_ref'])].append(b)
    for (yr, mo), rows in bymonth.items():
        rows.sort(key=lambda b: (b['folha'], b['ordem']))
        first = datetime.date(yr, mo, 1); last = min(datetime.date(yr, mo, calendar.monthrange(yr, mo)[1]), ULTIMA_FOTO)
        prev = None
        for b in rows:
            d = parse_marker(b['marker'], yr)
            if d and d.month != mo: d = None
            if d and prev and d < prev: d = None; b['marker_flag'] = 'marcador fora de ordem'
            b['data_anot'] = d
            if d: prev = d
        prev = first; out = mo != b['mes_folha'] if rows else False
        for b in rows:
            if b['data_anot']: prev = b['data_anot']
            b['dmin'] = prev
        nxt = last
        for b in reversed(rows):
            b['dmax'] = nxt
            if b['data_anot']: nxt = b['data_anot']
        for b in rows:
            if b['data_anot']: b['dmin'] = b['dmax'] = b['data_anot']
            if b['mes_ref'] != b['mes_folha']:
                b['dmin'], b['dmax'] = first, last
    return births

if __name__ == '__main__':
    births, events, notes = load()
    enrich(births)
    print('registros', len(births), 'eventos', len(events), 'notas', len(notes))
    c = Counter((b['ano']) for b in births); print(c)
    # duplicated numbers
    seen = Counter((b['ano'], b['num']) for b in births)
    print('dup nums', [k for k,v in seen.items() if v>1])
    for yr in (2025, 2026):
        nums = sorted(b['num'] for b in births if b['ano']==yr)
        miss = [n for n in range(1, max(nums)+1) if n not in nums]
        print(yr, 'max', max(nums), 'faltando', miss)
    print(Counter(b['raca'] for b in births))
    print(Counter(b['raca_conf'] for b in births))
    print(Counter(b['status'] for b in births))
    print(Counter(b['vaca_status'] for b in births))
    print(Counter(b['sexo_n'] for b in births))
    json.dump(dict(births=births, events=events, notes=notes), open(os.path.join(BASE,'data.json'),'w'), default=str, ensure_ascii=False, indent=0)
