# Implantação do app Itavera (v1.6) — GitHub Pages + Google Apps Script

> **v1.6 (sincronização entre telefones) — o servidor mudou:** 1) cole o `.gs` novo no Apps Script e salve; 2) **Implantar › Gerenciar implantações › lápis › Nova versão** (a URL não muda); 3) suba esta pasta no GitHub. Ordem importa: com o app novo e o servidor velho, o início mostra «⚠ Não foi possível sincronizar (o servidor ainda é a versão anterior)», mas salvar no banco continua funcionando. A planilha ganha sozinha a coluna `usuario` nas abas `registros` e `respaldos` (os registros antigos, sem ela, são reconhecidos pelo nome de quem registrou).
>
> **v1.5 (usuários):** 1) cole o `.gs` novo no Apps Script, salve e rode **criarUsuarios** uma vez (cria as abas `usuarios` e `modulos` na planilha e mostra no registro de execução os códigos de Lucas, Yasmin e Alejandro); 2) **Implantar › Gerenciar implantações › lápis › Nova versão** (a URL não muda); 3) push desta pasta no GitHub; 4) se ainda não subiu, substitua `base_itavera.json` na pasta do Drive. Os códigos e os módulos de cada pessoa se mudam direto na aba `usuarios`. As Propriedades `CLAVE_ITAVERA` e `CLAVE_MAESTRA` não são mais usadas e podem ser apagadas; `FIRMA_SECRETO` é criada sozinha (não apague: invalidaria todas as sessões).
>
> Na v1.2 a pasta do Drive (`15RXuV2L6YFfN01rDFs8Ecr6fEWKYtoKH`) já está no servidor e a URL `/exec` já está no app e no `config.json`. Falta: colar o `.gs` novo, criar as Propriedades do script, publicar uma nova versão da implantação e subir esta pasta no GitHub.

Três lugares, nesta ordem: **pasta no Google Drive** → **servidor no Apps Script** (precisa do id da pasta) → **app no GitHub Pages** (precisa da URL do servidor). Tudo na conta Google da Itaverá, separada da Rural Bioenergía. Primeira vez: perto de uma hora; atualizações depois: minutos.

| Peça | Onde fica | O que é |
|---|---|---|
| App (`index.html`, `sw.js`, `manifest.webmanifest`, ícones) | GitHub Pages | A página que os celulares instalam; leva a base de animais embutida |
| Servidor (`servidor_apps_script.gs`) | Google Apps Script, publicado como App da Web | Recebe os registros, grava no Drive e na planilha, manda e-mail, guarda cópias, confere a senha |
| Pasta da Itaverá | Google Drive | JSON/PDF de cada registro, a planilha e `base_itavera.json` |
| Usuários e códigos pessoais | Aba `usuarios` da planilha | Nunca vão para o GitHub nem ficam no código; e-mail em `MAIL_DEFAULT` (Propriedades do script) nem para o celular |

Antes de começar: conta Google da Itaverá, conta GitHub, este pacote descompactado, Git (ou GitHub Desktop), Python 3 (para remontar o `index.html`), a senha de 4 números escolhida e o e-mail que receberá os registros.

## Parte A — Google Drive (5 min)

1. Em drive.google.com, **com a conta da Itaverá**, crie a pasta `Itavera - Manejo`.
2. Abra a pasta e copie o id da barra de endereço: em `https://drive.google.com/drive/folders/1AbC...xyz` é tudo depois de `folders/` (33 letras e números). Vai em `CONFIG.FOLDER_ID` na Parte B.
3. Suba `base_itavera.json` para dentro da pasta (é o que o app baixa em *Configuração › Atualizar a base do servidor*).
4. Não crie a planilha: o servidor cria sozinho `Itaverá · Registros de manejo (banco de dados)` na primeira execução. Para usar uma já existente, ponha o id dela em `CONFIG.SHEET_ID`.

## Parte B — Servidor no Apps Script (20 min)

**B1. Projeto e código.** script.google.com › *Novo projeto* › nome `Servidor Itaverá`. Apague `Código.gs`, cole o conteúdo de `servidor_apps_script.gs`, salve. O `FOLDER_ID` já vem preenchido com a pasta da Itavera (`15RXuV2L6YFfN01rDFs8Ecr6fEWKYtoKH`). `SHEET_ID` fica vazio. Não escreva senhas aqui. **Se o projeto já existe**, só substitua o código e publique uma nova versão (B4, "Atualização").

**B2. Propriedades do script.** Engrenagem *Configurações do projeto* › *Propriedades do script* › *Adicionar*:

| Propriedade | Valor | Serve para |
|---|---|---|
| `usuarios` (aba da planilha) | uma linha por pessoa | Código pessoal de 6 números, módulos liberados e estado (v1.5; criada por `criarUsuarios`) |
| `MAIL_DEFAULT` | e-mail | Recebe cada registro com PDF e JSON |
| `ALERTA_EMAIL` (opcional) | e-mail | Recebe o aviso de registros parados (v1.8); sem ela vai para o `MAIL_DEFAULT` |

Os `0000` que ficaram em `CONFIG` são só o padrão de fábrica; com as propriedades criadas eles nunca são usados.

**B3. Autorizar e testar por dentro.** No seletor de função escolha `probarConfiguracion` › *Executar* › *Revisar permissões* › conta da Itaverá › (se aparecer "app não verificado": *Avançado* › *Acessar Servidor Itaverá*) › *Permitir*. No *Registro de execução* devem aparecer `Pasta: ... -> https://...` e `Planilha: ... -> https://...`. `ATENÇÃO: troque a senha` = propriedade `CLAVE_ITAVERA` não salva; `AVISO: ainda não há base_itavera.json` = falta o passo A3.

**B3b. Aviso de registros parados (v1.8, uma vez).** No seletor de função escolha `instalarAvisoPendentes` › *Executar* › aceite as permissões novas (enviar e-mail e rodar em segundo plano). Ela cria o gatilho de hora em hora de `vigiarPendentes`, que manda um e-mail quando um registro completo fica mais de 6 h no telefone sem chegar ao banco. Conferir em *Acionadores* (ícone do relógio): uma linha `vigiarPendentes · De hora em hora`.

**B4. Publicar como App da Web.** *Atualização (já implantado):* Implantar › Gerenciar implantações › lápis › Versão: **Nova versão** › Implantar — a URL `/exec` continua a mesma e os celulares não precisam de nada. *Primeira vez:* *Implantar* › *Nova implantação* › tipo *App da Web* › Descrição `Itavera v1.1` · **Executar como: Eu** · **Quem pode acessar: Qualquer pessoa** (obrigatório: os celulares não estão logados no Google; a proteção é a senha de 4 números) › *Implantar* › copie a **URL do app da Web** (`https://script.google.com/macros/s/AKfycb.../exec`).

**B5. Testar por fora.** Cole a URL `/exec` numa aba anônima: a resposta certa é `{"ok":true,"mensaje":"servidor Itaverá v1.0 (use POST)",...}`. Página de login do Google = a implantação não ficou como *Qualquer pessoa* (Implantar › Gerenciar implantações › lápis › corrigir). Com terminal:

```bash
curl -sL -X POST 'https://script.google.com/macros/s/AKfycb.../exec' -d '{"tipo":"ping"}'
# {"ok":true,"mensaje":"servidor Itaverá pronto (v1.0)"}
```

## Parte C — App no GitHub Pages (20 min)

**C1. URL do servidor.** Já está gravada (`DEFAULT_ENDPOINT` em `parts/app_a.js` e `config.json`). Se um dia a URL mudar (nova implantação), edite só o `config.json` no GitHub: todos os celulares passam a usar a nova sem reinstalar.

**C2. Repositório.** github.com › *New repository* › `itavera-manejo`, *Private*, sem README e sem .gitignore (o pacote já traz). Então:

```bash
cd itavera_manejo_v1.1
git init -b main
git add .
git status            # nada de senhas, nada de planilhas de origem
git commit -m "Manejo Itavera v1.1"
git remote add origin https://github.com/SEU_USUARIO/itavera-manejo.git
git push -u origin main
```

Entra: `index.html`, `sw.js`, `manifest.webmanifest`, ícones, `base_itavera.json`, `README.md`, `IMPLANTACAO.md`, `.gitignore`, `servidor_apps_script.gs` (cópia com `FOLDER_ID` vazio e `0000`), `parts/`, `tools/`, `geo/`. Não entra nunca: senhas reais, o `FOLDER_ID` real, as planilhas de origem da base, `parts/_app_all.js`, `__pycache__/` (o `.gitignore` barra estes últimos).

**C3. Ligar o Pages.** *Settings › Pages › Source: Deploy from a branch › `main` · `/ (root)` › Save*. Em 1–2 minutos: *Your site is live at `https://SEU_USUARIO.github.io/itavera-manejo/`*. Abra no computador: tela escura com **Novo registro** e **Gerar relatório**; em ⚙ Configuração › Servidor, *Testar conexão* responde `servidor Itaverá pronto`.

Pages em repositório **privado** exige GitHub Pro ou Team (conta gratuita só publica repositório público). Em qualquer caso **o site é público para quem tiver o endereço** (restringir o site só no GitHub Enterprise); "privado" protege o código e o histórico. O `index.html` leva anca e brinco do rebanho: o endereço não é divulgado, não há dados pessoais e nada se grava sem a senha. Site fechado por login: Cloudflare Pages + Cloudflare Access (gratuito até 50 usuários), publicando o mesmo repositório.

**C4. Depois de qualquer mudança no app.** Rode `python3 tools/build_app.py` (gera `index.html` e um `version.json` com build novo) e faça o push. Os celulares comparam o `version.json` ao abrir e a cada 15 min e entram na versão nova sozinhos, ao voltar à tela inicial. Não é preciso apagar o app nem mexer no `sw.js` (ele busca o `index.html` na rede primeiro).

## Parte D — Celulares (5 min por aparelho)

1. Abra a URL do Pages no **Chrome** (Android) ou **Safari** (iPhone — tem de ser o Safari).
2. Instale: Android › ⋮ › *Instalar app*; iPhone › Compartilhar › *Adicionar à Tela de Início*. Abra sempre pelo ícone **Itaverá**.
3. ⚙ Configuração: *Quem registra normalmente*; *Aparência* (já vem escuro); em *Servidor*, se a URL não foi embutida, cole-a e toque em **Testar conexão** (`servidor Itaverá pronto`).
4. Teste completo: Novo registro › Enfermidade › um animal › *Salvar no banco de dados* › senha. O registro fica **Publicado**, chega por e-mail (PDF + JSON) e aparece na aba `registros` da planilha.
5. *Configuração › Atualizar a base do servidor* → data da base, `3.587 animais · 16 lotes · 34 pastos`.
6. Repita nos outros telefones (Alejandro, Lucas, Yasmin). A senha não fica guardada em nenhum deles.

## Parte E — Atualizações futuras

| O que mudou | Passos | Chega ao celular |
|---|---|---|
| O app | Editar `parts/*` → `python3 tools/build_app.py` → `node --check parts/_app_all.js` (opcional) → `git add . && git commit && git push` | Sozinho: em até 2 min (ou na próxima abertura), ao voltar à tela inicial |
| Lotes / contagem do capataz | Novo `dados/estoque_capataz_AAAA-MM-DD.json` → `python3 tools/aplicar_estoque.py` → `python3 tools/build_app.py` → push; subir também `base_itavera.json` para a pasta do Drive | Sozinho, como o app |
| A base de animais | `python3 tools/gen_base.py` (gera `base_itavera.json` e `parts/base.js`) → substituir `base_itavera.json` na pasta do Drive (e, se quiser, remontar e publicar o app) | Sozinho: o app pergunta a data da base ao servidor e baixa a nova (a cada abertura e a cada hora) |
| O servidor (`.gs`) | Colar o código novo no editor › salvar › **Implantar › Gerenciar implantações › lápis › Versão: Nova versão › Implantar** | Imediato; a URL `/exec` não muda |

Nunca use *Nova implantação* para atualizar o servidor: cria outra URL e os celulares continuariam na antiga. Rode `probarConfiguracion` antes de implantar uma versão nova. Senha vazada: troque só a propriedade `CLAVE_ITAVERA` (vale no instante). O servidor bloqueia 15 minutos após 8 tentativas erradas (`MAX_FALLOS`).

## Segurança e problemas comuns

Regra única: **senha só no servidor**. O app não guarda senha nem hash; cada publicação manda os 4 números ao `/exec`. Antes de cada `git push`, `git status` deve listar só arquivos do app.

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| *Testar conexão* falha / `/exec` abre login do Google | Implantação não está como *Qualquer pessoa*, ou URL `/dev` em vez de `/exec` | Gerenciar implantações › lápis › acesso *Qualquer pessoa*; copiar a URL `/exec` |
| Registro fica **Pendente** com sinal | URL errada no celular ou servidor sem autorização | *Testar conexão*; rodar `probarConfiguracion` e aceitar permissões |
| "Senha incorreta" com a senha certa | Propriedade com espaço/não salva; ou bloqueio de 15 min | Reescrever a propriedade (4 dígitos); esperar 15 minutos |
| E-mail não chega, planilha recebe | `MAIL_DEFAULT` vazio ou cota do Gmail (100/dia em conta gratuita) | Conferir a propriedade; o registro está salvo no Drive |
| Celular na versão antiga após o push | O GitHub Pages ainda serve a versão anterior (cache de até 10 min) ou o app está fora da tela inicial | Esperar alguns minutos e voltar à tela inicial; o aviso "Nova versão disponível" tem *Atualizar agora* |
| Pages dá 404 logo após ligar | Build ainda não terminou | Esperar 1–2 min; conferir branch `main` e pasta `/ (root)` |
| `probarConfiguracion` reclama de `FOLDER_ID` | Id colado com `?usp=sharing` ou sem aspas | Só o id (33 caracteres) entre aspas simples |
| Mapa sem imagem de fundo | Sem sinal | Normal: os 34 pastos continuam desenhados |

Cópias de segurança: cada telefone manda uma cópia dos seus registros para `respaldos_telefones/` na pasta do Drive; *Recuperar da nuvem* traz tudo de volta num aparelho novo. A planilha do Drive é o banco de dados mestre.
