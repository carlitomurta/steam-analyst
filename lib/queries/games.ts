import { config } from "../../config.ts";
import { runQuery } from "../clickhouse/run-query.ts";
import { GAME_FIELDS, type GameField } from "./catalog.ts";
import { buildWhere, type Filters } from "./filters.ts";

export type GameSummary = {
  app_id: number;
  name: string;
  release_year: number;
  price: number;
  is_free: boolean;
  header_image: string;
  rating: number | null;
  total_reviews: number;
  owners_min: number;
  owners_max: number;
  genres: string[];
  tags: string[];
};

export type GameDetail = GameSummary & {
  short_description: string;
  developers: string[];
  publishers: string[];
  peak_ccu: number;
  playtime_hours: number;
  metacritic_score: number;
  achievements: number;
  est_revenue: number;
  windows: boolean;
  mac: boolean;
  linux: boolean;
};

const SUMMARY_COLUMNS = `app_id, name, release_year, price, is_free, header_image,
  round(rating * 100, 1) AS rating, total_reviews, owners_min, owners_max,
  genres, arraySlice(tags, 1, 5) AS tags`;

type SearchInput = {
  sortBy?: GameField;
  limit?: number;
  filters?: Filters;
  signal?: AbortSignal;
};

// Searches games with combined filters (used by the search_games tool and the drilldown)
export const searchGames = ({
  sortBy = "reviews",
  limit = 12,
  filters,
  signal,
}: SearchInput) => {
  const { where, params } = buildWhere(filters, [GAME_FIELDS[sortBy].where]);
  const sql = `
SELECT ${SUMMARY_COLUMNS}
FROM games
${where}
ORDER BY ${GAME_FIELDS[sortBy].sql} DESC, total_reviews DESC
LIMIT {limit:UInt8}`;

  return runQuery<GameSummary>({
    sql,
    params: { ...params, limit: Math.min(limit, config.queries.maxGames) },
    signal,
  });
};

// Full detail of one game (click on a scatter point or on a card)
const DETAIL_COLUMNS = `${SUMMARY_COLUMNS}, short_description, developers, publishers, peak_ccu,
  playtime_hours, metacritic_score, achievements, est_revenue, windows, mac, linux`;

type FindGameInput = {
  name?: string;
  sortBy?: GameField;
  filters?: Filters;
  signal?: AbortSignal;
};

// A single game: by name ("tell me about Terraria") or the top one for a criterion
// ("the game with the highest revenue"). By name, an exact match wins; then the most popular one.
export const findGame = ({
  name,
  sortBy = "reviews",
  filters,
  signal,
}: FindGameInput) => {
  if (name) {
    const { where, params } = buildWhere(filters, [
      "positionCaseInsensitiveUTF8(name, {name:String}) > 0",
    ]);
    return runQuery<GameDetail>({
      sql: `
SELECT ${DETAIL_COLUMNS}
FROM games
${where}
ORDER BY lower(name) = lower({name:String}) DESC, total_reviews DESC
LIMIT 1`,
      params: { ...params, name },
      signal,
    });
  }

  const { where, params } = buildWhere(filters, [GAME_FIELDS[sortBy].where]);
  return runQuery<GameDetail>({
    sql: `
SELECT ${DETAIL_COLUMNS}
FROM games
${where}
ORDER BY ${GAME_FIELDS[sortBy].sql} DESC, total_reviews DESC
LIMIT 1`,
    params,
    signal,
  });
};

export const getGame = ({
  appId,
  signal,
}: {
  appId: number;
  signal?: AbortSignal;
}) =>
  runQuery<GameDetail>({
    sql: `
SELECT ${DETAIL_COLUMNS}
FROM games
WHERE app_id = {appId:UInt32}
LIMIT 1`,
    params: { appId },
    signal,
  });
