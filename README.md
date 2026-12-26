# Manejo e rastreabilidade · Estancia Itavera — versão 1.7

App de celular (PWA, funciona sem sinal) para o registro de manejo e a rastreabilidade da Fazenda Itaverá.
É uma **duplicata do "Registro de manejo" da Rural Bioenergía (v3.11)** adaptada para a Itaverá — outro grupo
econômico: pasta do Drive, planilha, senhas, e-mail e base de animais próprios, sem nada em comum com a Ypoti.

## Novidades da versão 1.8 (app e servidor)

- **Câmera dentro do app.** O botão «📷 Câmera» das fotos (animal morto, brinco, nascimento, enfermidade, remédio) abre a câmera dentro do próprio app. O app não sai da frente, e o Android deixa de fechá-lo no meio do registro, que era o que fazia perder a foto e o lugar. «🖼 Galeria» continua igual. Se o telefone não deixar usar a câmera assim, o botão abre a câmera do telefone, como antes.
- **Aviso de registros parados (servidor).** `vigiarPendentes` roda de hora em hora e manda um e-mail quando um registro completo está há mais de 6 h salvo no telefone sem chegar ao banco: quem, o tipo, quando foi salvo e há quanto tempo. Um e-mail quando aparece um parado novo e um resumo por dia (7 h) enquanto houver parados. Os marcados «Repetido?» e os que já estão no banco não entram. Instalar uma vez com `instalarAvisoPendentes`; destino na Propriedade `ALERTA_EMAIL` (senão `MAIL_DEFAULT`).
- **Registros da equipe na lista de todos.** Cada telefone traz sozinho os registros dos colegas que já estão no banco (últimos 60 dias), e eles aparecem na lista junto com os próprios, na ordem das datas. Antes ficavam no fim da lista, em «Na nuvem · da equipe», esperando um toque. Os rascunhos dos colegas continuam nessa seção.
- **Fila mais clara e sem interrupção.** Enquanto há registros indo ao banco, a tela do telefone fica acesa e o início mostra «⟳ Enviando ao banco: faltam N registros · deixe o app aberto». A fila vai do registro mais antigo para o mais novo. Os prováveis repetidos aparecem à parte no aviso, sem pedir que alguém os salve.
- A aba `respaldos` ganha as colunas `publicar` e `repetido` (criadas sozinhas).

## Novidades da versão 1.7 (só o app; o servidor continua o 1.6)

Motivo: até 21/12/2026, 56 registros completos do Alejandro tinham ficado só no telefone. O app salvava no telefone ao tocar «Salvar» e pedia um segundo toque em «Salvar no banco de dados», que não era dado; e o telefone (Android 10, Samsung Internet) fecha o app quando se troca de app ou se abre a câmera, e o app voltava ao início em vez do registro.

- **Salvar já vai ao banco de dados.** O último botão do formulário salva e envia na hora, em nome de quem está no app. Sem sinal, fica na fila e vai sozinho quando o sinal voltar; a tela diz isso («não precisa fazer de novo»). O botão «Salvar no banco de dados» só aparece se algo não foi.
- **Os registros que estavam só no telefone vão sozinhos**, uma vez, ao abrir a v1.7 com o código da pessoa que os fez. Quatro deles repetem outro registro do mesmo animal no mesmo dia (6825 de 10/12, 872 e 866 de 11/12, 866 de 18/12): esses ficam marcados «Repetido?» e não vão; se não forem repetidos, abrir e tocar «Salvar no banco mesmo assim».
- **Volta ao registro aberto.** Se o telefone fecha o app no meio de um registro, ao abrir de novo ele volta ao mesmo registro e ao mesmo passo, com o que já foi preenchido.
- **Antes da câmera ou da galeria** o que já está preenchido é salvo na hora.
- Lista do início: «No banco», «Na fila», «Só no telefone» e «Repetido?».
- Corrigido: a conferência automática da base de animais do servidor (a cada hora) tinha deixado de rodar na v1.6.

## Novidades da versão 1.6 (app e servidor)

Traz para a Itaverá a sincronização que o Registro de manejo da Ypoti já tem (4.16):

- **Todos veem os registros de todos.** O início tem a lista «Registros» (o que está neste telefone) e, embaixo, **«Na nuvem · da equipe (toque para trazer)»**: os registros salvos no banco e os rascunhos de todas as pessoas dos últimos 90 dias, com tipo, data, quem registrou e o estado (No banco · Rascunho · Edição em curso · Sem salvar no banco). Ao tocar, o app traz da nuvem e abre (o registro para ver, gerar o PDF ou editar; o rascunho para continuar). Vale para todos os usuários, inclusive quem tem poucos módulos: ver não depende do módulo; salvar uma edição continua dependendo.
- **Rascunhos na nuvem, também entre telefones.** O que se escreve continua salvo no telefone a cada 2 s e com cópia na nuvem a cada 20 s. Agora, além disso, **a cada minuto** com o app aberto (e ao voltar ao app, ao recuperar o sinal ou ao tocar **⟳ Atualizar**) o telefone sincroniza: sobe o que falta e **baixa sozinho os registros e rascunhos da própria pessoa** que não estão nele (começou no telefone velho e continua no novo; reinstalou o app e entrou com o código) e as **versões mais novas** dos registros que já tem (alguém editou em outro telefone). Ao lado do título aparece «✓ Sincronizado com a nuvem às 14:32» (ou o motivo, se não deu).
- **Nada se pisa:** o formulário aberto e o que ainda não subiu deste telefone nunca são substituídos pelo que vem da nuvem. Registro que ficou «na fila» mas o banco já tem passa a «No banco» sozinho. Apagar um registro do telefone não o traz de volta na próxima sincronização (ele continua na nuvem, na lista da equipe).
- **Versões novas do app em até 2 minutos** com o app aberto (antes, 15). Como antes, no meio de um registro aparece a barra «Atualizar agora» e a troca acontece ao voltar ao início.
- **Cache só do próprio app:** ao se atualizar, o app apaga só as suas cópias guardadas (os outros apps no mesmo endereço do GitHub, como Registro de manejo e Orden de compra, não perdem a cópia sem sinal).
- **Servidor 1.6:** rota `sync_lista` (só a lista, sem conteúdo, dos registros dos últimos 120 dias e das cópias de rascunhos; as sessões dos módulos ficam fora); `recuperar_items` liberado para quem tem sessão (antes só relatórios/recuperar); coluna `usuario` nas abas `registros` e `respaldos`; apagar uma cópia vale para quem a fez (por usuário) ou administrador; espera do candado de 30 para 90 s (vários telefones sincronizando juntos).

## Novidades da versão 1.5

**Controle atual de animais (planilhas de 07/12/2026)** — as listas de vacas por mês de parição (1-2, 3-4, 5-6, 7-8, 9 e 10), prenhas, compra de 39 vacas prenhas (1531-1569), Simental PO, bezerros com brinco (1-2, 3-4, 5-6, 7-8 e 9) e machos (lista "macho recria", corrigida por Lucas em 07/12, + "macho desmame 11 12 25" = lote Machos) passam a dizer em que lote do capataz cada animal identificado está (tools/sources.py: `LOTE_ATUAL`). Bezerros nascidos depois das listas com brinco (outubro em diante) ficam no lote da mãe. Vacas com brinco reposto (17, 811, 909, 1458 e PO 134) ficam com o brinco novo e o antigo vai na observação. As listas antigas de julho e agosto vinham com o RFID trocado nas vacas 17, 328, 811, 909 e 1445; a lista nova corrige. A planilha nova "vaca mes 5 e 6" tem a coluna dos números ordenada separada dos RFIDs, por isso a base usa dela só os RFIDs (o par nº ↔ RFID continua o da lista de outubro, que bate com o cadastro mestre). A contagem por lote (lotação) continua a do capataz de 23/10.

**Base de nascimentos atualizada em 07/12/2026** — folhas de outubro (746-791), novembro (800-875) e dezembro (876-896) transcritas das fotos (tools/t_2026_10.txt, t_2026_11.txt, t_2026_12.txt). A coluna S/N das folhas novas entra como raça anotada (S = Simental F1, N = Nelore, P.O = Simental PO). Releituras: 747 = vaca 1501 e 759 = vaca 1457. O 871 tem a mãe anotada pelo brinco 4406 (vaca 672). Os nº 792 a 799 estão escritos abaixo da grade da folha original de outubro. Pela folha original: 767 morreu, 783 está riscado, vaca 667 abortou (out) e vaca PO 139 abortou (nov). Bezerros nascidos depois da contagem de 23/10 em mês sem lote próprio ficam no lote da mãe, e a vaca continua em Prenhadas até o capataz informar o lote novo.

- **Cada pessoa entra com o seu código.** O app abre pedindo o código pessoal de 6 números; depois de entrar uma vez, não pede mais (funciona sem sinal). Sem código dá para preencher registros, que ficam como rascunho no telefone, mas não para salvar no banco, gerar relatórios nem abrir os módulos. A senha da fazenda (4 números) deixou de existir.
- **Usuários e acessos na planilha (back-office).** Aba `usuarios` da planilha do banco: `usuario · nome · codigo · modulos · rol · estado`. O servidor cria a aba sozinho com Lucas e Yasmin (todos os módulos) e Alejandro (mortandade, enfermidade e medicação, transferência de pasto e transferência entre lotes), com códigos aleatórios. Para acrescentar alguém, é só uma linha nova; para cortar o acesso, `estado = inativo`; trocar o código desconecta os telefones da pessoa. A aba `modulos` lista os códigos (`todos`, `mortalidad`, `medicamento`, `transf_pasto`, `transf_lote`, `nacimiento`, `entrada`, `salida`, `reprodutivo`, `pesaje_simple`, `perdida_boton`, `auditoria`, `descarte`, `desmama`, `brincagem`, `guia`, `animal`, `relatorios`, `config`). O app confere os módulos ao abrir com sinal, e o servidor recusa registros de módulos não liberados.
- **Quem registra** vem do usuário que entrou (não há mais lista fixa de nomes).
- **Transferência de pasto e entre lotes sem origem obrigatória.** Se o lote já tem pasto registrado, ele é usado como origem.
- **Pasto pelo mapa.** Todo campo de pasto tem o botão 🗺 Mapa: abre o mapa dos pastos (aproximar com dois dedos ou ＋/－), toca-se no pasto e "Usar este pasto". Escrever o nome continua funcionando, com sugestões.
- **Nascimento: nº sugerido.** O app propõe o próximo número da sequência do ano (o maior nº de bezerro do ano + 1, juntando a base, os registros do telefone e, com sinal, o que já está no banco).
- **Relatório "Lista de nascimentos"**: entre as datas escolhidas, a mesma folha do campo — NÚMERO · MES · SEXO · VACA · S/N — em grade, duas colunas por página, em ordem de número; no fim, o resumo por mês e por raça. O Excel traz as mesmas colunas primeiro e depois brincos, lote e situação.
- Segurança: todas as rotas do servidor que leem ou gravam dados exigem sessão (só `ping`, `base_info` e `login` são livres).

## Novidades da versão 1.4

- **Enfermidade e medicação num registro só.** O botão "Enfermidade e medicação" pergunta primeiro o que se registra: *Enfermidade* (com a pergunta "o animal foi medicado?": sim → protocolo e doses; não → só os animais doentes) ou *Medicação de rotina* (sem enfermidade: vermífugo, vitamina…, com motivo opcional). Os registros antigos de "Enfermidade" continuam abrindo e entrando nos relatórios.
- **Decisão de descarte em lote.** Escolhem-se as vacas uma por uma (ficha e histórico de cada), a decisão vai para a lista da rodada e no fim salva-se tudo junto, num registro só. Se há vacas para descartar, o app pergunta se passam para o lote "Descarte" (ou o lote cujo nome tenha "descarte"). A rodada fica guardada no telefone e na nuvem até ser salva.
- **Relatório "Nascimentos do mês (folha)"** com a estrutura da folha do campo: NÚMERO · MÊS · SEXO · VACA · RAÇA (S = Simental F1, N = Nelore, PO), mês a mês, e depois brinco da vaca e situação. O PDF de cada registro de nascimento começa com essa mesma linha.
- **Correção:** nas linhas de animal (IATF, diagnóstico, enfermidade, transferência entre lotes, medicação) e na lista da brincagem, o botão ✕ ocupava a largura da linha no iPhone e cobria os campos.
- **Servidor (`.gs`) mudou nesta versão:** cole o código novo e publique uma *Nova versão* da implantação (a URL não muda).

## Novidades da versão 1.3

- **Lotes reais do capataz.** Os 14 lotes da contagem de 23/10/2026 (Prenhadas, Mês 1-2 … Mês 10, PO 17A, PO 17C, Touros, Desmama fêmeas, Machos, Fêmeas, Guachera) substituem os lotes sugeridos, cada um com pasto e **contagem por categoria**. A lotação de hoje usa a contagem; os animais da base entram nos lotes onde dá para saber com segurança (vaca pelo mês do parto de 2026, bezerro pelo mês de nascimento, PO, touros pela observação da lista). Desmama, novilhas e machos ficam sem lote até a primeira auditoria.
- **Histórico de lotação desde fev/2024**, reconstruído das trocas de pasto do WhatsApp (337 escritas + 98 inferidas). No Guia da Fazenda, a média de 12 meses e o gráfico de cada pasto já vêm preenchidos; o histórico de movimentos mostra a origem (WhatsApp, inferida, saiu sem aviso).
- **Pastos arrendados para lavoura (21A, 22 e 26)** aparecem no mapa em marrom e ficam fora da área e da lotação (área de pastoreio: 2.655 ha, 31 pastos).
- **Pesos.** Sem pesagem: vaca 410 kg, macho desmamado 315 kg (fêmea desmamada 285, novilha 330, touro 700). Recria com pesagem datada é projetada até hoje com GMD de 700 g/d no verão (dez–fev; 600 em mar e nov; 300 em abr e out) e 100 g/d no inverno (mai–set), ≈ 365 g/d no ano. Nos lotes com contagem, se há animais identificados pesados de uma categoria, vale a média deles.
- **Apelidos de pasto do campo:** 18A/18B/18C → Pasto 18, "27 reserva" → 27, "2" → 2A, "24" → 24A, "25" → 25A.
- **Para regenerar:** `python3 tools/aplicar_estoque.py` aplica `dados/estoque_capataz_*.json` e `dados/historico_whatsapp.json` à base; depois `python3 tools/build_app.py`. A reconstrução do WhatsApp fica em `tools/whatsapp/` (rodar fora do repositório: a conversa não vai para o GitHub).

## Novidades da versão 1.2

- **Servidor e pasta já configurados**: URL `/exec` embutida no app (`DEFAULT_ENDPOINT`) e `FOLDER_ID` no servidor. A URL também
  está em `config.json`: trocar ali (no GitHub) muda o servidor de todos os celulares, sem reinstalar.
- **Atualização sozinha**: a cada abertura (e a cada 15 min) o app lê `version.json` no GitHub; se o build mudou, a versão nova entra
  ao voltar à tela inicial (sem perder rascunhos nem sessões). O `sw.js` busca o `index.html` na rede primeiro. A base de animais nova
  que se sobe no Drive é baixada sozinha (o servidor informa a data do `base_itavera.json`). Servidor: basta *Gerenciar implantações ›
  Nova versão* — a URL não muda.
- **Cópia contínua na nuvem**: rascunhos e registros não publicados sobem no máximo 10–20 s depois de cada mudança; as sessões em
  andamento (auditoria, desmama, brincagem) também. *Recuperar da nuvem* traz as sessões de volta num telefone novo.
- **Quem registra** definido em Configuração não é mais perguntado (aparece "Registra: Lucas · trocar").
- **Sem zoom** de pinça nem de duplo toque no app; o mapa da mortandade tem pinça própria. **Pino fixo** no centro: move-se o mapa.
- **Ícone** da tela inicial com o emblema da Estancia Itavera.
- **Vacinação e auditoria**: vacina escolhida numa lista — Aftosa 1 (Jan/Fev, todo o rebanho), Aftosa 2 (Abr/Mai, só terneiros e
  desmamantes), Brucelose 2 (Abr/Mai, só desmamantes fêmeas e terneiras) ou outra. Quem não é da categoria é contado mas marcado
  "não vacinar". **Sugestões enquanto se digita** (primeiro os do lote, depois os de outros lotes) e **botão OK** ao lado do campo.
- **Brincagem SIAP** (módulo novo): nº do animal com busca ativa + parte fixa e parte variável do brinco; o app confere o número final
  (15 dígitos, código 600/9xx, não repetido na base nem na sessão). Carga massiva pelo CSV da Tru-Test (VID + EID).
- **Medicamento por enfermidade**: primeiro a enfermidade (protocolo de recria 15/05/26 + orientações técnicas de bezerros e vacas,
  ou outra), depois o peso estimado: o app sugere os produtos e calcula as doses; confirma-se a lista, escolhem-se os animais, foto
  opcional. A carga em massa (planilha) continua.
- **Guia da Fazenda** (módulo novo): mapa dos 34 pastos pintado pela lotação hoje e pela média de 12 meses (anualizada quando há menos
  dados): azul sem animais, vermelho < 0,7 UA/ha, amarelo 0,7–1,0, verde 1,0–1,4, verde escuro ≥ 1,4. Um toque: lote, cabeças, UA/ha;
  dois toques: gráfico do histórico. Relatório PDF (mapas, tabela colorida, gráfico mensal, faixas, movimentos) + Excel.

## O que tem nesta pasta

| Arquivo | O que é |
|---|---|
| `index.html` | O app inteiro (um arquivo só, 1,7 MB): interface, bibliotecas (PDF, QR, Excel, mapa) e a **base de animais embutida**. |
| `sw.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | Para instalar na tela inicial e abrir sem sinal. |
| `version.json`, `config.json` | Gerados pelo montador: o build atual (atualização automática) e a URL do servidor (editável no GitHub). |
| `base_itavera.json` | A base de animais, lotes e **pastos (34, com hectares e polígonos do GeoPDF)** — a mesma que vai embutida. Suba na pasta do Drive para o app poder atualizá-la pelo servidor. |
| `servidor_apps_script.gs` | O servidor (Google Apps Script): recebe os registros, guarda no Drive e na planilha, manda e-mail, guarda cópias de segurança. |
| `IMPLANTACAO.md`, `.gitignore` | Passo a passo da implantação (Drive, Apps Script, GitHub Pages, celulares) e o que nunca vai para o repositório. |
| `parts/` e `tools/build_app.py` | Fonte do app por partes (CSS extra, HTML, script em 7 partes) e o montador que gera o `index.html`. |
| `tools/gen_base.py` | Gera `base_itavera.json` a partir do Excel integrado (`Base_Nascimentos_Itavera_v2_integrada.xlsx`) e dos pastos (`geo/out/pastos_itavera.geojson`). |
| `tools/geo_extract.py`, `tools/geo_tabela.py` | Extraem os polígonos do GeoPDF `Mapa_Itavera_2.pdf` (QGIS, SIRGAS 2000 / UTM 21S), calculam as áreas e geram `Itavera_pastos_areas.xlsx` + o GeoJSON dos pastos. |

## Instalação (uma vez)

1. **Servidor.** Crie uma pasta no Google Drive da Itaverá. Em script.google.com crie um projeto, cole `servidor_apps_script.gs`,
   ponha o id da pasta em `CONFIG.FOLDER_ID`. Em *Configurações do projeto › Propriedades do script* crie
   `CLAVE_ITAVERA` (4 números: a senha que o app pede para publicar), `CLAVE_MAESTRA` (opcional) e `MAIL_DEFAULT`
   (e-mail que recebe os registros). Execute `probarConfiguracion` uma vez (aceite as permissões). Implantar › Nova implantação ›
   App da Web › *Executar como: eu · Acesso: qualquer pessoa*. Copie a URL `/exec`.
   **As senhas nunca vão para o GitHub**: ficam nas Propriedades do script. (Os `0000` em CONFIG são só o padrão de fábrica.)
2. **App.** Publique esta pasta num site estático (GitHub Pages, por exemplo). Abra no celular, *Adicionar à tela inicial*.
   Em ⚙ Configuração › Servidor cole a URL `/exec` e toque em *Testar conexão* — ou grave a URL em `DEFAULT_ENDPOINT`
   (parte `parts/app_a.js`) e monte de novo com `python3 tools/build_app.py` para que já venha configurada.
3. **Base no Drive.** Suba `base_itavera.json` na pasta do Drive. Quando a base mudar (nova geração do Excel), gere de novo com
   `tools/gen_base.py`, suba o arquivo, e nos celulares toque em *Configuração › Atualizar a base do servidor*.

## Como o app funciona

- **Início**: `＋ Novo registro`, `📑 Gerar relatório` e os módulos (Vacinação e auditoria · Decisão de descarte · Desmama · Consultar animal).
- **Quem registra**: Alejandro, Lucas ou Yasmin. A fazenda é sempre Itaverá (não se pergunta).
- **Novo registro → O que passou?**
  - *Entrada pasto* e *Saída de animais*: iguais ao app original (caminhões, lacres, COTA por QR, arquivos de balança e bastão,
    conciliação, inconformidades). Só mudaram os títulos: **Nome do lote** e **Nome do pasto**.
  - *Mortandade*: primeiro pergunta **animal vivo ou natimorto**. Vivo → nº do animal; natimorto → nº da mãe. Depois causa,
    fotos (animal e brinco) e GPS/mapa, como antes.
  - *Nascimento*: data, nº da mãe, nº do filho, sexo (M/F), raça (Simental PO · Simental · Nelore). O app avisa se o nº do filho
    já foi usado no ano e cria o bezerro na base (id `AAAA-NNNN`, como no Excel).
  - *Enfermidade*: nº dos animais + tipo (Manco · Diarreia branca · Diarreia preta · Refugo · Outra). Fica antes de Medicamento.
  - *Medicamento*: igual ao original (carga simples ou planilha), com busca de animal por nº.
  - *Transferência de pasto*: nome do lote (puxa o pasto atual e as cabeças), pasto de origem, pasto de destino, cabeças e
    **peso estimado** (para a lotação em UA/ha).
  - *Transferência entre lotes*: nº dos animais (puxa o lote atual), lote de origem, lote de destino, peso estimado.
  - *Protocolo reprodutivo*: **IATF** (vaca + touro, com botão **Replicar** que abre a linha seguinte com o mesmo touro) ou
    **Diagnóstico de gestação** (vaca + prenhe/vazia).
  - *Pesagem* (arquivo da balança) e *Perda de brinco*, mantidos do original.
- **Busca de animal em todo o app**: ao digitar o nº, aparece a lista filtrada da base — vale **anca** (nº marcado), **brinco**
  (SIAP/RFID, pode digitar só o final) ou nº de bezerro da folha. Ao escolher, mostra a **ficha**: o outro número, categoria, raça,
  lote, mãe, partos, último peso, prenhez, enfermidades, decisões… Se o nº não existe, o animal entra como **novo**.
  A mesma anca pode existir no rebanho comercial e no Simental PO, ou em vaca e bezerro: nesse caso a lista pede que se escolha.
- **Vacinação e auditoria**: abre-se **um lote por vez** (o seletor mostra nome, pasto e cabeças esperadas). Caixa grande:
  nº + Enter. Animal esperado no lote → entra identificado (✓). **Se o nº não é deste lote** (é de outro lote, consta como
  morto/vendido, não existe na base ou há vários com o mesmo nº), o app avisa na hora e **anota o nº exatamente como foi lido**,
  sem identificar ninguém — a decisão fica para o final. *Concluir lote* mostra quantos sobraram (anotados) e quais faltaram;
  eles vão ao **purgatório**. Lá, cada **nº anotado** tem botões: *É o animal X* (os candidatos da base, com lote), *Animal novo
  com este nº* e *Erro de leitura*; identificado, o animal passa a "lido em outro lote" e já fica resolvido para o lote onde foi
  lido (desfazer possível). **Quem faltou** se resolve **tocando no cartão e depois no lote** (barra fixa embaixo) ou **arrastando**;
  quem faltou num lote e foi lido/identificado em outro já vem resolvido ("mudou de lote"). *Aceitar sugestões*: anotado com um só
  animal possível = é ele; sem ninguém na base = novo. *Finalizar* salva o registro (publicável como os demais) e atualiza o lote
  de cada animal identificado; nº anotados sem identificar ficam no registro só como números lidos, sem mexer em nenhum animal.
  A auditoria pode ser pausada e retomada.
- **Decisão de descarte**: digite a vaca → ficha completa + **resumo para a decisão** (partos 2025-26, intervalo, filhos e seus
  pesos, score corporal, gestação, notas de refugo/doença) + histórico → *Manter* / *Descartar* (com motivo).
- **Desmama**: acrescente vacas (o app traz o bezerro ao pé) ou bezerros (traz a vaca), ou todas as vacas de um lote; carregue o
  CSV/Excel da balança (os pesos casam pelo brinco) ou digite o peso; marque o **score corporal** (1 a 5) de cada vaca.
- **Relatórios** (Excel, PDF ou os dois; compartilha pelo WhatsApp/e-mail ou salva): estoque por lote; estoque mês a mês por
  categoria (nascimentos, compras, mortes, vendas); mortalidade por categoria e mês; nascimentos por vaca (uma linha por vaca);
  vendas e saídas; pastagem e lotação (UA/ha hoje e média 12 meses — os hectares dos 34 pastos já vêm do mapa);
  enfermidades e medicamentos; reprodução; auditorias e desmamas; base completa. *Atualizar do banco de dados* traz para o
  telefone os registros publicados pelos outros celulares.
- **Aparência**: modo escuro por padrão (Configuração › Aparência: escuro · claro · como o telefone).
- **Local**: a Itaverá fica em Arroyito, Concepción, Paraguai — o app mantém a leitura de COTA/SENACSA por QR e avisa (sem
  bloquear) se um ponto de GPS cai fora do Paraguai ou fora do perímetro da fazenda.
- **Como no original**: tudo o que se escreve é salvo sozinho (rascunhos), *Sair* manda o rascunho ao banco com a senha,
  *Salvar no banco de dados* pede a senha de 4 números (verificada no servidor), registros ficam na fila sem sinal e sobem sozinhos,
  cópias de segurança na nuvem, *Recuperar da nuvem*, editar registro (nova versão), PDF + JSON por registro, exportar/importar.

## A base de animais

Gerada do Excel integrado (`tools/gen_base.py`): 3.587 animais — 1.008 vacas e 97 novilhas (anca + RFID), 1.633 bezerros
2025-26 das folhas (nº da folha, mãe, sexo, raça; 255 com RFID ligado), machos/fêmeas de desmama e recria, touros.
Os **lotes são sugeridos** a partir das planilhas recebidas (cada lista = um grupo); a composição real se confirma na primeira
auditoria. Os **34 pastos** vêm do GeoPDF `Mapa_Itavera_2.pdf` (nome, hectares impressos no mapa, categoria da legenda e
polígono): aparecem em Configuração › Lotes e pastos, no mapa da mortandade (contorno e nome de cada pasto; o app diz em
que pasto cai o ponto) e no relatório de lotação. Qual lote está em qual pasto se informa na primeira transferência de pasto.
Perímetro da fazenda: 4.766 ha; soma dos pastos: 2.980 ha; não existem no mapa os pastos 19 e 20.

Estado do rebanho = base + registros do telefone em ordem de data (nascimentos criam bezerros, mortes marcam, transferências e
auditorias mudam o lote, pesagens guardam pesos, diagnósticos e scores ficam na ficha). Apagar um registro desfaz o efeito.

## Segurança

- Senhas só no servidor (Propriedades do script). O app não guarda nem envia hashes.
- O `index.html` leva a base de animais inteira (números de anca e brinco): não publique o site em lugar público se isso for problema —
  um GitHub Pages de repositório privado atende.
- `servidor_apps_script.gs` deste pacote vem com `FOLDER_ID` vazio e senhas `0000`: troque antes de implantar.

## O que ficou de fora (para a próxima rodada)

- Campos de venda na saída (comprador, preço/kg, preço/cabeça, câmbio) — o relatório de vendas já tem o lugar.
- Lançamento de gastos (controle do gerente) — não há tela ainda.
- Desenhar os polígonos dos pastos no PDF da lotação (os dados já estão na base).
- Área de impressão do histórico de um animal em PDF.
