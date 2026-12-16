> 🇺🇸 English · 🇧🇷 [Português](./NOTES-ptbr.md)

# Setup notes: step by step

Everything you need to run Steam Analyst on your machine, from zero accounts to a chat answering with charts. Plan for about 20 minutes, most of it waiting for downloads and the ingestion.

## 1. Tools on your machine

- **Node 26.** The repo has an `.nvmrc`, so with [nvm](https://github.com/nvm-sh/nvm) installed:
  - `nvm install` (first time only), then `nvm use` in the repo folder
  - check with `node -v` (it must print `v26.x`). Node 26 runs the TypeScript scripts natively, no build step
- **uv**, which runs the official ClickHouse MCP server through `uvx`:
  - macOS/Linux: `curl -LsSf https://astral.sh/uv/install.sh | sh`
  - Windows and other options: [docs.astral.sh/uv](https://docs.astral.sh/uv/getting-started/installation/)
  - check with `uvx --version`
- **Dependencies:** `npm ci`
  - installs the exact versions in `package-lock.json` and never rewrites it, so you get the same packages this project was tested with (`npm install` can resolve newer versions; use it only to add or upgrade a package)

## 2. Download the Steam dataset (Kaggle)

- Create a free account at [kaggle.com](https://www.kaggle.com) (or sign in)
- Open [kaggle.com/datasets/fronkongames/steam-games-dataset](https://www.kaggle.com/datasets/fronkongames/steam-games-dataset)
- Click **Download** → **Download dataset as zip** (~315 MB)
- Unzip it and move **only `games.json`** (~1 GB) into the [`data/`](./data) folder that comes with the repo, so it ends up as `data/games.json`
  - everything inside `data/` is gitignored (only the empty `data/.gitkeep` is versioned), so the file never goes to git
  - the CSV in the same zip is not used
- Prefer the terminal? With the [Kaggle CLI](https://github.com/Kaggle/kaggle-api) and your API token in `~/.kaggle/kaggle.json`:
  - `kaggle datasets download fronkongames/steam-games-dataset -p data --unzip`

## 3. Create a ClickHouse Cloud service

- Sign up at [clickhouse.cloud](https://clickhouse.cloud). The free trial is enough for this project, no credit card needed to start
- Click **New service**
  - provider and region: any; pick the one closest to you for lower latency
  - tier: the smallest/development option is plenty for ~140k games
- **Save the `default` user password** shown right after creating the service. It is shown only once (you can reset it later under **Settings** → **Reset password**)
- Get the URL: click **Connect** → choose **HTTPS** → copy the host with the port, e.g. `https://abc123.us-east-1.aws.clickhouse.cloud:8443`

## 4. Get an OpenRouter key

- Create an account at [openrouter.ai](https://openrouter.ai)
- Go to [openrouter.ai/keys](https://openrouter.ai/keys) → **Create key** → copy it (`sk-or-v1-...`)
- The models in [`config.ts`](./config.ts) are the `:free` ones, so no credit is required. Free models have rate limits; the app falls back to the next model automatically

## 5. Fill in `.env`

- `cp .env.example .env`
- Fill in each variable:
  - `OPENROUTER_API_KEY`: the key from step 4
  - `CLICKHOUSE_URL`: the HTTPS URL from step 3, with `https://` and `:8443`
  - `CLICKHOUSE_ADMIN_USER`: `default` (only the setup scripts use it)
  - `CLICKHOUSE_ADMIN_PASSWORD`: the `default` password from step 3
  - `CLICKHOUSE_AGENT_PASSWORD`: invent a new password for the read-only user `steam_agent`, which the app and the MCP server use. ClickHouse Cloud requires **12+ characters with uppercase, lowercase, a number and a symbol**
    - to generate one (144 random bits, plus a suffix that guarantees every character class):

      ```bash
      node -e "console.log(require('node:crypto').randomBytes(18).toString('base64url') + 'Aa1!')"
      ```
- [`lib/env.ts`](./lib/env.ts) validates the whole file the first time a secret is read. If something is missing or wrong, you get one error listing every problem, instead of a cryptic failure later

## 6. Create the database

- `npm run db:setup`
  - creates the `steam` database and the raw table (`db/001_tables.sql`)
  - creates the read-only user `steam_agent` with its limits and quota (`db/003_readonly_user.sql`)
- Expected output ends with `npm run ingest` as the next step

## 7. Ingest the data

- `npm run ingest`
  - streams `data/games.json` in batches into `steam.games_raw` (constant memory, the file is never fully loaded)
  - then runs the ELT inside ClickHouse: `db/002_transform.sql` builds the clean `games` table and `db/004_relations.sql` builds `game_tags`, `game_packages`, `companies`, `companies_dict` and `tag_pairs`
  - prints the row count and size of each table at the end
- Takes a few minutes, mostly upload time. Keep it running until it prints the table summary and `✅ Ingest finished`: the tables the app needs are built only after the upload, so an interrupted run (Ctrl+C, a closed terminal, a tool with a 2-minute timeout) leaves just [`games_raw`](./db/001_tables.sql#L5) behind
- Running it again starts over and rebuilds everything from scratch

### Why the data is modeled this way

The goal: answer most questions in milliseconds from ready-made queries, **and** still let the agent write complex SQL (JOINs, co-occurrence, company history) when a question goes beyond them. These are the decisions that make both possible:

- **ELT, not ETL.** Node only transports: each game goes into `games_raw` as a JSON string (`ZSTD(3)` compressed). All cleaning happens in SQL inside ClickHouse ([`002_transform.sql`](./db/002_transform.sql)), so fixing a rule means re-running SQL, not re-uploading 1 GB
- **One wide table for the common case.** `games` has one row per game with arrays (`genres`, `tags`, `publishers`...) and derived columns (`owners_mid`, `score`, `est_revenue`, `playtime_hours`). Columnar storage + `arrayJoin`/`has()` answers rankings and trends without any JOIN. `ORDER BY (release_year, app_id)` makes year filters skip whole parts of the table
- **Cleaning rules live in SQL.** Rows without a name or a valid date, playtest builds without a developer and future releases are dropped. Outliers (US$ 999 joke prices, achievement spam, impossible playtimes) are kept, but [`config.ts`](./config.ts) keeps them out of averages and axes
- **Related tables only where the grain changes.** A JOIN in ClickHouse holds the right side in memory, so it is reserved for data that cannot live in the wide row:
  - [`game_tags`](./db/004_relations.sql#L12): game × tag **with community votes** (the wide table keeps only names), `ORDER BY (tag, app_id)` so "games of tag X" reads a contiguous range
  - [`game_packages`](./db/004_relations.sql#L40): game × purchase option. The store text ("Name - $9.99 $1.99", i.e. regular then sale price) is parsed in SQL into `option_name`, `kind` (base, edition, bundle, soundtrack, subscription, commercial_license), `regular_price`, `sale_price` and `discount_pct`. Prices are a snapshot of the collection day, and `kind` is a heuristic from the name and the option's position on the page. 95% of games have a single base option
  - [`companies`](./db/004_relations.sql#L104): one row per company with games developed/published, first and last year and revenue, precomputed once
- **Materialized view for co-occurrence.** [`tag_pairs_mv`](./db/002_transform.sql#L70) is an insert trigger on `games`: every batch emits all pairs of tags of each game, in both directions, into `tag_pairs` (`SummingMergeTree`, which adds up rows with the same key in the background). "What goes with roguelike?" becomes `WHERE tag_a = 'Rogue-like' GROUP BY tag_b` over ~150k rows instead of a self-JOIN over 1M+ tag rows. Always `sum()` + `GROUP BY`: rows not yet merged can repeat
- **Dictionary for lookups.** [`companies_dict`](./db/004_relations.sql#L141) (`COMPLEX_KEY_HASHED`) keeps `companies` in memory, so `dictGet('steam.companies_dict', 'first_year', publisher)` enriches millions of rows without a JOIN. The read-only user needs [`GRANT dictGet`](./db/003_readonly_user.sql#L24) for it
- **The schema documents itself.** Every table and column has a `COMMENT` with its meaning and JOIN keys. [`describe_schema`](./lib/tools/index.ts#L22) reads them from `system.tables`/`system.columns` ([`describeSchema`](./lib/queries/schema.ts#L62)), so changing the `.sql` changes what the model knows, with no prompt to keep in sync
- **The database enforces the limits, not the prompt.** The agent's SQL runs as [`steam_agent`](./db/003_readonly_user.sql#L17): read-only, `SELECT` only on `steam.*`, 5 s, 10k result rows, memory and JOIN-memory caps, and an hourly quota ([`003_readonly_user.sql`](./db/003_readonly_user.sql))

## 8. Check that everything works

- `npm test`: data layer, guardrails, schema/JOINs, tools and drill-down against your Cloud service. No LLM involved, so it is fast and free
  - it first checks that the database is ready (`npm run check-db`): if `db:setup` or `ingest` did not finish, you get one message saying which step to run, instead of dozens of `Unknown table` failures
- Optional: `npm run eval` sends real questions to each free model and checks which tool it picks. Use it to reorder `config.llm.models` in [`config.ts`](./config.ts)
- Optional: `npm run qa` runs whole conversations (the default suggestions and multi-turn follow-ups) through the same agent loop as the app, and reports the tools and charts used, invalid tool inputs and SQL failures

## 9. Run the app

- `npm run dev` and open [localhost:3000](http://localhost:3000)
- The UI starts in Portuguese (pt-BR). Switch to English or Spanish with the flag in the header; the model answers in the selected language
- Try the demo questions in the [README](./README.md#demo-script)

## Troubleshooting

- **First request or test times out (`Timeout error`).** Trial and development services idle after a while and take ~30 s to wake up. Run it again
- **`db:setup` fails with a password error.** `CLICKHOUSE_AGENT_PASSWORD` does not meet the strength rule above; [`lib/env.ts`](./lib/env.ts) should catch it before ClickHouse does
- **`Authentication failed` in the app.** You changed `CLICKHOUSE_AGENT_PASSWORD` after running `db:setup`. Run `npm run db:setup` again to update the user
- **Connection refused / host not reachable.** The URL is missing `https://` or `:8443`, or the service no longer exists in ClickHouse Cloud
- **`uvx: command not found`.** Install uv (step 1) and open a new terminal so it is on your `PATH`
- **First SQL question is slow.** On the first run, `uvx` downloads `mcp-clickhouse`. Later runs reuse the cache
- **`429` / rate limit from OpenRouter.** Free models are shared. Wait a minute, or reorder the models in [`config.ts`](./config.ts)
- **`data/games.json not found`.** Check the path: the file must be exactly `data/games.json`, not inside a subfolder from the zip

## Concepts worth knowing before changing the code

- **The zod schema is what the model is allowed to ask for.** Closed enums (metrics, dimensions, variants) prevent invented SQL; clear error messages let the model fix itself ([`rankByInput`](./lib/tools/rank-by.ts#L16))
- **`execute` gives the UI every row.** It calls the ready-made functions in [`lib/queries`](./lib/queries) and forwards the `abortSignal`, so the stop button cancels the query in ClickHouse ([`execute`](./lib/tools/rank-by.ts#L36))
- **`toModelOutput` gives the model only a summary.** Fewer tokens, faster answers and fewer invented numbers ([`toModelOutput`](./lib/tools/rank-by.ts#L57) → [`summarizeForModel`](./lib/tools/model-output.ts#L12))
- **The toolkit is the generative UI.** The tool name on the server links its result to the React component with the same name ([`toolkit`](./components/tools/toolkit.tsx#L106))
- **Drill-down skips the LLM.** Clicking any chart, including free-SQL ones, opens the item's games through [`/api/drilldown`](./app/api/drilldown/route.ts), and the footer shows ClickHouse's real milliseconds. For free SQL, the model says in [`chart.drilldown`](./lib/tools/run-query.ts#L86) what the x column is and which filters its query used, and [`drilldownFor`](./components/tools/sql/chart-spec.ts#L252) turns a click into filters. "Ask the agent" in the panel is the explicit way to send a new question
- **Follow-ups know what is on screen.** Drill-downs the user opened travel with the next message ([`useUiContext`](./components/tools/drilldown/ui-context.ts#L12), filtered on the server by [`recentClicks`](./lib/agent/ui-context.ts#L23)), so "what do these games have in common?" refers to the clicked list
- **Presentation hints never fail a tool call.** An invalid chart type, too many pie slices or an out-of-range limit fall back or get clamped ([`.catch`](./lib/tools/run-query.ts#L48), [`lenientInt`](./lib/tools/lenient.ts#L5)) instead of throwing away a good answer
- **ClickHouse protects the database, not the prompt.** `steam_agent` is read-only, can only `SELECT` from `steam.*`, and has time, row, memory and quota limits ([`steam_agent_profile`](./db/003_readonly_user.sql#L4))
