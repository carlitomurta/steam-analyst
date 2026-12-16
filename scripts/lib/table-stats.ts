import type { ClickHouseClient } from "@clickhouse/client";

type TableStats = {
  table: string;
  rows: string;
  compressed: string;
  uncompressed: string;
  ratio: number;
};

// Shows how many rows each table has and how much compression saved
export const printTableStats = async (client: ClickHouseClient) => {
  const result = await client.query({
    query: `
      SELECT
        table,
        formatReadableQuantity(sum(rows))                      AS rows,
        formatReadableSize(sum(data_compressed_bytes))         AS compressed,
        formatReadableSize(sum(data_uncompressed_bytes))       AS uncompressed,
        round(sum(data_uncompressed_bytes) / sum(data_compressed_bytes), 1) AS ratio
      FROM system.parts
      WHERE database = 'steam' AND active
      GROUP BY table
      ORDER BY table`,
    format: "JSONEachRow",
  });
  console.table(await result.json<TableStats>());
};
