"""Monta app_itavera/index.html a partir das partes (CSS e bibliotecas do app original + corpo e script novos)."""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ORIG = os.path.join(ROOT, 'app_src', 'registro_manejo', 'index.html')
OUT_DIR = os.path.join(ROOT, 'app_itavera')
P = lambda *a: os.path.join(OUT_DIR, 'parts', *a)

# CSS e bibliotecas vêm do app original. Na primeira montagem são extraídos do index.html original e guardados em parts/
# (css_original.css e libs_original.html); depois disso o pacote se monta sozinho, sem precisar do original.
if os.path.exists(P('css_original.css')) and os.path.exists(P('libs_original.html')):
    css_orig = open(P('css_original.css'), encoding='utf-8').read()
    libs = [open(P('libs_original.html'), encoding='utf-8').read()]
else:
    orig = open(ORIG, encoding='utf-8').read().split('\n')
    def lines(a, b):  # 1-based inclusive
        return '\n'.join(orig[a-1:b])
    css_orig = lines(17, 424)
    assert css_orig.lstrip().startswith('<style>') and css_orig.rstrip().endswith('</style>'), 'CSS block moved'
    libs = []
    for a, b, name in [(1033, 1051, 'pdf-lib'), (1052, 1302, 'QRDecoder'), (1303, 1342, 'CotaParser'), (1343, 1387, 'MapaPY'), (1388, 1440, 'XlsxLite'), (1441, 1444, 'MEDICAMENTOS')]:
        blk = lines(a, b)
        assert blk.lstrip().startswith('<script>') and blk.rstrip().endswith('</script>'), f'bloco {name} fora de lugar'
        libs.append(f'<!-- {name} (igual ao app original) -->\n' + blk)
    open(P('css_original.css'), 'w', encoding='utf-8').write(css_orig)
    open(P('libs_original.html'), 'w', encoding='utf-8').write('\n'.join(libs))
css_orig = css_orig.replace('</style>', open(P('extra.css'), encoding='utf-8').read() + '\n</style>')

import glob, datetime, json
arquivos = sorted(f for f in glob.glob(P('app_*.js')) if not os.path.basename(f).startswith('app_all') and '_app_all' not in f)
parts = ''.join(open(f, encoding='utf-8').read().rstrip('\n') + '\n' for f in arquivos)
versao = re.search(r"const APP_VERSION = '([^']+)'", parts).group(1)
build = datetime.datetime.now().strftime('%Y%m%d%H%M%S')
endpoint = re.search(r"const DEFAULT_ENDPOINT = '([^']*)'", parts).group(1)
assert parts.lstrip().startswith('(function(){') and parts.rstrip().endswith('})();'), 'script principal mal fechado'

icon_svg = "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'%3E%3Crect width='512' height='512' fill='%23ffffff'/%3E%3Cg transform='translate(256 256) scale(1.752) translate(-191.58 -216.46)'%3E%3Ccircle fill='%2379220f' cx='191.58' cy='216.46' r='116.91'/%3E%3Cpath fill='%23fff' d='M186.51,288.67c0-8.35-.06-16.7.03-25.04.02-2.16-.56-2.99-2.89-3.26-11.46-1.33-21.02-6.24-27.91-15.72-7.32-10.07-16.21-18.14-28.08-22.52-1.64-.6-3.35-.99-5.04-1.44-3.12-.82-4.76-3.1-4.14-5.8.66-2.86,3.17-4.31,6.4-3.59,9.49,2.12,17.92,6.51,25.05,13,4.73,4.29,9.16,9.04,13,14.14,6.16,8.17,14.31,12.08,24.18,12.68,6.58.4,13.18.26,19.5-2.16,5.54-2.13,9.98-5.61,13.44-10.42,7.8-10.86,17.49-19.47,29.98-24.6,2.83-1.17,5.83-2.03,8.82-2.7,2.94-.65,5.33,1.05,5.83,3.72.5,2.66-.9,4.93-3.74,5.6-13.78,3.25-24.17,11.44-32.29,22.62-7.49,10.32-17.35,16.1-29.95,17.29-2.01.19-2.16,1.26-2.16,2.85.03,16.61.02,33.22.02,49.84,0,4.68-1.6,6.9-4.95,6.93-3.36.02-5.09-2.26-5.1-6.86-.03-8.18,0-16.36-.01-24.54h0Z'/%3E%3Cpath fill='%23fff' d='M191.79,214.21c-13.83-.16-25.23-9.08-30.79-14.38-.04-.03-.07-.07-.1-.1-1.82-1.94-2.08-5.11-.62-7.38,0-.01.01-.02.02-.03.97-1.45,2.45-2.28,4.07-2.28,1.28,0,2.49.53,3.42,1.49,2.81,2.73,12.66,11.41,23.72,11.41h.31c5.92,0,11.61-2.03,15.6-5.57,0,0,.02-.02.03-.02,3.77-3.26,5.85-7.55,5.85-12.1s-1.68-7.86-5.45-10.97c-3.81-3.01-9.5-5.41-16.9-7.14-.16,0-.33-.03-.49-.06-8.47-1.88-14.89-4.66-19.62-8.48-5.85-4.59-9.08-11.17-9.08-18.53s3.23-14.54,9.1-19.67c5.56-4.86,12.92-7.54,20.72-7.54,11.28,0,19.73,6.65,25.91,11.51.02.02.04.04.06.05,2.08,1.75,2.63,4.85,1.31,7.37-.85,1.69-2.5,2.74-4.32,2.74-1.08,0-2.14-.39-3-1.09-5.62-4.42-12-9.43-19.97-9.43-5.4,0-10.64,1.83-14.38,5.04-3.41,3.05-5.29,6.96-5.3,11,.1,3.92,1.57,6.78,4.91,9.53,3.32,2.74,8.55,4.95,15.52,6.58.17,0,.33.03.49.06,9.07,2.02,15.96,5.02,21.08,9.16,6.22,4.88,9.64,11.94,9.64,19.88s-3.57,15.49-9.78,20.9c-5.99,5.21-13.78,8.08-21.95,8.08h-.03,0Z'/%3E%3Cpath fill='%23fff' d='M162.46,193.76c.9-1.35,2.48-1.49,3.49-.4,5.85,5.68,15.64,12.31,25.87,12.17,6.86,0,13.05-2.43,17.33-6.22,4.39-3.79,6.75-8.79,6.75-14.07s-2.14-9.47-6.41-12.99c-4.27-3.38-10.58-5.95-18.23-7.71h-.23c-7.31-1.62-13.73-4.06-18.56-7.98-4.84-3.79-8.1-9.47-8.1-16.5s3.26-13.39,8.21-17.72c4.95-4.33,11.59-6.9,19.01-6.9,10.35,0,18.11,6.09,24.3,10.96,1.12.95,1.46,2.7.67,4.19-.67,1.35-2.25,1.76-3.37.81-6.19-4.87-12.94-10.01-21.6-10.01-6.41,0-12.15,2.3-16.09,5.68-3.94,3.52-6.19,8.12-6.19,12.99.11,4.73,1.91,8.25,5.85,11.5s9.79,5.55,16.87,7.17h.23c7.87,1.76,14.85,4.46,20.03,8.66,5.17,4.06,8.66,10.28,8.66,17.86s-3.6,14.34-8.89,18.94c-5.29,4.6-12.37,7.44-20.25,7.44-12.04-.13-22.5-7.44-29.03-13.66-1.01-1.08-1.12-2.98-.34-4.19h0Z'/%3E%3C/g%3E%3C/svg%3E"

head = f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, user-scalable=no, viewport-fit=cover">
<link rel="manifest" href="manifest.webmanifest">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Itavera">
<title>Manejo Itaverá</title>
<meta name="theme-color" content="#0C1710">
<script>/* tema antes de pintar: escuro por padrão (Configuração › Aparência muda) */try{{var t=(JSON.parse(localStorage.getItem('itavera.config')||'{{}}').tema)||'escuro';if(t!=='sistema')document.documentElement.dataset.theme=(t==='claro'?'light':'dark');}}catch(e){{document.documentElement.dataset.theme='dark';}}</script>
<link rel="icon" href="data:image/svg+xml,{icon_svg}">
<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<script>window.ITAVERA_BUILD={build!r};</script>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..125,400..800&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap">
{css_orig}
</head>
<body>
'''
body = open(P('body.html'), encoding='utf-8').read()
base_js = open(P('base.js'), encoding='utf-8').read()
html = head + body + '\n' + '\n'.join(libs) + '\n<!-- base de animais embutida (gerada do Excel integrado por tools/gen_base.py) -->\n<script>\n' + base_js + '</script>\n<script>\n' + parts + '</script>\n</body>\n</html>\n'
open(os.path.join(OUT_DIR, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(OUT_DIR, 'parts', '_app_all.js'), 'w', encoding='utf-8').write(parts)   # só para checar sintaxe (node --check); não faz parte do app
open(os.path.join(OUT_DIR, 'version.json'), 'w', encoding='utf-8').write(json.dumps({'version': versao, 'build': build}, ensure_ascii=False) + '\n')
cfg_path = os.path.join(OUT_DIR, 'config.json')
if not os.path.exists(cfg_path):  # config.json é editável no GitHub: trocar a URL aqui muda o servidor de todos os celulares, sem reinstalar
    open(cfg_path, 'w', encoding='utf-8').write(json.dumps({'endpoint': endpoint, 'mail': ''}, ensure_ascii=False, indent=2) + '\n')
print('index.html', len(html.encode('utf-8')) // 1024, 'KB', '· build', build, '·', len(arquivos), 'partes')
