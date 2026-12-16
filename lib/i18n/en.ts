import type { Messages } from "./pt-BR.ts";

export const en: Messages = {
  meta: {
    flag: "🇺🇸",
    name: "English",
    short: "EN",
    intl: "en-US",
    speech: "en-US",
    modelLanguage: "English",
  },
  header: {
    title: "Steam Analyst · ClickHouse + Generative UI",
    theme: "Toggle theme",
    language: "Language",
    model: "Model",
    fallbackHint:
      "If the chosen model is down or rate limited, the others take over automatically.",
    free: "free",
  },
  thread: {
    welcome: "Ask anything about ~140k Steam games",
    placeholder: "Ask or click the microphone…",
    discardRecording: "Discard recording",
    reasoning: "Reasoning",
  },
  tool: {
    running: "Running tool",
    waiting: "Waiting on tool",
    used: "Used tool",
    cancelled: "Tool cancelled",
    failed: "Tool failed",
    cancelledShort: "Cancelled",
    unfinished: "The query did not finish",
    invalidInput:
      "The model sent invalid parameters to this tool and will try again",
    loading: {
      rank_by: "Ranking in ClickHouse…",
      trend_over_time: "Aggregating year by year…",
      compare_scatter: "Sampling games in the database…",
      search_games: "Searching games…",
      show_game: "Loading the game…",
      run_query: "Running SQL via MCP…",
    },
  },
  card: {
    showSql: "Show SQL",
    hideSql: "Hide SQL",
    params: "parameters",
    rowsRead: "rows read",
    processed: "processed",
    back: "Back",
    askAgent: "Ask the agent",
    noAutoDetail: "This item has no automatic drill-down.",
    askPrompt: (label: string) => `Analyze in more detail: "${label}"`,
    cancel: "Cancel",
    games: "games",
    topGames: "Top games",
    topGamesOf: "Top games of",
    noGames: "No games found.",
    clickBar: "Click a bar to see the games",
    clickSlice: "Click a slice to see the games",
    clickBarGame: "Click a bar to see the game",
    clickYear: "Click a year to see the games",
    scatterHint: "Sampled in the database · click a point to see the game",
  },
  nextSteps: { title: "Explore next", yes: "Yes", no: "No" },
  sql: {
    clickToDrill:
      "Click an item to see its games (straight from ClickHouse, no AI)",
    radarHint: "Each axis goes from 0 to 100% of that measure's largest value",
    viaMcp: "SQL via MCP",
    fixedOnAttempt: (n: number) => `fixed on attempt ${n}`,
    attemptFailed: (n: number) => `Attempt ${n} failed`,
    unavailable:
      "Custom SQL is temporarily unavailable. You can still search games and view rankings.",
    gaveUp: "Attempt limit reached",
    rows: "rows",
    showTable: "show table",
    hideTable: "hide table",
  },
  game: {
    free: "Free",
    price: "Price",
    rating: "Rating",
    reviews: "Reviews",
    owners: "Owners",
    peak: "Peak players",
    playtime: "Avg playtime",
    revenue: "Est. revenue",
  },
  metrics: {
    games: "Games",
    owners: "Estimated owners",
    revenue: "Estimated revenue (US$)",
    reviews: "Reviews",
    avg_rating: "Average adjusted rating (%)",
    avg_price: "Average price (US$)",
    avg_playtime: "Average playtime (h)",
    peak_ccu: "Peak concurrent players",
  },
  dimensions: {
    genre: "Genre",
    tag: "Tag",
    category: "Category",
    publisher: "Publisher",
    developer: "Developer",
    year: "Year",
    platform: "Platform",
    game: "Game",
  },
  fields: {
    price: "Price (US$)",
    rating: "Adjusted rating (%)",
    owners: "Estimated owners",
    revenue: "Estimated revenue (US$)",
    reviews: "Reviews",
    playtime: "Playtime (h)",
    peak_ccu: "Peak players",
    metacritic: "Metacritic",
    achievements: "Achievements",
    release_date: "Release",
  },
  suggestions: [
    {
      title: "RPG deep dive",
      label: "dashboard with 3 charts",
      prompt:
        "Build an RPG dashboard: releases per year stacked by the 4 most common tags, top 10 games by estimated revenue and price vs rating as bubbles sized by owners",
    },
    {
      title: "Tags that go together",
      label: "what pairs with roguelike?",
      prompt:
        "Which tags pair best with roguelike? Show how many games have each pair as bars and the estimated revenue as a line",
    },
    {
      title: "Veterans vs newcomers",
      label: "on a radar chart",
      prompt:
        "Do veteran publishers (first game before 2010) make better games than newcomers? Compare average adjusted rating, estimated revenue, playtime and price on a radar",
    },
    {
      title: "Heatmap",
      label: "rating by genre and year",
      prompt:
        "Heatmap of the average adjusted rating by genre and release year, from 2015 to 2024, for the 8 genres with the most games",
    },
    {
      title: "Best month",
      label: "to launch an indie",
      prompt:
        "What's the best month to launch an indie game? Show releases as bars and average adjusted rating as a line, by month",
    },
    {
      title: "Revenue champion",
      label: "game card + tag treemap",
      prompt:
        "Which indie game made the most estimated revenue? Show its game card and a treemap of the 12 tags with the most estimated revenue among indies",
    },
  ],
};
