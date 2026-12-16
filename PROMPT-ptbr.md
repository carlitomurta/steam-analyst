> 🇺🇸 [English](./PROMPT.md) · 🇧🇷 Português

# Recrie o Steam Analyst com um agente de IA

Este arquivo permite reconstruir este app do zero com o Claude Code (ou qualquer agente de código), usando a mesma stack e os mesmos componentes.

## Como construímos

Planejamos o app original com a skill [**grill-me**](https://github.com/mattpocock/skills/blob/main/skills/productivity/grill-me/SKILL.md), do [Matt Pocock](https://github.com/mattpocock) ([mattpocock/skills](https://github.com/mattpocock/skills)). Em vez de sair escrevendo código, o agente te entrevista uma pergunta por vez, sempre com a resposta que ele recomenda, até o plano não ter mais nenhuma decisão em aberto: quais tools o modelo recebe, o que o banco protege sozinho, o que a UI renderiza, como o drill-down funciona sem o LLM. Só então ele escreve código.

Instale antes de começar:

```bash
npx skills@latest add mattpocock/skills
```

Quando o instalador perguntar quais skills instalar, escolha `grill-me` (ela roda uma sessão de `/grilling`, então instale `grilling` também). A [`grill-with-docs`](https://github.com/mattpocock/skills/blob/main/skills/engineering/grill-with-docs/SKILL.md) é uma boa alternativa se você também quiser as decisões registradas em docs e ADRs.

## Como usar este arquivo

1. Faça antes a configuração das contas no [NOTES-ptbr.md](./NOTES-ptbr.md) (dataset do Kaggle, serviço no ClickHouse Cloud, chave do OpenRouter). O agente não consegue criar contas por você.
2. Abra uma pasta vazia no Claude Code.
3. Cole o **prompt inicial** abaixo, seguido da **spec** inteira.
4. Responda às perguntas do grill-me. Aceite a recomendação quando concordar; discorde quando quiser algo diferente. A spec é um ponto de partida, não um contrato.
5. Deixe o agente construir fase por fase. Cada fase termina com algo que você consegue rodar ou testar.

---

## Prompt inicial

```text
/grill-me

Quero construir o "Steam Analyst": um chat no estilo ChatGPT que responde perguntas sobre ~140 mil jogos
da Steam com gráficos clicáveis gerados pelo agente (generative UI), usando o ClickHouse Cloud.

Abaixo está a spec de uma versão que já existe. Me faça um grilling sobre ela antes de escrever qualquer
código: questione as escolhas, resolva cada decisão uma por vez e recomende uma resposta para cada uma.
Quando a gente concordar, construa fase por fase, na ordem da spec. No fim de cada fase, rode as
verificações listadas para ela e pare para eu revisar antes de seguir.

Regras básicas:
- Consulte a documentação atual de cada biblioteca antes de usá-la (assistant-ui, AI SDK, @clickhouse/client,
  SQL do ClickHouse, provider do OpenRouter); as APIs mudam rápido, não programe de memória.
- Todo o código, comentários, prompts e docs em inglês. O idioma padrão da UI é pt-BR, com en e es.
- Segredos só no .env, validados em um único lugar. Todo o resto no config.ts.

<cole a spec aqui>
```

---

## Spec

### Produto

- Um chat em que toda resposta sobre jogos vem com uma visualização: rankings em barras/pizza, tendências em linha/área, scatter de preço × avaliação, grades de jogos, a ficha de um jogo, ou uma tabela de resultado SQL com um gráfico escolhido automaticamente.
- Clicar em um gráfico faz drill-down (gênero → seus top jogos, ano → os lançamentos daquele ano, ponto → ficha do jogo) **sem chamar o LLM**, direto do ClickHouse em milissegundos. O rodapé de cada card mostra as estatísticas reais (linhas lidas, ms decorridos).
- Depois de cada resposta, 2–3 botões de próximos passos e uma pergunta opcional de sim/não sugerem a próxima correlação a explorar.
- Perguntas abertas que as tools prontas não respondem caem para SQL livre (com JOINs) escrito pelo modelo, executado pelo MCP oficial do ClickHouse, com autocorreção quando o SQL falha.
- Entrada por voz com o speech-to-text do navegador, que envia sozinho quando você para de falar; um botão de parar que cancela tudo, inclusive a query rodando no ClickHouse.
- Idiomas: pt-BR (padrão), en e es, trocados por uma bandeira no cabeçalho. Os textos da UI, a formatação dos números, o ditado e as respostas do modelo seguem o idioma escolhido.
- Alternância de tema claro/escuro e uma sidebar com a lista de conversas.

### Stack

- **Node 26** rodando TypeScript nativamente (`node file.ts`, `node --test`), sem ts-node/tsx. `.nvmrc` com 26.
- **Next.js 16** (App Router, Turbopack), **React 19**, **Tailwind CSS 4**, **shadcn/ui** (base-ui) com **shadcn charts (Recharts 3)**.
- **[assistant-ui](https://www.assistant-ui.com)** para o chat: `@assistant-ui/react`, `@assistant-ui/react-ai-sdk`, `@assistant-ui/react-markdown`, seus elementos de thread/thread-list, `Toolkit` para a generative UI, `WebSpeechDictationAdapter` para voz.
- **AI SDK v7** (`ai`) com `streamText`, `tool()`, `stopWhen`, `toModelOutput`; **`@openrouter/ai-sdk-provider`** usando modelos gratuitos `:free` com fallback automático (`models: [...]` nas provider options).
- **`@clickhouse/client`** para queries tipadas e parametrizadas; **`@ai-sdk/mcp`** com transporte stdio para o [MCP oficial do ClickHouse](https://github.com/ClickHouse/mcp-clickhouse), iniciado via `uvx mcp-clickhouse`.
- **zod 4** para os inputs das tools, **zustand** onde precisar de estado no cliente, **stream-json** para a ingestão em streaming, **env-var** para validar o `.env`.
- **oxlint** + **oxfmt** para lint/format, **TypeScript 7** para `tsc --noEmit`.
- Dataset: [Steam Games Dataset no Kaggle](https://www.kaggle.com/datasets/fronkongames/steam-games-dataset) (`games.json`, um objeto gigante indexado pelo app id).

### Fase 1: Scaffold e config

- App Next.js com Tailwind, shadcn/ui e assistant-ui ligado a um `/api/chat` provisório.
- `config.ts` para tudo que não é segredo: lista e ordem dos modelos, temperatura 0, máximo de passos do agente (8), máximo de falhas de SQL por mensagem (3), banco `steam` e usuário do agente `steam_agent` no ClickHouse, limites das queries (mínimo de reviews para avaliação = 50, preço máximo 200, máximo de conquistas 1000, tempo de jogo máximo 500 h, máximo de itens no ranking 25, máximo de fatias na pizza 6, máximo de séries na tendência 6, amostra do scatter 2000, máximo de jogos 24), comando do MCP, caminho do dataset `data/games.json` e tamanho do lote 5000.
- `lib/env.ts` com env-var: `OPENROUTER_API_KEY`, `CLICKHOUSE_URL` (precisa ser uma URL), `CLICKHOUSE_ADMIN_USER` (padrão `default`), `CLICKHOUSE_ADMIN_PASSWORD`, `CLICKHOUSE_AGENT_PASSWORD` (precisa atender à regra de senha forte do ClickHouse Cloud). Valide de forma lazy na primeira leitura e informe **todos** os problemas em um único erro apontando para o NOTES.md. Escreva teste unitário.
- Scripts npm: `dev`, `build`, `db:setup`, `ingest`, `test`, `test:dev` (watch), `eval`, `typecheck`, `lint`, `format`. Scripts e testes carregam os segredos com `node --env-file .env`.
- **Verificação:** `npm run typecheck`, `npm run lint`, testes unitários do env verdes, o chat vazio renderiza.

### Fase 2: Banco e ELT (o ClickHouse faz o trabalho)

- Arquivos SQL numerados em `db/`, executados por um pequeno helper `runSqlFile` que suporta substituição de `{{PLACEHOLDER}}`.
- `001_tables.sql`: banco `steam` e `games_raw (app_id UInt32, raw String CODEC(ZSTD(3)))`, MergeTree. A camada raw não tem lógica.
- `scripts/ingest.ts`: faz streaming do `games.json` com stream-json (`streamObject`), sem nunca carregar o arquivo de 1 GB na memória, e insere lotes de 5000 como `JSONEachRow`, mostrando o progresso. Depois roda o SQL de transformação e mostra linhas/tamanho por tabela.
- `002_transform.sql`: reconstrói `steam.games` a partir de `games_raw` com `JSONExtract*` (uma linha larga por jogo, `ORDER BY (release_year, app_id)`). Limpeza em SQL: descarta linhas sem nome, sem data válida, builds de playtest sem desenvolvedora e datas de lançamento no futuro. Deriva `owners_mid` da faixa de donos, uma avaliação ajustada `score` (jogos com poucas reviews não dominam), `est_revenue` (Boxleiter: reviews × 30 × preço cheio; grátis = 0), `playtime_hours`, `platforms`. Toda coluna ganha um `COMMENT`, porque é dali que o agente lê o schema.
- `004_relations.sql`, só onde o grão muda:
  - `game_tags` (jogo × tag com votos), `ORDER BY (tag, app_id)`
  - `game_packages` (jogo × opção de compra): separe o texto da loja ("Nome - $9.99 $1.99" = preço cheio e depois o promocional) em `option_name`, `kind` (base/edition/bundle/soundtrack/subscription/commercial_license), `regular_price`, `sale_price`, `discount_pct`
  - `companies` (uma linha por empresa: jogos desenvolvidos/publicados, primeiro e último ano, receita) mais `companies_dict` (`COMPLEX_KEY_HASHED`) para `dictGet`
  - `tag_pairs`: uma `SummingMergeTree` alimentada por uma materialized view sobre `games` que emite todos os pares de tags nas duas direções, então "o que combina com Roguelike?" é só `WHERE tag_a = 'Rogue-like'`. O comment da tabela diz ao modelo para sempre usar `sum()` com `GROUP BY`.
  - Os comments das tabelas e colunas informam as chaves de JOIN.
- `003_readonly_user.sql`: settings profile (`readonly = 2`, `max_execution_time = 5`, `max_result_rows = 10000` com `result_overflow_mode = 'throw'`, limite de memória, limite de `max_bytes_in_join`, `cancel_http_readonly_queries_on_client_close = 1`, tudo como `MAX`/`CONST` para os clientes não conseguirem aumentar), usuário `steam_agent` com esse profile, `GRANT SELECT` e `GRANT dictGet` só em `steam.*`, e uma quota por hora.
- `scripts/db-setup.ts` roda o 001 e o 003 com a senha do agente vinda do `.env`.
- **Verificação:** `npm run db:setup && npm run ingest` terminam; um teste e2e de guardrails prova que o `steam_agent` não consegue `DROP`/`INSERT`/`ALTER`/`CREATE`, não consegue afrouxar os próprios limites e que queries pesadas são encerradas pelo limite de tempo.

### Fase 3: Camada de queries (nada de SQL vindo do modelo)

- `lib/clickhouse/client.ts`: um cliente somente leitura em cache para o app e um cliente admin para os scripts (timeout longo, headers de progresso para manter vivas as conexões do Cloud).
- `lib/clickhouse/run-query.ts`: roda uma query com `query_params` tipados, repassa o `abort_signal` e retorna `{ rows, stats: { elapsedMs, rowsRead, bytesRead } }`.
- `lib/queries/catalog.ts`: um vocabulário fechado. `METRICS` (games, owners, revenue, reviews, avg_rating, avg_price, avg_playtime, peak_ccu), `DIMENSIONS` (genre, tag, category, publisher, developer, year, platform, game; colunas de array via `arrayJoin`) e `GAME_FIELDS` (eixos do scatter e chaves de ordenação), cada um com um label, um fragmento SQL e um `where` para outliers. Só fragmentos daqui entram no SQL.
- `lib/queries/filters.ts`: um único `filtersSchema` em zod compartilhado por todas as tools e pelo drill-down (genre, tag, category, publisher, developer, faixa de anos, faixa de preço, mínimo de reviews, platform, só grátis), compilado para um `WHERE` parametrizado.
- Uma função por query: `rankBy`, `trendOverTime` (com quebra opcional por série), `compareScatter` (amostrado no banco), `searchGames`, `findGame`/`getGame`, além de `describeSchema`, que lê tabelas, colunas e comments de `system.tables`/`system.columns`, com as relações de JOIN e as regras de SQL do ClickHouse escritas à mão.
- **Verificação:** testes e2e contra o Cloud para cada query e para os comments de schema/JOIN, sem LLM.

### Fase 4: Tools (um arquivo por tool)

Cada tool é um `tool()` do AI SDK com um input em zod (enums fechados, `.describe()` claros, refinements com mensagens que o modelo consegue seguir), um `execute` que devolve **todas as linhas para a UI** e um `toModelOutput` que manda ao modelo **só um resumo curto**. Os tipos de saída ficam em `lib/tools/outputs.ts`, como contrato entre o servidor e os componentes.

- `rank_by`: top N por métrica e dimensão; variants `bar`, `horizontal-bar`, `pie` (pizza só quando pedirem, no máximo 6 fatias)
- `trend_over_time`: métrica por ano, `seriesBy` opcional; variants `line`, `area`, `stacked-area` (empilhado só com séries)
- `compare_scatter`: dois campos do jogo mais o tamanho; variants `scatter`, `bubble`; o modelo recebe só médias, nenhum ponto
- `search_games`: grade de jogos filtrada; o modelo recebe só 5 jogos
- `show_game`: um jogo só, pelo nome ou como o 1º colocado de um critério ("qual jogo teve a maior receita?")
- `describe_schema`: tabelas, colunas, comments, chaves de JOIN e regras de SQL do ClickHouse; obrigatória antes do primeiro `run_query`
- `run_query`: encapsula o `run_query` do MCP, aceita um único `SELECT` (JOIN permitido) mais uma dica de `chart`: tipo (bar, horizontal-bar, stacked-bar, line, area, stacked-area, combo, pie, treemap, scatter, bubble, heatmap, radar, kpi, table), x, colunas y, series/size opcionais, e `drilldown` (o que é o x + o WHERE da query como filtros). Erros de SQL voltam para o modelo corrigir, com um contador de falhas por mensagem limitado a `maxSqlFailures`; erros de coluna desconhecida voltam com a lista real de colunas
- `suggest_next_steps`: 2–3 botões de próximos passos (label de até 6 palavras + prompt completo, no idioma da resposta) e uma pergunta opcional de sim/não com seu `yesPrompt`; sempre chamada por último
- **Dicas de apresentação nunca derrubam uma chamada.** Tipos de gráfico e dicas de drill-down inválidos caem para um valor padrão com `.catch()` do zod, limites são ajustados e fatias de pizza a mais são cortadas. Só erros de verdade (uma métrica que não existe) rejeitam um input, com uma mensagem que diz ao modelo o que chamar no lugar
- `lib/tools/index.ts` monta o conjunto de tools por requisição (contador de falhas zerado, um único processo MCP reaproveitado com um env mínimo: só host, porta, usuário e senha do agente).
- **Verificação:** os testes e2e das tools chamam `execute` e `toModelOutput` diretamente e garantem que a UI recebe todas as linhas enquanto o modelo recebe o resumo; teste unitário do `next-steps`.

### Fase 5: Agente e generative UI

- `prompts/v1/system.ts`: um system prompt em JSON com papel, idioma da resposta (vindo do locale escolhido), data atual, contexto do banco, tarefas (sempre responder com uma visualização; pedidos amplos como "raio-x" ou "panorama" chamam várias tools numa resposta só; comentar os destaques em 1–3 frases sem repetir a tabela) e um guia de "quando usar" por tool.
- `/api/chat`: `streamText` com a lista de modelos de fallback do OpenRouter, as tools, temperatura 0, `stopWhen: [stepCountIs(maxSteps), finishedWithSuggestions]` (para quando o modelo já comentou e sugeriu os próximos passos), `abortSignal: req.signal` e o locale enviado pelo cliente. Rejeite requisições cross-origin. Runtime Node (o MCP precisa iniciar um processo).
- `components/tools/toolkit.tsx`: registre um componente com o **mesmo nome de cada tool**. Cada render mostra um bloco recolhível "Usou a ferramenta: rank_by" com os argumentos e, depois, o resultado, tratando os estados rodando, erro e cancelado. Tools não registradas caem para o JSON cru.
- Componentes: `RankChart` (barras, pizza, treemap), `TrendChart`, `ScatterChart` (shadcn charts), `GameSearch`/`GameGrid`, `GameShowcase`/`GameDetail`, `SqlResult` com as tentativas de SQL recolhíveis, `NextSteps` e um `StatsFooter` com os números reais do ClickHouse.
- `SqlChart` desenha os 15 tipos (um `ComposedChart` para os cartesianos, mais pizza, treemap, scatter/bubble, um heatmap em grid CSS, radar e cards de KPI). A lógica pura fica num módulo testável: cair para o tipo desenhável mais próximo, colocar medidas de escalas muito diferentes num segundo eixo, pivotar séries em formato longo.
- **Verificação:** `npm run dev`, faça cada pergunta de demo do README e veja o componente certo para cada tool.

### Fase 6: Drill-down sem o LLM

- `/api/drilldown`: um body validado com zod (`games` com filtros, `game` por app id, `gameByName`) mapeado para as mesmas funções de `lib/queries`, devolvendo linhas e estatísticas. Sem LLM.
- Um hook `useDrilldown` e um `DrilldownPanel` embaixo de todo gráfico, inclusive os de SQL livre: um clique mapeia o item para filtros (a partir do `chart.drilldown`, de uma coluna `app_id` ou do nome da coluna em en/pt/es) e nunca envia um prompt. O painel tem um botão explícito "Perguntar ao agente" como exceção.
- Contexto da conversa: cada drill-down aberto (label, filtros, top jogos, id da mensagem) vai para uma pequena store do zustand e segue junto com a próxima requisição do chat; o servidor mantém só as entradas de mensagens daquela conversa e as adiciona ao system prompt como `recent_clicks`.
- **Verificação:** testes e2e do drill-down; clicar na UI responde em milissegundos.

### Fase 7: Voz, cancelar, i18n, tema

- Voz: `WebSpeechDictationAdapter` no idioma escolhido; envio automático quando a fala termina; escondido onde a API não existe (Firefox).
- Cancelar: o botão de parar aborta a requisição, o que aborta o LLM, as tools e a query no ClickHouse (`abort_signal` + `cancel_http_readonly_queries_on_client_close`).
- i18n: `lib/i18n/{pt-BR,en,es}.ts` com os textos da UI, labels de métricas/dimensões, labels de carregamento das tools, sugestões iniciais (perguntas complexas, no estilo de correlações), formatadores de número/moeda e o idioma do modelo. Um provider de locale persistido no `localStorage`, lido depois da hidratação (o servidor sempre renderiza pt-BR), e um seletor com bandeiras.
- Alternância de tema (claro/escuro) no cabeçalho.
- **Verificação:** troque de idioma no meio da conversa; dite uma pergunta; cancele uma resposta longa e confirme que a query para.

### Fase 8: Eval de modelos e docs

- `scripts/eval-tools.ts`: manda um conjunto fixo de perguntas para cada modelo gratuito e pontua se ele escolheu a tool esperada; use para ordenar `config.llm.models`.
- `scripts/qa-agent.ts`: roda conversas inteiras (as sugestões padrão e follow-ups com vários turnos, incluindo um com contexto de clique) pelo mesmo loop do `/api/chat` e reporta tools, tipos de gráfico, inputs inválidos e falhas de SQL. Cada sugestão padrão deve mostrar um recurso diferente, e todas devem passar.
- README (o que é, stack, como funciona, roteiro da demo) e NOTES.md (passo a passo de configuração e troubleshooting).
- **Verificação:** `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` todos verdes.

### Princípios para manter durante o grilling

- **A UI recebe os dados, o modelo recebe o contexto.** As linhas completas vão para os componentes; o modelo vê resumos.
- **Quem protege o banco é o ClickHouse, não o prompt.** Usuário somente leitura, grants, limites e quota aplicados pelo servidor.
- **JOIN só onde o grão muda.** A tabela larga `games` responde a maioria das perguntas sem JOIN; as tabelas relacionadas existem porque têm outro grão ou são dimensões pequenas.
- **Vocabulários fechados em vez de SQL gerado.** SQL livre é o plano B, não o padrão.
- **Nome da tool = nome do componente.** Essa única convenção é toda a ligação da generative UI.
