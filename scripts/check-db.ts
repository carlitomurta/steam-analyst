// Preflight for npm test: is the database ready? One clear message instead of dozens of
// "Unknown table" failures when db:setup or ingest did not finish.
// usage: npm run check-db (npm test runs it first)
import { config } from "../config.ts";
import { getAgentClient } from "../lib/clickhouse/client.ts";

// what db:setup + a complete ingest leave behind (games_raw is internal and not visible to the agent)
const REQUIRED = [
  "games",
  "game_tags",
  "game_packages",
  "companies",
  "companies_dict",
  "tag_pairs",
];

const fail = (message: string): never => {
  console.error(`\n❌ ${message}\n   Step by step: NOTES.md\n`);
  process.exit(1);
};

const client = getAgentClient();
try {
  const found = await client
    .query({
      query: `SELECT name FROM system.tables WHERE database = {db:String}`,
      query_params: { db: config.clickhouse.database },
      format: "JSONEachRow",
    })
    .then((result) => result.json<{ name: string }>());
  const names = new Set(found.map((row) => row.name));
  const missing = REQUIRED.filter((table) => !names.has(table));

  if (missing.length) {
    fail(
      `Missing in "${config.clickhouse.database}": ${missing.join(", ")}.\n` +
        "   npm run ingest did not finish: it uploads the games and only then builds these tables,\n" +
        '   ending with a table summary and "Ingest finished". Run it again and let it complete (it starts over on its own).',
    );
  }

  const [{ games } = { games: 0 }] = await client
    .query({
      query: "SELECT count() AS games FROM games",
      format: "JSONEachRow",
      clickhouse_settings: { output_format_json_quote_64bit_integers: 0 },
    })
    .then((result) => result.json<{ games: number }>());
  if (!games) fail("steam.games is empty. Run npm run ingest again.");

  console.log(`✅ database ready: ${games.toLocaleString("en-US")} games`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (
    /Authentication failed|password is incorrect|AUTHENTICATION_FAILED/i.test(
      message,
    )
  )
    fail(
      'The read-only user "steam_agent" could not log in. Run npm run db:setup (again if you changed CLICKHOUSE_AGENT_PASSWORD).',
    );
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|Timeout/i.test(message))
    fail(
      `Could not reach ClickHouse at CLICKHOUSE_URL (${message.slice(0, 120)}).\n` +
        "   Check the URL in .env, that the service exists and is running (idle services take ~30 s to wake up),\n" +
        "   and that your IP is allowed under Settings -> Networking.",
    );
  if (/UNKNOWN_DATABASE|Database .* does not exist/i.test(message))
    fail(
      "The steam database does not exist. Run npm run db:setup, then npm run ingest.",
    );
  fail(message.slice(0, 300));
} finally {
  await client.close();
}
