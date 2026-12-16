import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { getAgentClient } from "../lib/clickhouse/client.ts";
import type { RankOutput, TrendOutput } from "../lib/tools/outputs.ts";
import {
  compareScatterInput,
  compareScatterTool,
} from "../lib/tools/compare-scatter.ts";
import { rankByInput, rankByTool } from "../lib/tools/rank-by.ts";
import { searchGamesTool } from "../lib/tools/search-games.ts";
import { showGameInput, showGameTool } from "../lib/tools/show-game.ts";
import {
  trendOverTimeInput,
  trendOverTimeTool,
} from "../lib/tools/trend-over-time.ts";

// Tools are tested directly, without an LLM: deterministic and fast
type AnyTool = { execute?: Function; toModelOutput?: Function };
const options = { toolCallId: "test", messages: [], abortSignal: undefined };

const run = async <O>(tool: AnyTool, input: unknown) =>
  (await tool.execute!(input, options)) as O;

const modelOutput = (tool: AnyTool, input: unknown, output: unknown) =>
  tool.toModelOutput!({ toolCallId: "test", input, output }) as {
    type: string;
    value: Record<string, unknown>;
  };

describe("Generative UI tools (no LLM)", () => {
  after(() => getAgentClient().close());

  describe("zod validation", () => {
    it("rejects a metric that does not exist", () => {
      const parsed = rankByInput.safeParse({
        title: "x",
        dimension: "genre",
        metric: "profit",
      });
      assert.equal(parsed.success, false);
    });

    // presentation details are fixed, not rejected: a validation error used to reach the
    // chat as a raw error dump and throw away a good answer
    it("clamps a pie with too many slices instead of rejecting it", async () => {
      const input = rankByInput.parse({
        title: "x",
        dimension: "genre",
        metric: "games",
        variant: "pie",
        limit: 20,
      });
      const output = await run<RankOutput>(rankByTool, input);
      assert.equal(output.variant, "pie");
      assert.ok(output.rows.length <= 6);
    });

    it("draws stacked-area without seriesBy as area; still rejects a scatter with equal axes", async () => {
      const input = trendOverTimeInput.parse({
        title: "x",
        metric: "games",
        variant: "stacked-area",
        filters: { yearFrom: 2020 },
      });
      const output = await run<TrendOutput>(trendOverTimeTool, input);
      assert.equal(output.variant, "area");
      assert.equal(
        compareScatterInput.safeParse({ title: "x", x: "price", y: "price" })
          .success,
        false,
      );
    });

    it("applies defaults (variant, limit)", () => {
      const parsed = rankByInput.parse({
        title: "x",
        dimension: "tag",
        metric: "owners",
      });
      assert.equal(parsed.variant, "bar");
      assert.equal(parsed.limit, 10);
    });
  });

  describe("execute: the UI gets every row", () => {
    it("rank_by", async () => {
      const input = rankByInput.parse({
        title: "Genres",
        dimension: "genre",
        metric: "games",
        limit: 8,
      });
      const output = await run<{
        rows: unknown[];
        variant: string;
        metricLabel: string;
        sql: string;
      }>(rankByTool, input);

      assert.equal(output.rows.length, 8);
      assert.equal(output.variant, "bar");
      assert.equal(output.metricLabel, "Games");
      assert.ok(output.sql.includes("arrayJoin(genres)"));
    });

    it("trend_over_time and compare_scatter", async () => {
      const trend = await run<{ rows: unknown[]; series: string[] }>(
        trendOverTimeTool,
        trendOverTimeInput.parse({
          title: "t",
          metric: "games",
          filters: { yearFrom: 2018, yearTo: 2020 },
        }),
      );
      assert.deepEqual(trend.series, ["total"]);
      assert.equal(trend.rows.length, 3);

      const scatter = await run<{ rows: unknown[]; xLabel: string }>(
        compareScatterTool,
        compareScatterInput.parse({ title: "s", x: "price", y: "rating" }),
      );
      assert.ok(scatter.rows.length > 100);
      assert.equal(scatter.xLabel, "Price (US$)");
    });
  });

  describe("toModelOutput: the model only gets a summary", () => {
    it("rank_by sends a small sample, without the full rows", async () => {
      const input = rankByInput.parse({
        title: "Games",
        dimension: "game",
        metric: "reviews",
        limit: 25,
      });
      const output = await run<{ rows: unknown[] }>(rankByTool, input);
      const summary = modelOutput(rankByTool, input, output);

      assert.equal(output.rows.length, 25);
      assert.equal(summary.type, "json");
      assert.equal(summary.value.totalRows, 25);
      assert.equal((summary.value.sample as unknown[]).length, 5);
      assert.ok(!("rows" in summary.value), "full rows do not go to the model");
    });

    it("compare_scatter sends no points, only averages", async () => {
      const input = compareScatterInput.parse({
        title: "s",
        x: "price",
        y: "rating",
      });
      const output = await run<{ rows: unknown[] }>(compareScatterTool, input);
      const summary = modelOutput(compareScatterTool, input, output);

      assert.equal((summary.value.sample as unknown[]).length, 0);
      assert.equal(typeof summary.value.avgX, "number");
      assert.ok(JSON.stringify(summary).length < 1000, "summary must be small");
    });

    it("search_games sends only 5 games with essential fields", async () => {
      const input = { title: "search", sortBy: "reviews" as const, limit: 12 };
      const output = await run<{ rows: unknown[] }>(searchGamesTool, input);
      const summary = modelOutput(searchGamesTool, input, output);

      assert.equal(output.rows.length, 12);
      assert.equal((summary.value.games as unknown[]).length, 5);
      assert.deepEqual(
        Object.keys((summary.value.games as object[])[0]).sort(),
        ["name", "price", "rating", "release_year"],
      );
    });
  });

  describe("show_game: a question about ONE game shows only its card", () => {
    it("requires name or sortBy", () => {
      assert.equal(showGameInput.safeParse({ title: "x" }).success, false);
      assert.equal(
        showGameInput.safeParse({ title: "x", name: "Terraria" }).success,
        true,
      );
    });

    it("by name (case-insensitive), preferring the exact match", async () => {
      const output = await run<{ game: { name: string; est_revenue: number } }>(
        showGameTool,
        { title: "t", name: "terraria" },
      );
      assert.equal(output.game.name, "Terraria");
      assert.ok(
        output.game.est_revenue > 0,
        "a paid game has estimated revenue",
      );
    });

    it("without a name: the top game for the criterion (highest estimated revenue)", async () => {
      const output = await run<{ game: { name: string; est_revenue: number } }>(
        showGameTool,
        { title: "t", sortBy: "revenue" },
      );
      const top = await run<{ rows: { value: number }[] }>(
        rankByTool,
        rankByInput.parse({
          title: "t",
          dimension: "game",
          metric: "revenue",
          limit: 2,
        }),
      );
      assert.ok(
        output.game.est_revenue > 1e9,
        "the estimated leader is above US$ 1B",
      );
      assert.ok(top.rows[0].value >= top.rows[1].value);
    });

    it("estimated revenue does not tie like SteamSpy owner ranges", async () => {
      const top = await run<{ rows: { value: number }[] }>(
        rankByTool,
        rankByInput.parse({
          title: "t",
          dimension: "game",
          metric: "revenue",
          limit: 10,
        }),
      );
      assert.equal(new Set(top.rows.map((row) => row.value)).size, 10);
    });
  });
});
