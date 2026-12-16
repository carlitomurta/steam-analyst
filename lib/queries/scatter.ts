import { config } from "../../config.ts";
import { runQuery } from "../clickhouse/run-query.ts";
import { GAME_FIELDS, type GameField } from "./catalog.ts";
import { buildWhere, type Filters } from "./filters.ts";

export type ScatterRow = {
  app_id: number;
  name: string;
  x: number;
  y: number;
  size: number;
};

type ScatterInput = {
  x: GameField;
  y: GameField;
  size?: GameField;
  filters?: Filters;
  signal?: AbortSignal;
};

// One point per game. The browser cannot handle 120k points,
// so sampling happens IN THE DATABASE (deterministic, by app_id hash)
export const compareScatter = ({
  x,
  y,
  size = "reviews",
  filters,
  signal,
}: ScatterInput) => {
  const { where, params } = buildWhere(filters, [
    GAME_FIELDS[x].where,
    GAME_FIELDS[y].where,
  ]);

  const sql = `
SELECT
  app_id,
  name,
  ${GAME_FIELDS[x].sql} AS x,
  ${GAME_FIELDS[y].sql} AS y,
  ${GAME_FIELDS[size].sql} AS size
FROM games
${where}
ORDER BY cityHash64(app_id)
LIMIT {sample:UInt32}`;

  return runQuery<ScatterRow>({
    sql,
    params: { ...params, sample: config.queries.scatterSampleSize },
    signal,
  });
};
