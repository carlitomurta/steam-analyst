// What each tool returns to the UI (contract in lib/tools/outputs.ts)
import type { QueryStats } from "../../lib/clickhouse/run-query.ts";
import type { Filters } from "../../lib/queries/filters.ts";
import type { GameDetail, GameSummary } from "../../lib/queries/games.ts";
import type { RunQueryOutput, SqlChart } from "../../lib/tools/run-query.ts";

export type {
  GameShowcaseOutput,
  RankOutput,
  ScatterOutput,
  SearchOutput,
  TrendOutput,
} from "../../lib/tools/outputs.ts";

export type {
  Filters,
  GameDetail,
  GameSummary,
  QueryStats,
  RunQueryOutput,
  SqlChart,
};
