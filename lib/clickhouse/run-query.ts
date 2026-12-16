import { getAgentClient } from "./client.ts";

export type QueryStats = {
  elapsedMs: number;
  readRows: number;
  readBytes: number;
};

export type QueryResult<T> = {
  rows: T[];
  sql: string;
  params: Record<string, unknown>;
  stats: QueryStats;
};

type RunQueryOptions = {
  sql: string;
  params?: Record<string, unknown>;
  signal?: AbortSignal;
};

// Runs a parameterized query ({name:Type}) and returns the rows
// together with the stats ClickHouse itself reports
export const runQuery = async <T>({
  sql,
  params = {},
  signal,
}: RunQueryOptions): Promise<QueryResult<T>> => {
  const startedAt = performance.now();
  const resultSet = await getAgentClient().query({
    query: sql,
    query_params: params,
    format: "JSONEachRow",
    abort_signal: signal,
    // waits for the query to finish before responding, so the
    // X-ClickHouse-Summary header arrives with the final numbers
    clickhouse_settings: {
      wait_end_of_query: 1,
      // UInt64 as a number (it comes as a string in JSON by default)
      output_format_json_quote_64bit_integers: 0,
    },
  });
  const rows = await resultSet.json<T>();
  const summary = parseSummary(
    resultSet.response_headers["x-clickhouse-summary"],
  );

  return {
    rows,
    sql: sql.trim(),
    params,
    stats: {
      elapsedMs: summary.elapsedMs ?? Math.round(performance.now() - startedAt),
      readRows: summary.readRows,
      readBytes: summary.readBytes,
    },
  };
};

const parseSummary = (header: string | string[] | undefined) => {
  const raw = Array.isArray(header) ? header[0] : header;
  const summary = raw ? JSON.parse(raw) : {};
  return {
    readRows: Number(summary.read_rows ?? 0),
    readBytes: Number(summary.read_bytes ?? 0),
    elapsedMs: summary.elapsed_ns
      ? Math.round(Number(summary.elapsed_ns) / 1e6)
      : undefined,
  };
};
