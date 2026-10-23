# Implantação do app Itaverá — GitHub Pages + Google Apps Script

Três lugares, nesta ordem: **pasta no Google Drive** → **servidor no Apps Script** (precisa do id da pasta) → **app no GitHub Pages** (precisa da URL do servidor). Tudo na conta Google da Itaverá, separada da Rural Bioenergía. Primeira vez: perto de uma hora; atualizações depois: minutos.

| Peça | Onde fica | O que é |
|---|---|---|
| App (`index.html`, `sw.js`, `manifest.webmanifest`, ícones) | GitHub Pages | A página que os celulares instalam; leva a base de animais embutida |
| Servidor (`servidor_apps_script.gs`) | Google Apps Script, publicado como App da Web | Recebe os registros, grava no Drive e na planilha, manda e-mail, guarda cópias, confere a senha |
| Pasta da Itaverá | Google Drive | JSON/PDF de cada registro, a planilha e `base_itavera.json` |
| Senhas e e-mail (`CLAVE_ITAVERA`, `CLAVE_MAESTRA`, `MAIL_DEFAULT`) | Propriedades do script | Nunca vão para o GitHub nem para o celular |

Antes de começar: conta Google da Itaverá, conta GitHub, este pacote descompactado, Git (ou GitHub Desktop), Python 3 (para remontar o `index.html`), a senha de 4 números escolhida e o e-mail que receberá os registros.

## Parte A — Google Drive (5 min)

1. Em drive.google.com, **com a conta da Itaverá**, crie a pasta `Itavera - Manejo`.
2. Abra a pasta e copie o id da barra de endereço: em `https://drive.google.com/drive/folders/1AbC...xyz` é tudo depois de `folders/` (33 letras e números). Vai em `CONFIG.FOLDER_ID` na Parte B.
3. Suba `base_itavera.json` para dentro da pasta (é o que o app baixa em *Configuração › Atualizar a base do servidor*).
4. Não crie a planilha: o servidor cria sozinho `Itaverá · Registros de manejo (banco de dados)` na primeira execução. Para usar uma já existente, ponha o id dela em `CONFIG.SHEET_ID`.

## Parte B — Servidor no Apps Script (20 min)

**B1. Projeto e código.** script.google.com › *Novo projeto* › nome `Servidor Itaverá`. Apague `Código.gs`, cole o conteúdo de `servidor_apps_script.gs`, salve. No bloco `const CONFIG = {` troque `FOLDER_ID: 'COLE_AQUI_O_ID_DA_PASTA_DO_DRIVE'` pelo id da Parte A. `SHEET_ID` fica vazio. Não escreva senhas aqui.

**B2. Propriedades do script.** Engrenagem *Configurações do projeto* › *Propriedades do script* › *Adicionar*:

| Propriedade | Valor | Serve para |
|---|---|---|
| `CLAVE_ITAVERA` | 4 números | Senha que o app pede ao publicar (verificada no servidor) |
| `CLAVE_MAESTRA` | 4 números, diferentes | Administração (apagar cópias, recuperar da nuvem); opcional |
| `MAIL_DEFAULT` | e-mail | Recebe cada registro com PDF e JSON |

Os `0000` que ficaram em `CONFIG` são só o padrão de fábrica; com as propriedades criadas eles nunca são usados.

**B3. Autorizar e testar por dentro.** No seletor de função escolha `probarConfiguracion` › *Executar* › *Revisar permissões* › conta da Itaverá › (se aparecer "app não verificado": *Avançado* › *Acessar Servidor Itaverá*) › *Permitir*. No *Registro de execução* devem aparecer `Pasta: ... -> https://...` e `Planilha: ... -> https://...`. `ATENÇÃO: troque a senha` = propriedade `CLAVE_ITAVERA` não salva; `AVISO: ainda não há base_itavera.json` = falta o passo A3.

**B4. Publicar como App da Web.** *Implantar* › *Nova implantação* › tipo *App da Web* › Descrição `Itavera v1.1` · **Executar como: Eu** · **Quem pode acessar: Qualquer pessoa** (obrigatório: os celulares não estão logados no Google; a proteção é a senha de 4 números) › *Implantar* › copie a **URL do app da Web** (`https://script.google.com/macros/s/AKfycb.../exec`).

**B5. Testar por fora.** Cole a URL `/exec` numa aba anônima: a resposta certa é `{"ok":true,"mensaje":"servidor Itaverá v1.0 (use POST)",...}`. Página de login do Google = a implantação não ficou como *Qualquer pessoa* (Implantar › Gerenciar implantações › lápis › corrigir). Com terminal:

```bash
curl -sL -X POST 'https://script.google.com/macros/s/AKfycb.../exec' -d '{"tipo":"ping"}'
# {"ok":true,"mensaje":"servidor Itaverá pronto (v1.0)"}
```

## Parte C — App no GitHub Pages (20 min)

**C1. Gravar a URL do servidor no app e remontar.** Em `parts/app_a.js`, linha 25: `const DEFAULT_ENDPOINT = 'https://script.google.com/macros/s/AKfycb.../exec';` (e, se quiser, `DEFAULT_MAIL`). Depois `python3 tools/build_app.py` (saída `index.html 1645 KB`; não precisa de internet) e apague `parts/_app_all.js`. Sem Python, pule: a URL se cola em cada celular em *Configuração › Servidor*.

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

**C4. Depois de qualquer mudança no app.** O `sw.js` guarda o `index.html` no celular e só o troca quando o nome do cache muda: a cada `index.html` novo, suba `const CACHE = 'manejo-itavera-v3'` (v4, v5…) em `sw.js` e `APP_VERSION` em `parts/app_a.js`.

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
| O app | Editar `parts/*` → subir `APP_VERSION` (`parts/app_a.js`) e `CACHE` (`sw.js`) → `python3 tools/build_app.py` → `node --check parts/_app_all.js` (opcional) → `git add . && git commit && git push` | Na segunda abertura com sinal (o service worker troca o cache em segundo plano) |
| A base de animais | `python3 tools/gen_base.py` (gera `base_itavera.json` e `parts/base.js`) → remontar e publicar como acima → substituir `base_itavera.json` na pasta do Drive | Na hora, por *Configuração › Atualizar a base do servidor*; ou com o app novo |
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
| Celular na versão antiga após o push | `CACHE` do `sw.js` não mudou | Subir `CACHE` e publicar de novo; fechar e abrir o app duas vezes |
| Pages dá 404 logo após ligar | Build ainda não terminou | Esperar 1–2 min; conferir branch `main` e pasta `/ (root)` |
| `probarConfiguracion` reclama de `FOLDER_ID` | Id colado com `?usp=sharing` ou sem aspas | Só o id (33 caracteres) entre aspas simples |
| Mapa sem imagem de fundo | Sem sinal | Normal: os 34 pastos continuam desenhados |

Cópias de segurança: cada telefone manda uma cópia dos seus registros para `respaldos_telefones/` na pasta do Drive; *Recuperar da nuvem* traz tudo de volta num aparelho novo. A planilha do Drive é o banco de dados mestre.
