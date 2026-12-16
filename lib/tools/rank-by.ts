import { tool } from "ai";
import { z } from "zod";
import { lenientInt } from "./lenient.ts";
import type { RankOutput } from "./outputs.ts";
import { config } from "../../config.ts";
import {
  DIMENSIONS,
  METRICS,
  dimensionKeys,
  metricKeys,
} from "../queries/catalog.ts";
import { filtersSchema } from "../queries/filters.ts";
import { rankBy } from "../queries/rank.ts";
import { summarizeForModel } from "./model-output.ts";

export const rankByInput = z.object({
  title: z.string().describe("Short chart title, in the response language"),
  dimension: z.enum(dimensionKeys).describe("What goes in each bar"),
  metric: z.enum(metricKeys).describe("How to sort/measure"),
  limit: lenientInt(1, config.queries.maxRankItems, 10),
  variant: z
    .enum(["bar", "horizontal-bar", "pie", "treemap"])
    .default("bar")
    .describe(
      `pie only for composition with few slices (at most ${config.queries.maxPieSlices}, extra slices are dropped); treemap for composition with many items; horizontal-bar for long names`,
    ),
  filters: filtersSchema.optional(),
});

export type RankByInput = z.infer<typeof rankByInput>;

export const rankByTool = tool({
  description:
    "Ranking (top N) of genres, tags, categories, publishers, developers, years or games by a metric. Renders bars, a pie or a treemap.",
  inputSchema: rankByInput,
  execute: async (params, { abortSignal }): Promise<RankOutput> => {
    // lenient on presentation details: fix them instead of failing the whole answer
    const input =
      params.variant === "pie"
        ? {
            ...params,
            limit: Math.min(params.limit, config.queries.maxPieSlices),
          }
        : params;
    const result = await rankBy({ ...input, signal: abortSignal });
    return {
      ...result,
      title: input.title,
      variant: input.variant,
      dimension: input.dimension,
      metric: input.metric,
      dimensionLabel: DIMENSIONS[input.dimension].label,
      metricLabel: METRICS[input.metric].label,
      filters: input.filters ?? {},
    };
  },
  toModelOutput: ({ output }) => summarizeForModel(output),
});
