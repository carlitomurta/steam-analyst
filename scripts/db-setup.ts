// Creates the tables and the read-only user in ClickHouse Cloud
// usage: npm run db:setup
import { createAdminClient } from "../lib/clickhouse/client.ts";
import { getEnv } from "../lib/env.ts";
import { runSqlFile } from "./lib/run-sql-file.ts";

// validates the whole .env before touching the database
const { CLICKHOUSE_AGENT_PASSWORD: agentPassword } = getEnv();

const client = createAdminClient();

console.log("📦 db/001_tables.sql");
await runSqlFile(client, "db/001_tables.sql");

console.log("🔒 db/003_readonly_user.sql");
await runSqlFile(client, "db/003_readonly_user.sql", {
  AGENT_PASSWORD: agentPassword,
});

await client.close();
console.log("✅ database ready. Next step: npm run ingest");
