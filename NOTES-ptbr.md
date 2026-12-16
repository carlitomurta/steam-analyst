> 🇺🇸 [English](./NOTES.md) · 🇧🇷 Português

# Notas de setup: passo a passo

Tudo o que você precisa para rodar o Steam Analyst na sua máquina, de nenhuma conta criada até um chat respondendo com gráficos. Reserve uns 20 minutos, a maior parte esperando downloads e a ingestão.

## 1. Ferramentas na sua máquina

- **Node 26.** O repo tem um `.nvmrc`, então com o [nvm](https://github.com/nvm-sh/nvm) instalado:
  - `nvm install` (só na primeira vez), depois `nvm use` na pasta do repo
  - confira com `node -v` (precisa mostrar `v26.x`). O Node 26 roda os scripts TypeScript nativamente, sem etapa de build
- **uv**, que roda o servidor MCP oficial do ClickHouse via `uvx`:
  - macOS/Linux: `curl -LsSf https://astral.sh/uv/install.sh | sh`
  - Windows e outras opções: [docs.astral.sh/uv](https://docs.astral.sh/uv/getting-started/installation/)
  - confira com `uvx --version`
- **Dependências:** `npm ci`
  - instala as versões exatas do `package-lock.json` e nunca o reescreve, então você recebe os mesmos pacotes com que o projeto foi testado (o `npm install` pode resolver versões mais novas; use só para adicionar ou atualizar um pacote)

## 2. Baixe o dataset da Steam (Kaggle)

- Crie uma conta gratuita em [kaggle.com](https://www.kaggle.com) (ou faça login)
- Abra [kaggle.com/datasets/fronkongames/steam-games-dataset](https://www.kaggle.com/datasets/fronkongames/steam-games-dataset)
- Clique em **Download** → **Download dataset as zip** (~315 MB)
- Descompacte e mova **apenas o `games.json`** (~1 GB) para a pasta [`data/`](./data) que já vem no repo, para que fique em `data/games.json`
  - tudo dentro de `data/` está no gitignore (só o `data/.gitkeep` vazio é versionado), então o arquivo nunca vai para o git
  - o CSV que vem no mesmo zip não é usado
- Prefere o terminal? Com a [Kaggle CLI](https://github.com/Kaggle/kaggle-api) e seu token de API em `~/.kaggle/kaggle.json`:
  - `kaggle datasets download fronkongames/steam-games-dataset -p data --unzip`

## 3. Crie um serviço no ClickHouse Cloud

- Cadastre-se em [clickhouse.cloud](https://clickhouse.cloud). O trial gratuito é suficiente para este projeto, sem cartão de crédito para começar
- Clique em **New service**
  - provedor e região: qualquer um; escolha o mais próximo de você para ter menos latência
  - tier: a opção menor/de desenvolvimento sobra para ~140 mil jogos
- **Salve a senha do usuário `default`** que aparece logo depois de criar o serviço. Ela é mostrada uma vez só (dá para resetar depois em **Settings** → **Reset password**)
- Pegue a URL: clique em **Connect** → escolha **HTTPS** → copie o host com a porta, ex: `https://abc123.us-east-1.aws.clickhouse.cloud:8443`

## 4. Pegue uma chave do OpenRouter

- Crie uma conta em [openrouter.ai](https://openrouter.ai)
- Vá em [openrouter.ai/keys](https://openrouter.ai/keys) → **Create key** → copie a chave (`sk-or-v1-...`)
- Os modelos do [`config.ts`](./config.ts) são os `:free`, então não precisa de crédito. Modelos gratuitos têm rate limit; o app faz fallback para o próximo modelo automaticamente

## 5. Preencha o `.env`

- `cp .env.example .env`
- Preencha cada variável:
  - `OPENROUTER_API_KEY`: a chave do passo 4
  - `CLICKHOUSE_URL`: a URL HTTPS do passo 3, com `https://` e `:8443`
  - `CLICKHOUSE_ADMIN_USER`: `default` (só os scripts de setup usam)
  - `CLICKHOUSE_ADMIN_PASSWORD`: a senha do `default` do passo 3
  - `CLICKHOUSE_AGENT_PASSWORD`: invente uma senha nova para o usuário somente leitura `steam_agent`, que o app e o servidor MCP usam. O ClickHouse Cloud exige **12+ caracteres com maiúscula, minúscula, número e símbolo**
    - para gerar uma (144 bits aleatórios, mais um sufixo que garante todos os tipos de caractere):

      ```bash
      node -e "console.log(require('node:crypto').randomBytes(18).toString('base64url') + 'Aa1!')"
      ```
- O [`lib/env.ts`](./lib/env.ts) valida o arquivo inteiro na primeira vez que um segredo é lido. Se faltar algo ou estiver errado, você recebe um único erro listando todos os problemas, em vez de uma falha enigmática mais tarde

## 6. Crie o banco

- `npm run db:setup`
  - cria o banco `steam` e a tabela raw (`db/001_tables.sql`)
  - cria o usuário somente leitura `steam_agent` com seus limites e quota (`db/003_readonly_user.sql`)
- A saída esperada termina indicando `npm run ingest` como próximo passo

## 7. Faça a ingestão dos dados

- `npm run ingest`
  - envia o `data/games.json` em streaming, em lotes, para `steam.games_raw` (memória constante, o arquivo nunca é carregado inteiro)
  - depois roda o ELT dentro do ClickHouse: `db/002_transform.sql` monta a tabela limpa `games` e `db/004_relations.sql` monta `game_tags`, `game_packages`, `companies`, `companies_dict` e `tag_pairs`
  - mostra no final a quantidade de linhas e o tamanho de cada tabela
- Leva alguns minutos, a maior parte em upload. Deixe rodando até aparecer o resumo das tabelas e `✅ Ingest finished`: as tabelas que o app usa só são criadas depois do upload, então uma execução interrompida (Ctrl+C, terminal fechado, uma ferramenta com timeout de 2 minutos) deixa só a [`games_raw`](./db/001_tables.sql#L5)
- Rodar de novo começa do zero e reconstrói tudo

### Por que os dados foram modelados assim

O objetivo: responder a maioria das perguntas em milissegundos com queries prontas **e** ainda deixar o agente escrever SQL complexo (JOINs, coocorrência, histórico de empresas) quando a pergunta vai além delas. Estas são as decisões que tornam as duas coisas possíveis:

- **ELT, não ETL.** O Node só transporta: cada jogo entra em `games_raw` como uma string JSON (comprimida com `ZSTD(3)`). Toda a limpeza acontece em SQL dentro do ClickHouse ([`002_transform.sql`](./db/002_transform.sql)), então corrigir uma regra significa rodar o SQL de novo, não reenviar 1 GB
- **Uma tabela larga para o caso comum.** `games` tem uma linha por jogo, com arrays (`genres`, `tags`, `publishers`...) e colunas derivadas (`owners_mid`, `score`, `est_revenue`, `playtime_hours`). Armazenamento colunar + `arrayJoin`/`has()` responde rankings e tendências sem nenhum JOIN. O `ORDER BY (release_year, app_id)` faz os filtros por ano pularem partes inteiras da tabela
- **As regras de limpeza ficam no SQL.** Linhas sem nome ou sem data válida, builds de playtest sem desenvolvedora e lançamentos futuros são descartados. Outliers (preços de piada de US$ 999, spam de conquistas, tempos de jogo impossíveis) são mantidos, mas o [`config.ts`](./config.ts) os deixa fora de médias e eixos
- **Tabelas relacionadas só onde o grão muda.** Um JOIN no ClickHouse guarda o lado direito em memória, então ele fica reservado para dados que não cabem na linha larga:
  - [`game_tags`](./db/004_relations.sql#L12): jogo × tag **com os votos da comunidade** (a tabela larga guarda só os nomes), `ORDER BY (tag, app_id)` para que "jogos da tag X" leia um intervalo contíguo
  - [`game_packages`](./db/004_relations.sql#L40): jogo × opção de compra. O texto da loja ("Nome - $9.99 $1.99", ou seja, preço cheio e depois o promocional) é separado em SQL em `option_name`, `kind` (base, edition, bundle, soundtrack, subscription, commercial_license), `regular_price`, `sale_price` e `discount_pct`. Os preços são uma foto do dia da coleta, e o `kind` é uma heurística a partir do nome e da posição da opção na página. 95% dos jogos têm uma única opção base
  - [`companies`](./db/004_relations.sql#L104): uma linha por empresa com jogos desenvolvidos/publicados, primeiro e último ano e receita, pré-calculados uma vez
- **Materialized view para coocorrência.** A [`tag_pairs_mv`](./db/002_transform.sql#L70) é um gatilho de insert em `games`: cada lote gera todos os pares de tags de cada jogo, nas duas direções, em `tag_pairs` (`SummingMergeTree`, que soma em segundo plano as linhas com a mesma chave). "O que combina com roguelike?" vira `WHERE tag_a = 'Rogue-like' GROUP BY tag_b` sobre ~150 mil linhas, em vez de um self-JOIN sobre mais de 1 milhão de linhas de tags. Sempre `sum()` + `GROUP BY`: linhas ainda não mescladas podem se repetir
- **Dicionário para lookups.** O [`companies_dict`](./db/004_relations.sql#L141) (`COMPLEX_KEY_HASHED`) mantém `companies` em memória, então `dictGet('steam.companies_dict', 'first_year', publisher)` enriquece milhões de linhas sem JOIN. O usuário somente leitura precisa de [`GRANT dictGet`](./db/003_readonly_user.sql#L24) para isso
- **O schema se documenta sozinho.** Toda tabela e coluna tem um `COMMENT` com seu significado e chaves de JOIN. O [`describe_schema`](./lib/tools/index.ts#L22) lê esses comentários de `system.tables`/`system.columns` ([`describeSchema`](./lib/queries/schema.ts#L62)), então mudar o `.sql` muda o que o modelo sabe, sem prompt para manter sincronizado
- **Quem impõe os limites é o banco, não o prompt.** O SQL do agente roda como [`steam_agent`](./db/003_readonly_user.sql#L17): somente leitura, `SELECT` só em `steam.*`, 5 s, 10 mil linhas de resultado, limites de memória e de memória de JOIN, e uma quota por hora ([`003_readonly_user.sql`](./db/003_readonly_user.sql))

## 8. Confira se está tudo funcionando

- `npm test`: camada de dados, guardrails, schema/JOINs, tools e drill-down contra o seu serviço no Cloud. Sem LLM envolvido, então é rápido e de graça
  - antes, ele confere se o banco está pronto (`npm run check-db`): se o `db:setup` ou o `ingest` não terminou, você recebe uma única mensagem dizendo qual passo rodar, em vez de dezenas de falhas `Unknown table`
- Opcional: `npm run eval` manda perguntas reais para cada modelo gratuito e confere qual tool ele escolhe. Use para reordenar `config.llm.models` no [`config.ts`](./config.ts)
- Opcional: `npm run qa` roda conversas inteiras (as sugestões iniciais e follow-ups de vários turnos) pelo mesmo loop de agente do app e reporta as tools e gráficos usados, inputs inválidos de tool e falhas de SQL

## 9. Rode o app

- `npm run dev` e abra [localhost:3000](http://localhost:3000)
- A interface começa em português (pt-BR). Troque para inglês ou espanhol pela bandeira no cabeçalho; o modelo responde no idioma selecionado
- Teste as perguntas da demo no [README](./README.md#demo-script)

## Solução de problemas

- **A primeira requisição ou teste dá timeout (`Timeout error`).** Serviços de trial e de desenvolvimento hibernam depois de um tempo e levam ~30 s para acordar. Rode de novo
- **O `db:setup` falha com erro de senha.** O `CLICKHOUSE_AGENT_PASSWORD` não atende à regra de força acima; o [`lib/env.ts`](./lib/env.ts) deve pegar isso antes do ClickHouse
- **`Authentication failed` no app.** Você mudou o `CLICKHOUSE_AGENT_PASSWORD` depois de rodar o `db:setup`. Rode `npm run db:setup` de novo para atualizar o usuário
- **Conexão recusada / host inacessível.** Falta `https://` ou `:8443` na URL, ou o serviço não existe mais no ClickHouse Cloud
- **`uvx: command not found`.** Instale o uv (passo 1) e abra um terminal novo para ele entrar no seu `PATH`
- **A primeira pergunta com SQL é lenta.** Na primeira execução, o `uvx` baixa o `mcp-clickhouse`. As próximas reaproveitam o cache
- **`429` / rate limit do OpenRouter.** Os modelos gratuitos são compartilhados. Espere um minuto ou reordene os modelos no [`config.ts`](./config.ts)
- **`data/games.json not found`.** Confira o caminho: o arquivo precisa estar exatamente em `data/games.json`, não dentro de uma subpasta do zip

## Conceitos que vale conhecer antes de mexer no código

- **O schema zod é o que o modelo pode pedir.** Enums fechados (métricas, dimensões, variantes) impedem SQL inventado; mensagens de erro claras deixam o modelo se corrigir sozinho ([`rankByInput`](./lib/tools/rank-by.ts#L16))
- **O `execute` entrega todas as linhas para a UI.** Ele chama as funções prontas de [`lib/queries`](./lib/queries) e repassa o `abortSignal`, para que o botão de parar cancele a query no ClickHouse ([`execute`](./lib/tools/rank-by.ts#L36))
- **O `toModelOutput` entrega só um resumo para o modelo.** Menos tokens, respostas mais rápidas e menos números inventados ([`toModelOutput`](./lib/tools/rank-by.ts#L57) → [`summarizeForModel`](./lib/tools/model-output.ts#L12))
- **O toolkit é a generative UI.** O nome da tool no servidor liga o resultado dela ao componente React de mesmo nome ([`toolkit`](./components/tools/toolkit.tsx#L106))
- **O drill-down pula o LLM.** Clicar em qualquer gráfico, inclusive os de SQL livre, abre os jogos daquele item via [`/api/drilldown`](./app/api/drilldown/route.ts), e o rodapé mostra os milissegundos reais do ClickHouse. No SQL livre, o modelo diz em [`chart.drilldown`](./lib/tools/run-query.ts#L86) o que é a coluna x e quais filtros a query usou, e o [`drilldownFor`](./components/tools/sql/chart-spec.ts#L252) transforma o clique em filtros. "Perguntar ao agente" no painel é o jeito explícito de mandar uma nova pergunta
- **Os follow-ups sabem o que está na tela.** Os drill-downs que o usuário abriu vão junto com a próxima mensagem ([`useUiContext`](./components/tools/drilldown/ui-context.ts#L12), filtrado no servidor pelo [`recentClicks`](./lib/agent/ui-context.ts#L23)), então "o que esses jogos têm em comum?" se refere à lista clicada
- **Dicas de apresentação nunca derrubam uma chamada de tool.** Um tipo de gráfico inválido, fatias demais na pizza ou um limite fora do intervalo caem num fallback ou são ajustados ([`.catch`](./lib/tools/run-query.ts#L48), [`lenientInt`](./lib/tools/lenient.ts#L5)) em vez de jogar fora uma boa resposta
- **Quem protege o banco é o ClickHouse, não o prompt.** O `steam_agent` é somente leitura, só pode fazer `SELECT` em `steam.*` e tem limites de tempo, linhas, memória e quota ([`steam_agent_profile`](./db/003_readonly_user.sql#L4))
