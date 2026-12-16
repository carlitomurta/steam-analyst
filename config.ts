// Non-secret configuration. Secrets live in .env

export const config = {
  llm: {
    // free OpenRouter models with tool calling support
    // the first one is the main model; the others are automatic fallbacks
    // pick the order by running: npm run eval (Nov 2026: both Nemotron models scored 8/8;
    // Gemma got rate limited and became the backup)
    models: [
      "nvidia/nemotron-3-ultra-550b-a55b:free",
      "nvidia/nemotron-3.5-super-vl:free",
      "google/gemma-4-31b-it:free",
    ],
    provider: {
      sort: "throughput" as const,
    },
    temperature: 0,
    // max steps of the agent loop (tool call -> answer -> tool call...)
    maxSteps: 8,
    // how many run_query failures (LLM-written SQL) we tolerate per message
    maxSqlFailures: 3,
    appTitle: "Steam Analyst - ClickHouse + Generative UI",
  },

  clickhouse: {
    database: "steam",
    agentUser: "steam_agent",
    requestTimeoutMs: 30_000,
  },

  queries: {
    // games with few reviews skew rating averages
    minReviewsForRating: 50,
    // outliers: joke prices (US$ 999), achievement spam, impossible playtimes
    // are kept out of averages, axes and sorting
    maxPrice: 200,
    maxAchievements: 1000,
    maxPlaytimeHours: 500,
    maxRankItems: 25,
    maxPieSlices: 6,
    maxTrendSeries: 6,
    // the browser doesn't need 120k points: we sample in the database
    scatterSampleSize: 2000,
    maxGames: 24,
  },

  // official ClickHouse MCP over stdio
  // https://github.com/ClickHouse/mcp-clickhouse
  mcp: {
    command: "uvx",
    args: ["--from", "mcp-clickhouse==0.10.0", "mcp-clickhouse"],
    startupTimeoutMs: 30_000,
  },

  dataset: {
    // https://www.kaggle.com/datasets/fronkongames/steam-games-dataset
    jsonPath: "data/games.json",
    // games per INSERT during ingestion
    batchSize: 5000,
  },
};
