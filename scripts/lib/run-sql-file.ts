import { readFile } from "node:fs/promises";
import type { ClickHouseClient } from "@clickhouse/client";

// Runs a .sql file statement by statement (split on ";" at the end of a line)
export const runSqlFile = async (
  client: ClickHouseClient,
  path: string,
  replacements: Record<string, string> = {},
) => {
  let sql = await readFile(path, "utf8");
  for (const [key, value] of Object.entries(replacements)) {
    sql = sql.replaceAll(`{{${key}}}`, value.replaceAll("'", "\\'"));
  }

  const statements = sql
    .split(/;\s*$/m)
    .map((statement) => statement.replace(/^\s*--.*$/gm, "").trim())
    .filter(Boolean);

  for (const statement of statements) {
    const startedAt = performance.now();
    await client.command({ query: statement });
    const firstLine = statement.split("\n")[0].slice(0, 70);
    console.log(
      `  ✔ ${firstLine}… (${Math.round(performance.now() - startedAt)} ms)`,
    );
  }
};
