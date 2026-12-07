"""Lê a exportação do WhatsApp (_chat.txt, formato iPhone '[AAAA-MM-DD, HH:MM:SS] Autor: texto') → msgs.json.
Uso: python3 -I ler_chat.py caminho/_chat.txt"""
import json, re, sys
LIN = re.compile(r'^‎?\[(\d{4}-\d{2}-\d{2}), (\d{2}:\d{2}:\d{2})\] ([^:]+):\s?(.*)$')
MIDIA = re.compile(r'\s*‎?(imagem|vídeo|video|áudio|audio|figurinha|documento|GIF|sticker|cartão de contato)\s+(ocultad[oa]|omitid[oa])', re.I)
msgs = []
for raw in open(sys.argv[1], encoding='utf-8').read().replace('\r', '').split('\n'):
    m = LIN.match(raw)
    if m:
        d, h, autor, txt = m.groups(); txt = txt.replace('‎', '')
        msgs.append(dict(data=d, hora=h, autor=autor.strip(), txt=txt))
    elif msgs:
        msgs[-1]['txt'] += '\n' + raw.replace('‎', '')
for x in msgs:
    x['txt'] = x['txt'].strip(); x['midia'] = bool(MIDIA.search(x['txt'])); x['texto'] = MIDIA.sub('', x['txt']).strip()
json.dump(msgs, open('msgs.json', 'w'), ensure_ascii=False, indent=0)
print(len(msgs), 'mensagens ·', sum(x['midia'] for x in msgs), 'mídias ·', msgs[0]['data'], '→', msgs[-1]['data'])
