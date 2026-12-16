// Closed vocabulary for the queries. The LLM picks keys from these maps;
// only the SQL fragments defined here go into the query (no SQL from the model).
import { config } from "../../config.ts";

const {
  minReviewsForRating: minReviews,
  maxPrice,
  maxAchievements,
  maxPlaytimeHours,
} = config.queries;

// known and plausible price (0 without being free = not for sale; US$ 999 = joke game)
const validPrice = `NOT is_free AND price > 0 AND price <= ${maxPrice}`;
const validPlaytime = `playtime_hours > 0 AND playtime_hours <= ${maxPlaytimeHours}`;

export const METRICS = {
  games: { label: "Games", sql: "count()" },
  owners: { label: "Estimated owners", sql: "sum(owners_mid)" },
  // estimated revenue (Boxleiter): reviews × 30 × full price; free = 0
  revenue: { label: "Estimated revenue (US$)", sql: "sum(est_revenue)" },
  reviews: { label: "Reviews", sql: "sum(total_reviews)" },
  // adjusted score: games with few reviews do not dominate the ranking
  avg_rating: {
    label: "Average adjusted rating (%)",
    sql: `round(avgIf(score, total_reviews >= ${minReviews}) * 100, 1)`,
  },
  avg_price: {
    label: "Average price (US$)",
    sql: `round(avgIf(price, ${validPrice}), 2)`,
  },
  avg_playtime: {
    label: "Average playtime (h)",
    sql: `round(avgIf(playtime_hours, ${validPlaytime}), 1)`,
  },
  peak_ccu: { label: "Peak concurrent players", sql: "sum(peak_ccu)" },
} as const;

export const DIMENSIONS = {
  genre: { label: "Genre", sql: "arrayJoin(genres)" },
  tag: { label: "Tag", sql: "arrayJoin(tags)" },
  category: { label: "Category", sql: "arrayJoin(categories)" },
  publisher: { label: "Publisher", sql: "arrayJoin(publishers)" },
  developer: { label: "Developer", sql: "arrayJoin(developers)" },
  year: { label: "Year", sql: "toString(release_year)" },
  platform: { label: "Platform", sql: "arrayJoin(platforms)" },
  game: { label: "Game", sql: "name" },
} as const;

// Numeric fields per game (scatter axes and search sorting)
export const GAME_FIELDS = {
  price: { label: "Price (US$)", sql: "price", where: validPrice },
  rating: {
    label: "Adjusted rating (%)",
    sql: "round(score * 100, 1)",
    where: `total_reviews >= ${minReviews}`,
  },
  owners: {
    label: "Estimated owners",
    sql: "owners_mid",
    where: "owners_mid > 0",
  },
  revenue: {
    label: "Estimated revenue (US$)",
    sql: "est_revenue",
    where: "est_revenue > 0",
  },
  reviews: {
    label: "Reviews",
    sql: "total_reviews",
    where: "total_reviews > 0",
  },
  playtime: {
    label: "Playtime (h)",
    sql: "playtime_hours",
    where: validPlaytime,
  },
  peak_ccu: {
    label: "Peak players",
    sql: "peak_ccu",
    where: "peak_ccu > 0",
  },
  metacritic: {
    label: "Metacritic",
    sql: "metacritic_score",
    where: "metacritic_score > 0",
  },
  achievements: {
    label: "Achievements",
    sql: "achievements",
    where: `achievements > 0 AND achievements <= ${maxAchievements}`,
  },
  release_date: { label: "Release date", sql: "release_date", where: "1" },
} as const;

export type Metric = keyof typeof METRICS;
export type Dimension = keyof typeof DIMENSIONS;
export type GameField = keyof typeof GAME_FIELDS;

export const metricKeys = Object.keys(METRICS) as [Metric, ...Metric[]];
export const dimensionKeys = Object.keys(DIMENSIONS) as [
  Dimension,
  ...Dimension[],
];
export const gameFieldKeys = Object.keys(GAME_FIELDS) as [
  GameField,
  ...GameField[],
];

// average metrics get noisy in small groups
export const isAverage = (metric: Metric) => metric.startsWith("avg_");
