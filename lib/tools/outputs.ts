// Contract between the tools (server) and the generative UI components (browser):
// what each tool returns from execute is exactly what the component receives.
import type { QueryResult } from "../clickhouse/run-query.ts";
import type { Dimension, GameField, Metric } from "../queries/catalog.ts";
import type { Filters } from "../queries/filters.ts";
import type { GameDetail, GameSummary } from "../queries/games.ts";
import type { RankRow } from "../queries/rank.ts";
import type { ScatterRow } from "../queries/scatter.ts";
import type { TrendPoint } from "../queries/trend.ts";

export type RankOutput = QueryResult<RankRow> & {
  title: string;
  variant: "bar" | "horizontal-bar" | "pie" | "treemap";
  dimension: Dimension;
  metric: Metric;
  dimensionLabel: string;
  metricLabel: string;
  filters: Filters;
};

export type TrendOutput = QueryResult<TrendPoint> & {
  series: string[];
  title: string;
  variant: "line" | "area" | "stacked-area";
  seriesBy?: Exclude<Dimension, "year" | "game">;
  metric: Metric;
  seriesLabel?: string;
  metricLabel: string;
  filters: Filters;
};

export type ScatterOutput = QueryResult<ScatterRow> & {
  title: string;
  variant: "scatter" | "bubble";
  x: GameField;
  y: GameField;
  size: GameField;
  xLabel: string;
  yLabel: string;
  sizeLabel: string;
};

export type SearchOutput = QueryResult<GameSummary> & { title: string };

export type GameShowcaseOutput = QueryResult<GameDetail> & {
  title: string;
  game: GameDetail | null;
};
