import { getClickHouseMcpTools } from "../mcp/clickhouse-mcp.ts";
import { compareScatterTool } from "./compare-scatter.ts";
import { describeSchemaTool } from "./describe-schema.ts";
import { rankByTool } from "./rank-by.ts";
import { createRunQueryTool } from "./run-query.ts";
import { searchGamesTool } from "./search-games.ts";
import { showGameTool } from "./show-game.ts";
import { suggestNextStepsTool } from "./suggest-next-steps.ts";
import { trendOverTimeTool } from "./trend-over-time.ts";

// Semantic tools (safe, prebuilt queries) + MCP tools for open-ended questions.
// Each tool name matches the component registered in the UI (components/tools/toolkit.tsx)
export const createTools = async () => {
  const mcp = await getClickHouseMcpTools();
  return {
    rank_by: rankByTool,
    trend_over_time: trendOverTimeTool,
    compare_scatter: compareScatterTool,
    search_games: searchGamesTool,
    show_game: showGameTool,
    // schema + JOIN keys, read from ClickHouse's own COMMENTs
    describe_schema: describeSchemaTool,
    // fresh state per message: the failure limit is per answer
    run_query: createRunQueryTool(mcp.runQuery, { failures: 0 }),
    // next-step buttons + yes/no question (always last)
    suggest_next_steps: suggestNextStepsTool,
  };
};
