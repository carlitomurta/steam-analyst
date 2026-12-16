import { tool } from "ai";
import { z } from "zod";
import { lenientInt } from "./lenient.ts";
import type { TrendOutput } from "./outputs.ts";
import { config } from "../../config.ts";
import { DIMENSIONS, METRICS, metricKeys } from "../queries/catalog.ts";
import { filtersSchema } from "../queries/filters.ts";
import { trendOverTime } from "../queries/trend.ts";
import { summarizeForModel } from "./model-output.ts";

export const trendOverTimeInput = z.object({
  title: z.string().describe("Short chart title, in the response language"),
  metric: z.enum(metricKeys),
  seriesBy: z
    .enum(["genre", "tag", "category", "publisher", "developer", "platform"])
    .optional()
    .describe("Splits into one line per genre/tag... Omit for a single line"),
  seriesLimit: lenientInt(2, config.queries.maxTrendSeries, 4),
  variant: z
    .enum(["line", "area", "stacked-area"], {
      // the model reads this and switches tools on its own
      error:
        "trend_over_time only draws line, area or stacked-area per YEAR. For a combo chart, months or another grain, call run_query",
    })
    .default("line")
    .describe("stacked-area only makes sense with seriesBy"),
  filters: filtersSchema.optional(),
});

export type TrendOverTimeInput = z.infer<typeof trendOverTimeInput>;

export const trendOverTimeTool = tool({
  description:
    "Year-by-year evolution of a metric (releases, owners, rating...), optionally one line per genre/tag. Renders a line or area chart. Years only: for months or other grains use run_query.",
  inputSchema: trendOverTimeInput,
  execute: async (input, { abortSignal }): Promise<TrendOutput> => {
    const result = await trendOverTime({ ...input, signal: abortSignal });
    return {
      ...result,
      title: input.title,
      // stacked-area needs series: with a single one it is just an area
      variant:
        input.variant === "stacked-area" && !input.seriesBy
          ? "area"
          : input.variant,
      seriesBy: input.seriesBy,
      metric: input.metric,
      seriesLabel: input.seriesBy
        ? DIMENSIONS[input.seriesBy].label
        : undefined,
      metricLabel: METRICS[input.metric].label,
      filters: input.filters ?? {},
    };
  },
  toModelOutput: ({ output }) => summarizeForModel(output, 3),
});
