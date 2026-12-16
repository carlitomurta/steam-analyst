import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Tool } from "ai";
import {
  cleanError,
  createRunQueryTool,
  runQueryInput,
  type RunQueryOutput,
} from "../lib/tools/run-query.ts";

// Fake MCP: returns the same shape as mcp-clickhouse ({columns, rows} as JSON text)
const fakeMcp = (
  respond: (query: string) => { isError?: boolean; text: string },
) => {
  const calls: unknown[] = [];
  const tool = {
    execute: async (input: { query: string }) => {
      calls.push(input);
      const { isError, text } = respond(input.query);
      return {
        isError,
        content: [{ type: "text", text }],
        structuredContent: { result: text },
      };
    },
  } as unknown as Tool;
  return { tool, calls };
};

const options = { toolCallId: "t", messages: [] };
const chart = { type: "horizontal-bar" as const, x: "name", y: ["revenue"] };
const run = (tool: ReturnType<typeof createRunQueryTool>, query: string) =>
  tool.execute!(
    { title: "Revenue", query, chart },
    options as never,
  ) as Promise<RunQueryOutput>;

describe("run_query: SQL via MCP with a chart picked by the model (no LLM)", () => {
  it("requires title and a chart; an unknown chart type falls back to a table", () => {
    assert.equal(runQueryInput.safeParse({ query: "SELECT 1" }).success, false);
    // a bad presentation hint must not throw away a good query
    const parsed = runQueryInput.safeParse({
      title: "t",
      query: "SELECT 1",
      chart: { type: "donut", x: "a", y: ["b"] },
    });
    assert.equal(parsed.success, true);
    assert.equal(parsed.data?.chart.type, "table");
    assert.equal(
      runQueryInput.safeParse({ title: "t", query: "SELECT 1", chart }).success,
      true,
    );
  });

  it("sends only the SQL to the MCP and returns rows + title + chart to the UI", async () => {
    const mcp = fakeMcp(() => ({
      text: JSON.stringify({
        columns: ["name", "revenue"],
        rows: [["Palworld", 1.6e9]],
      }),
    }));
    const output = await run(
      createRunQueryTool(mcp.tool),
      "SELECT name, revenue FROM games",
    );

    assert.deepEqual(mcp.calls, [{ query: "SELECT name, revenue FROM games" }]);
    assert.equal(output.ok, true);
    assert.equal(output.title, "Revenue");
    assert.deepEqual(output.chart, chart);
    assert.deepEqual(output.ok && output.rows, [["Palworld", 1.6e9]]);
  });

  it("reads NaN/Infinity from the MCP as null instead of failing the query", async () => {
    // Python's json writes avgIf over an empty group as a bare NaN token
    const mcp = fakeMcp(() => ({
      text: '{"columns": ["group", "avg", "max"], "rows": [["Base only", 12.5, Infinity], ["Has edition", NaN, -Infinity]]}',
    }));
    const output = await run(createRunQueryTool(mcp.tool), "SELECT 1");
    assert.equal(output.ok, true);
    assert.deepEqual(output.ok && output.rows, [
      ["Base only", 12.5, null],
      ["Has edition", null, null],
    ]);
  });

  it("keeps NaN inside text values untouched", async () => {
    const mcp = fakeMcp(() => ({
      text: '{"columns": ["name"], "rows": [["NaN Hunter, Infinity Edition"]]}',
    }));
    const output = await run(createRunQueryTool(mcp.tool), "SELECT 1");
    assert.deepEqual(output.ok && output.rows, [
      ["NaN Hunter, Infinity Edition"],
    ]);
  });

  it("counts failures and tells the model to give up after the limit", async () => {
    const mcp = fakeMcp(() => ({
      isError: true,
      text: "Code: 47. Unknown identifier ownres",
    }));
    const tool = createRunQueryTool(mcp.tool, { failures: 0 });

    for (const attempt of [1, 2, 3]) {
      const output = await run(tool, "SELECT ownres FROM games");
      assert.equal(output.ok, false);
      assert.equal(output.attempt, attempt);
      assert.match(!output.ok ? output.error : "", /ownres/);
    }
    const gaveUp = await run(tool, "SELECT 1");
    assert.equal(!gaveUp.ok && gaveUp.gaveUp, true);
    assert.equal(
      mcp.calls.length,
      3,
      "the 4th attempt never reaches the database",
    );
  });

  it("strips host and version from the error before showing it and sending it to the model", () => {
    const raw =
      "Code: 47. DB::Exception: Unknown identifier `publisher`. Maybe you meant: ['publishers']. (UNKNOWN_IDENTIFIER) (version 26.6.1.2455 (official build)) (for url https://abc123.eastus2.azure.clickhouse.cloud:8443)";
    const cleaned = cleanError(raw);
    assert.match(cleaned, /Maybe you meant: \['publishers'\]/);
    assert.doesNotMatch(cleaned, /clickhouse\.cloud|abc123|version 26/);
  });
});
