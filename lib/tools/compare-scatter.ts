import { tool } from "ai";
import { z } from "zod";
import type { ScatterOutput } from "./outputs.ts";
import { GAME_FIELDS, gameFieldKeys } from "../queries/catalog.ts";
import { filtersSchema } from "../queries/filters.ts";
import { compareScatter } from "../queries/scatter.ts";
import { summarizeForModel } from "./model-output.ts";

export const compareScatterInput = z
  .object({
    title: z.string().describe("Short chart title, in the response language"),
    x: z.enum(gameFieldKeys).describe("X axis"),
    y: z.enum(gameFieldKeys).describe("Y axis"),
    size: z
      .enum(gameFieldKeys)
      .default("reviews")
      .describe("Bubble size (bubble variant only)"),
    variant: z.enum(["scatter", "bubble"]).default("scatter"),
    filters: filtersSchema.optional(),
  })
  .refine((input) => input.x !== input.y, {
    message: "x and y must be different fields",
    path: ["y"],
  });

export type CompareScatterInput = z.infer<typeof compareScatterInput>;

export const compareScatterTool = tool({
  description:
    "Compares games on two axes (e.g. price x rating). One point per game, sampled in the database. Renders a scatter or bubble chart.",
  inputSchema: compareScatterInput,
  execute: async (input, { abortSignal }): Promise<ScatterOutput> => {
    const result = await compareScatter({ ...input, signal: abortSignal });
    return {
      ...result,
      title: input.title,
      variant: input.variant,
      x: input.x,
      y: input.y,
      size: input.size,
      xLabel: GAME_FIELDS[input.x].label,
      yLabel: GAME_FIELDS[input.y].label,
      sizeLabel: GAME_FIELDS[input.size].label,
    };
  },
  toModelOutput: ({ output }) => {
    const summary = summarizeForModel(output, 0);
    const avg = (key: "x" | "y") =>
      output.rows.reduce((sum, row) => sum + row[key], 0) /
      (output.rows.length || 1);
    return {
      ...summary,
      value: { ...summary.value, avgX: avg("x"), avgY: avg("y") },
    };
  },
});
