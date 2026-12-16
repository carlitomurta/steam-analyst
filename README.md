# 🎮 Steam Analyst: ClickHouse Cloud + Generative UI

Chat with ~140k Steam games. The agent answers with clickable charts.

![Steam Analyst demo: questions answered with charts, clicks open the games behind each number](./docs/demo.gif)

- **Generative UI:** one React component per agent tool; 15 chart types for free SQL.
- **ClickHouse does the work:** ELT in SQL, materialized view, dictionary, read-only agent user.
- **Free SQL with JOINs** via the official ClickHouse MCP server, with self-correction.
- **Drill-down without the LLM:** click any chart, get the games in milliseconds.
- **Thread context, voice, model picker, pt-BR/en/es, light/dark.**

## Run it

Needs Node 26, [uv](https://docs.astral.sh/uv/), [ClickHouse Cloud](https://clickhouse.cloud) (trial), an [OpenRouter](https://openrouter.ai/keys) key (free models) and the [Kaggle dataset](https://www.kaggle.com/datasets/fronkongames/steam-games-dataset).

```bash
nvm use && npm install
cp .env.example .env    # fill in the secrets
npm run db:setup        # tables + read-only user
npm run ingest          # data/games.json -> ClickHouse
npm run dev             # http://localhost:3000
```

Step by step, data model and troubleshooting: **[NOTES.md](./NOTES.md)** · [pt-BR](./NOTES-ptbr.md)

## Build it yourself

Recreate the app with an AI agent, starting with `/grill-me`: **[PROMPT.md](./PROMPT.md)** · [pt-BR](./PROMPT-ptbr.md)

## How it works

```
question ─▶ /api/chat (AI SDK + OpenRouter)
              ├─ rank_by · trend_over_time · compare_scatter · search_games · show_game ─▶ ready-made queries
              ├─ describe_schema ─▶ COMMENTs + JOIN keys
              └─ run_query ─▶ ClickHouse MCP (free SQL)
         ◀── tool result ─▶ React component with the same name
chart click ─▶ /api/drilldown ─▶ ClickHouse (no LLM)
```

## Scripts

`npm test` e2e against Cloud (no LLM) · `npm run eval` pick the best free model · `npm run qa` full conversations end to end

## Stack

Node 26 · Next.js · [assistant-ui](https://www.assistant-ui.com) · AI SDK · OpenRouter · `@clickhouse/client` · [ClickHouse MCP](https://github.com/ClickHouse/mcp-clickhouse) · shadcn/ui charts
