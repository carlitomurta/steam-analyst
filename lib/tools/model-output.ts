import type { JSONValue } from "ai";
import type { QueryStats } from "../clickhouse/run-query.ts";

type Summarizable = {
  title: string;
  rows: object[];
  stats: QueryStats;
};

// The UI gets every row; the model only gets this summary.
// Fewer tokens, faster, and less chance of the model making up numbers.
export const summarizeForModel = (
  { title, rows, stats }: Summarizable,
  sampleSize = 5,
) => ({
  type: "json" as const,
  value: {
    title,
    totalRows: rows.length,
    sample: rows.slice(0, sampleSize) as JSONValue[],
    elapsedMs: stats.elapsedMs,
    readRows: stats.readRows,
    note: "The user is already seeing the full chart. Comment on the highlights in 1-3 sentences, without repeating the table.",
  },
});
