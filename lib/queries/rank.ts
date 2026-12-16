import { config } from "../../config.ts";
import { runQuery } from "../clickhouse/run-query.ts";
import {
  DIMENSIONS,
  METRICS,
  isAverage,
  type Dimension,
  type Metric,
} from "./catalog.ts";
import { buildWhere, type Filters } from "./filters.ts";

// app_id only comes when the dimension is "game" (so a click opens the game detail)
export type RankRow = { label: string; value: number; app_id?: number };

type RankInput = {
  dimension: Dimension;
  metric: Metric;
  limit?: number;
  filters?: Filters;
  signal?: AbortSignal;
};

// Top N of a dimension (genre, tag, publisher...) by a metric
export const rankBy = ({
  dimension,
  metric,
  limit = 10,
  filters,
  signal,
}: RankInput) => {
  const { where, params } = buildWhere(filters);
  // averages over groups with few games distort the ranking
  const minGroup =
    isAverage(metric) && dimension !== "game" ? "AND count() >= 20" : "";

  // a ranking of games carries the app_id: clicking the bar opens the game detail
  const appId = dimension === "game" ? ", any(app_id) AS app_id" : "";

  const sql = `
SELECT
  ${DIMENSIONS[dimension].sql} AS label,
  ${METRICS[metric].sql} AS value${appId}
FROM games
${where}
GROUP BY label
HAVING label != '' AND value IS NOT NULL ${minGroup}
ORDER BY value DESC
LIMIT {limit:UInt8}`;

  return runQuery<RankRow>({
    sql,
    params: { ...params, limit: Math.min(limit, config.queries.maxRankItems) },
    signal,
  });
};
