// ELT: Node moves the data (games.json -> steam.games_raw) and ClickHouse transforms it (002_transform.sql)
// usage: npm run ingest
import { createReadStream, existsSync } from "node:fs";
import { pipeline } from "node:stream/promises";
import streamObject from "stream-json/streamers/stream-object.js";
import { config } from "../config.ts";
import { createAdminClient } from "../lib/clickhouse/client.ts";
import { runSqlFile } from "./lib/run-sql-file.ts";
import { printTableStats } from "./lib/table-stats.ts";

const { jsonPath, batchSize } = config.dataset;
if (!existsSync(jsonPath)) {
  throw new Error(
    `${jsonPath} not found. Download it from https://www.kaggle.com/datasets/fronkongames/steam-games-dataset and put games.json in the data/ folder`,
  );
}

// The tables the app needs are built only AFTER the upload: an interrupted run leaves just
// games_raw behind. Say so up front, and again if it gets interrupted.
console.log(
  '⏳ Takes a few minutes (upload, then the ELT in SQL). Keep it running until "Ingest finished".',
);
process.once("SIGINT", () => {
  console.log(
    "\n⚠️  Interrupted: only part of the data is in games_raw and the other tables were not built. Run npm run ingest again.",
  );
  process.exit(130);
});

const client = createAdminClient();
await client.command({ query: "TRUNCATE TABLE IF EXISTS steam.games_raw" });

type RawRow = { app_id: number; raw: string };
let count = 0;
const startedAt = performance.now();

const insertBatch = async (rows: RawRow[]) => {
  await client.insert({
    table: "steam.games_raw",
    values: rows,
    format: "JSONEachRow",
  });
  count += rows.length;
  const seconds = (performance.now() - startedAt) / 1000;
  process.stdout.write(
    `\r  🚚 ${count.toLocaleString("en-US")} games (${Math.round(count / seconds)}/s)`,
  );
};

// games.json is ONE huge object { "10": {...}, "20": {...} }
// streamObject emits { key, value } per game, without loading the whole file into memory.
// We send it in batches: each INSERT is short and memory stays constant.
async function* toBatches(
  games: AsyncIterable<{ key: string; value: unknown }>,
) {
  let batch: RawRow[] = [];
  for await (const { key, value } of games) {
    batch.push({ app_id: Number(key), raw: JSON.stringify(value) });
    if (batch.length === batchSize) {
      await insertBatch(batch);
      batch = [];
    }
  }
  if (batch.length) await insertBatch(batch);
}

console.log(
  `📥 ${jsonPath} -> steam.games_raw (batches of ${batchSize.toLocaleString("en-US")})`,
);
await pipeline(
  createReadStream(jsonPath),
  streamObject.withParserAsStream(),
  toBatches,
);
console.log(
  `\r  ✔ ${count.toLocaleString("en-US")} games in ${((performance.now() - startedAt) / 1000).toFixed(1)} s`,
);

console.log("🧪 db/002_transform.sql (cleaning in SQL)");
await runSqlFile(client, "db/002_transform.sql");

console.log("🔗 db/004_relations.sql (tables for JOIN)");
await runSqlFile(client, "db/004_relations.sql");

await printTableStats(client);
await client.close();
console.log("✅ Ingest finished. Next step: npm test");
