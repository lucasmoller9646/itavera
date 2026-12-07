# Reconstrução de lotes e lotação a partir do WhatsApp

Rodar numa pasta de trabalho **fora do repositório** (a conversa e os arquivos intermediários têm o texto das mensagens):

1. `python3 -I ler_chat.py caminho/_chat.txt` → msgs.json
2. `python3 -I parse_moves.py msgs.json` → moves_auto.json, ancoras_auto.json, revisao.txt (conferir à mão)
3. `python3 -I curate.py` → eventos.json (correções e eventos lidos à mão estão no próprio script)
4. `python3 -I tracker.py` → rastro.json (estoque do capataz de hoje no topo do script)
5. `python3 -I lotacao.py` → lotacao.json (precisa de ../app_itavera/base_itavera.json)
6. `python3 -I build_xlsx.py saida.xlsx` → planilha de conferência
7. `python3 -I exportar_app.py ../app_itavera/dados/historico_whatsapp.json` → histórico do app (sem textos nem autores)
