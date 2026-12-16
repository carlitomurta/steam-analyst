import { config } from "../../config.ts";
import { runQuery } from "../clickhouse/run-query.ts";

// How the tables connect. ClickHouse has no foreign keys: the relations are documentation
// so the model writes the right JOIN without guessing the key
export const RELATIONS = [
  {
    from: "game_tags.app_id",
    to: "games.app_id",
    how: "JOIN steam.games g USING app_id",
  },
  {
    from: "game_packages.app_id",
    to: "games.app_id",
    how: "JOIN steam.games g USING app_id (usually WHERE kind != 'commercial_license')",
  },
  {
    from: "companies.name",
    to: "games.publishers / games.developers (arrays)",
    how: "FROM steam.games g ARRAY JOIN g.publishers AS pub JOIN steam.companies c ON c.name = pub",
  },
  {
    from: "companies_dict",
    to: "any company name",
    how: "dictGet('steam.companies_dict', 'first_year', pub): in-memory lookup, no JOIN",
  },
  {
    from: "tag_pairs.tag_a / tag_b",
    to: "games.tags / game_tags.tag",
    how: "already aggregated: WHERE tag_a = 'X' GROUP BY tag_b with sum(games)",
  },
] as const;

// ClickHouse SQL tips that small models often get wrong
export const SQL_RULES = [
  "JOIN keeps the RIGHT-hand table in memory: put the smaller one on the right (or filter it first in a subquery)",
  "To only filter by another table, prefer IN (SELECT app_id FROM ...) over a JOIN",
  "Array columns: has(arr, 'x') to filter, ARRAY JOIN arr AS item (or arrayJoin(arr)) to group by item",
  "tag_pairs is a SummingMergeTree: always aggregate with sum() and GROUP BY",
  "Tag/genre names are exact ('Rogue-like', 'Souls-like'). When unsure: replaceRegexpAll(lower(tag), '[^a-z0-9]', '') = 'roguelike'",
  "Zeros in peak_ccu, playtime_hours, owners_* and metacritic_score mean 'no data': filter with > 0",
  "Use LIMIT and readable aliases; a single SELECT per call",
] as const;

type ColumnRow = {
  table: string;
  name: string;
  type: string;
  comment: string;
};
type TableRow = { name: string; comment: string; rows: number | null };

export type SchemaTable = TableRow & {
  columns: { name: string; type: string; comment?: string }[];
};

// internal ELT/MV tables the agent does not need to see
const HIDDEN = ["games_raw", "tag_pairs_mv"];

// Reads the schema from ClickHouse itself (system.tables/system.columns): the COMMENTs in the
// .sql files become the documentation the model receives. Change the .sql, change what the model sees
export const describeSchema = async ({
  tables,
  signal,
}: {
  tables?: string[];
  signal?: AbortSignal;
} = {}) => {
  const params = {
    db: config.clickhouse.database,
    hidden: HIDDEN,
    only: tables ?? [],
  };
  // system.tables calls the column "name"; system.columns calls it "table"
  const filterBy = (column: string) =>
    `database = {db:String} AND ${column} NOT IN {hidden:Array(String)}
     AND (empty({only:Array(String)}) OR ${column} IN {only:Array(String)})`;

  const [tableResult, columnResult] = await Promise.all([
    runQuery<TableRow>({
      sql: `SELECT name, comment, total_rows AS rows FROM system.tables
            WHERE ${filterBy("name")} ORDER BY name`,
      params,
      signal,
    }),
    runQuery<ColumnRow>({
      sql: `SELECT table, name, type, comment FROM system.columns
            WHERE ${filterBy("table")} ORDER BY table, position`,
      params,
      signal,
    }),
  ]);

  const schema: SchemaTable[] = tableResult.rows.map((table) => ({
    ...table,
    columns: columnResult.rows
      .filter((column) => column.table === table.name)
      .map(({ name, type, comment }) => ({
        name,
        type,
        ...(comment ? { comment } : {}),
      })),
  }));

  return {
    tables: schema,
    relations: RELATIONS,
    rules: SQL_RULES,
    stats: tableResult.stats,
  };
};
