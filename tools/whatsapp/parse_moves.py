"""Extrai do chat do WhatsApp da Estancia Itavera as trocas de pasto (de X a Y) e as menções de lote ('mes 7y8 no 11').
Uso: python3 -I parse_moves.py msgs.json  -> moves.json, ancoras.json, revisao.txt
"""
import json, re, sys
msgs = json.load(open(sys.argv[1]))

PASTO_TOK = re.compile(r'(RES|\d{1,2})(?:\s*\.?\s*([abcd])(?![a-z]))?')

def norm_txt(t):
    t = t.lower()
    t = t.replace('\n', ' ')
    t = re.sub(r'\b(r?re[sc]erva|rrezerva|r?recerva|rreserva|reserva)\b', ' RES ', t)
    t = re.sub(r'\b(linpo|limpo)\b', ' ', t)
    t = re.sub(r'dec(\d)', r'de \1', t)
    t = re.sub(r'\b(dd|dr)\b', 'de', t)
    t = re.sub(r'(\d)\s*a\s*(\d)', r'\1 a \2', t)  # 9a10 -> 9 a 10
    return t

def pares(seg):
    """'17 a 17 b' -> [('17A','17B')], '2 a 1' -> [('2','1')], 'RES a 27' -> [('27R','27')]"""
    seg = re.sub(r'\bpara\b', ' a ', seg)
    seg = re.sub(r'(\d)\s*\.\s*([abcd])\b', r'\1\2', seg)        # 17.a -> 17a
    seg = re.sub(r'\.(?=\s*\d)', ' ', seg)
    toks = re.findall(r'RES|\d{1,2}|\b[abcd]\b|(?<=\d)[abcd]\b', seg)
    # rebuild: number followed by letter token
    out = []
    i = 0
    items = []
    while i < len(toks):
        t = toks[i]
        if t == 'RES' or t.isdigit():
            items.append([t, ''])
        else:
            items.append(['L', t])
        i += 1
    # merge: NUM L  -> could be suffix or separator 'a'
    res = []
    k = 0
    # convert to list of pastures with explicit separators
    seq = []
    for it in items:
        if it[0] == 'L':
            seq.append(('L', it[1]))
        else:
            seq.append(('N', it[0]))
    # parse greedy: N [L] [a] N [L]
    j = 0
    while j < len(seq):
        if seq[j][0] != 'N':
            j += 1; continue
        n1 = seq[j][1]; j += 1
        l1 = ''
        # same-number rule handled after we know n2
        letters = []
        while j < len(seq) and seq[j][0] == 'L':
            letters.append(seq[j][1]); j += 1
        if j >= len(seq):
            break
        n2 = seq[j][1]; j += 1
        l2 = ''
        if j < len(seq) and seq[j][0] == 'L' and (j + 1 >= len(seq) or seq[j + 1][0] == 'N' or True):
            # a letter right after n2 is its suffix unless it is the separator for a following pair (handled by 'y')
            if not (j + 1 < len(seq) and seq[j + 1][0] == 'N' and seq[j][1] == 'a'):
                l2 = seq[j][1]; j += 1
        # letters between n1 and n2: if two letters -> suffix + separator ; if one letter:
        if len(letters) >= 2:
            l1 = letters[0] if letters[0] != 'a' or letters[1] == 'a' else letters[0]
            if letters[-1] != 'a': l2 = l2 or ''
        elif len(letters) == 1:
            if n1 == n2 and n1 != 'RES':
                l1 = letters[0]                     # '17 a 17 b' -> 17A -> 17B
            elif letters[0] in 'bcd':
                l1 = letters[0]                     # '2b 1' / '25 d 25 a'
            else:
                l1 = ''                             # 'a' = separador
        name = lambda n, l: ('27R' if n == 'RES' else n + (l.upper() if l else ''))
        a, b = name(n1, l1), name(n2, l2)
        if n1 == 'RES' and n2 == '27': b = '27'
        res.append((a, b))
    return res

moves, ancoras, outros = [], [], []
MOVE_KW = re.compile(r'(canbio|cabio|cambio|traslado|para pasto|^\s*de\s*\d|^\s*y\s*\d|^\s*\d{1,2}\s*[abcd]?\s*a\s*\d|^\s*de\s*RES|^\s*\d{1,2}\s*[abcd]\s+\d)', re.I)
pendente = None  # 'Canbio de pasto' sem números -> próxima mensagem
for i, m in enumerate(msgs):
    t = (m.get('texto') or '').strip()
    if not t or m['autor'].startswith('Bigurr'): continue
    n = norm_txt(t)
    base = dict(idx=i, data=m['data'], hora=m['hora'][:5], autor=m['autor'].split()[0], texto=t.replace('\n', ' / '))
    if pendente and re.match(r'^\s*\d', n):
        n = 'de ' + n; pendente = None
    if MOVE_KW.search(n) and re.search(r'\d|RES', n):
        segs = re.split(r'\by\b|\s/\s', n)
        ps = []
        for s in segs:
            ps += pares(s)
        if ps:
            for k, (a, b) in enumerate(ps):
                moves.append(dict(base, de=a, para=b, parte=k))
            continue
    if re.fullmatch(r'\s*(canbio|cabio) de pasto\s*', n):
        pendente = True; continue
    if re.search(r'\b(mes|mse|lote|carinbo|cbo)\b', n) and re.search(r'\b(no|pasto|a)\s*\d', n):
        ancoras.append(base); continue
json.dump(moves, open('moves_auto.json', 'w'), ensure_ascii=False, indent=0)
json.dump(ancoras, open('ancoras_auto.json', 'w'), ensure_ascii=False, indent=0)
with open('revisao.txt', 'w') as f:
    for mv in moves: f.write(f"{mv['idx']}|{mv['data']} {mv['autor'][:3]} {mv['de']:>4} -> {mv['para']:<4} | {mv['texto'][:110]}\n")
    f.write('\n=== ANCORAS ===\n')
    for a in ancoras: f.write(f"{a['idx']}|{a['data']} {a['autor'][:3]} | {a['texto'][:140]}\n")
print(len(moves), 'trocas', len(ancoras), 'âncoras')
