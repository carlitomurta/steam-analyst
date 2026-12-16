import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { getAgentClient } from "../lib/clickhouse/client.ts";
import { describeSchema as describeSchemaFn } from "../lib/queries/schema.ts";
import type { Tool } from "ai";
import { describeSchemaTool } from "../lib/tools/describe-schema.ts";
import {
  createRunQueryTool,
  type RunQueryOutput,
} from "../lib/tools/run-query.ts";

type Rows = Record<string, unknown>[];

// The tables for JOIN and what the agent sees of them (no LLM)
describe("Relational schema and agent JOINs (e2e)", () => {
  const agent = getAgentClient();
  after(() => agent.close());

  const query = async (sql: string) =>
    (await agent
      .query({
        query: sql,
        format: "JSONEachRow",
        clickhouse_settings: { output_format_json_quote_64bit_integers: 0 },
      })
      .then((r) => r.json())) as Rows;

  // the tool is called directly, no LLM (same as in tools.e2e.test.ts)
  const describeSchema = async () => {
    const tool = describeSchemaTool as {
      execute?: Function;
      toModelOutput?: Function;
    };
    const options = { toolCallId: "t", messages: [] };
    const output = (await tool.execute!({}, options)) as Awaited<
      ReturnType<typeof describeSchemaFn>
    >;
    const text = (await tool.toModelOutput!({
      toolCallId: "t",
      input: {},
      output,
    })) as { type: string; value: string };
    return { output, text };
  };

  it("describe_schema lists the tables with their COMMENTs and hides the internal ones", async () => {
    const { output } = await describeSchema();
    const names = output.tables.map((t) => t.name);
    for (const table of [
      "games",
      "game_tags",
      "game_packages",
      "companies",
      "tag_pairs",
    ]) {
      assert.ok(names.includes(table), `missing ${table}`);
    }
    assert.ok(!names.includes("games_raw"), "games_raw is internal to the ELT");
    assert.ok(!names.includes("tag_pairs_mv"), "the MV is internal");

    const votes = output.tables
      .find((t) => t.name === "game_tags")!
      .columns.find((c) => c.name === "votes");
    assert.match(
      votes?.comment ?? "",
      /votes/,
      "the COMMENT from the .sql reaches the model",
    );
  });

  it("the model receives the JOIN keys and the rules as compact text", async () => {
    const { text } = await describeSchema();
    assert.equal(text.type, "text");
    const { value } = text;
    assert.match(value, /JOIN steam\.games g USING app_id/);
    assert.match(value, /dictGet/);
    assert.ok(
      value.length < 12_000,
      `schema too large for the model: ${value.length}`,
    );
  });

  it("game_tags keeps the votes in JSON order (Terraria)", async () => {
    const [top] = await query(
      "SELECT tag, votes, rank FROM steam.game_tags WHERE app_id = 105600 ORDER BY rank LIMIT 1",
    );
    assert.equal(top.rank, 1);
    assert.ok((top.votes as number) > 1000);
  });

  it("tag_pairs has both directions of the pair", async () => {
    const rows = await query(`
      SELECT tag_a, tag_b, sum(games) AS games FROM steam.tag_pairs
      WHERE (tag_a, tag_b) IN [('Rogue-like', 'Indie'), ('Indie', 'Rogue-like')]
      GROUP BY tag_a, tag_b`);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].games, rows[1].games);
  });

  it("game_packages splits the store text into a clean name, kind and prices (Terraria)", async () => {
    const rows = await query(
      "SELECT option_name, kind, regular_price, sale_price, discount_pct FROM steam.game_packages WHERE app_id = 105600 ORDER BY kind",
    );
    const base = rows.find((row) => row.kind === "base");
    assert.equal(base?.option_name, "Terraria", "no price left in the name");
    assert.ok(Number(base?.regular_price) >= Number(base?.sale_price));
    assert.ok(rows.some((row) => row.kind === "commercial_license"));
    assert.ok(
      rows.some((row) => row.kind === "bundle"),
      "Terraria 4-Pack",
    );
  });

  it("game_packages prices are consistent and the names carry no store prices", async () => {
    const [row] = await query(`
      SELECT
        countIf(regular_price < sale_price) AS sale_above_regular,
        countIf(discount_pct > 100) AS bad_discount,
        countIf(kind != 'subscription' AND match(option_name, ' - [$][0-9.,]+( [$][0-9.,]+)?$')) AS price_in_name,
        uniqExact(kind) AS kinds
      FROM steam.game_packages`);
    assert.equal(row!.sale_above_regular, 0);
    assert.equal(row!.bad_discount, 0);
    assert.equal(row!.price_in_name, 0);
    assert.ok(
      Number(row!.kinds) >= 6,
      "base, edition, bundle, soundtrack, subscription, commercial_license",
    );
  });

  it("the agent JOINs game_tags and games", async () => {
    const rows = await query(`
      SELECT t.tag, count() AS games FROM steam.game_tags t
      JOIN steam.games g USING app_id
      WHERE t.rank = 1 AND g.total_reviews >= 1000
      GROUP BY t.tag ORDER BY games DESC LIMIT 3`);
    assert.equal(rows.length, 3);
  });

  it("the agent uses the companies dictionary (dictGet)", async () => {
    const [row] = await query(
      "SELECT dictGet('steam.companies_dict', 'first_year', 'Valve') AS first_year",
    );
    assert.ok(
      (row.first_year as number) <= 2000,
      "Valve released its first game in the 90s",
    );
  });

  it("companies counts a game once when the company is both dev and publisher", async () => {
    const [row] = await query(
      "SELECT developed, published, self_published FROM steam.companies WHERE name = 'Re-Logic'",
    );
    assert.ok(
      (row.self_published as number) >= 1,
      "Terraria is self-published",
    );
  });

  it("an unknown column in the model's SQL comes back with the real column names", async () => {
    // fake MCP answering like ClickHouse does for a guessed column
    const mcp = {
      execute: async () => ({
        isError: true,
        content: [
          {
            type: "text",
            text: "Code: 47. DB::Exception: Unknown expression or function identifier `adjusted_rating`. (UNKNOWN_IDENTIFIER)",
          },
        ],
      }),
    } as unknown as Tool;
    const tool = createRunQueryTool(mcp);
    const output = (await tool.execute!(
      {
        title: "x",
        query: "SELECT avg(adjusted_rating) FROM games",
        chart: { type: "table", x: "a", y: ["b"] },
      },
      { toolCallId: "t", messages: [] } as never,
    )) as RunQueryOutput;

    assert.equal(output.ok, false);
    assert.ok(!output.ok && output.hint?.includes("games("));
    assert.ok(!output.ok && output.hint?.includes("score"));
    const forModel = tool.toModelOutput!({
      toolCallId: "t",
      input: {} as never,
      output,
    }) as { value: string };
    assert.match(forModel.value, /only these names/);
  });
});
