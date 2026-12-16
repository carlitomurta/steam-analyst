import { tool } from "ai";
import { z } from "zod";
import type { GameShowcaseOutput } from "./outputs.ts";
import { gameFieldKeys } from "../queries/catalog.ts";
import { filtersSchema } from "../queries/filters.ts";
import { findGame } from "../queries/games.ts";

export const showGameInput = z
  .object({
    title: z.string().describe("Short card title, in the response language"),
    name: z
      .string()
      .optional()
      .describe('Game name (or part of it), e.g. "Terraria", "elden ring"'),
    sortBy: z
      .enum(gameFieldKeys)
      .optional()
      .describe(
        'Without a name: shows the top game for this criterion (e.g. revenue for "the game with the most revenue")',
      ),
    filters: filtersSchema.optional(),
  })
  .refine((input) => input.name || input.sortBy, {
    message:
      "Provide name (a specific game) or sortBy (the top game for a criterion)",
    path: ["name"],
  });

export type ShowGameInput = z.infer<typeof showGameInput>;

export const showGameTool = tool({
  description:
    'Shows the card of ONE game: when the user asks about a specific game ("tell me about Terraria") or a single winner ("which game made the most revenue?"). Do not use it for lists or rankings.',
  inputSchema: showGameInput,
  execute: async (input, { abortSignal }): Promise<GameShowcaseOutput> => {
    const result = await findGame({ ...input, signal: abortSignal });
    return { ...result, title: input.title, game: result.rows[0] ?? null };
  },
  toModelOutput: ({ output }) => {
    const game = output.game;
    if (!game)
      return {
        type: "text",
        value: "No game found. Ask the user to check the name.",
      };
    return {
      type: "json",
      value: {
        name: game.name,
        release_year: game.release_year,
        price: game.price,
        is_free: game.is_free,
        rating: game.rating,
        total_reviews: game.total_reviews,
        est_revenue: Math.round(game.est_revenue),
        genres: game.genres,
        developers: game.developers,
        note: "The user is already seeing the game card. Comment in 1-3 sentences. Revenue is an estimate (Boxleiter: reviews × 30 × price).",
      },
    };
  },
});
