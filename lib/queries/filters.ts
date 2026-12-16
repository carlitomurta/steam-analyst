import { z } from "zod";

// Filters shared by every tool and by the drilldown
export const filtersSchema = z
  .object({
    genre: z
      .string()
      .optional()
      .describe('Steam genre, e.g. "Action", "RPG", "Indie"'),
    tag: z
      .string()
      .optional()
      .describe(
        'Community tag, e.g. "Rogue-like", "Pixel Graphics", "Co-op", "Souls-like"',
      ),
    category: z
      .string()
      .optional()
      .describe('Steam category, e.g. "Single-player", "Online Co-op"'),
    publisher: z.string().optional(),
    developer: z.string().optional(),
    yearFrom: z
      .number()
      .int()
      .min(1997)
      .max(2030)
      .optional()
      .describe("First release year"),
    yearTo: z
      .number()
      .int()
      .min(1997)
      .max(2030)
      .optional()
      .describe("Last release year"),
    month: z
      .number()
      .int()
      .min(1)
      .max(12)
      .optional()
      .describe("Release month (1-12)"),
    minPrice: z.number().min(0).optional().describe("Minimum price in US$"),
    maxPrice: z.number().min(0).optional().describe("Maximum price in US$"),
    minReviews: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Minimum number of reviews to be included"),
    platform: z.enum(["windows", "mac", "linux"]).optional(),
    freeOnly: z.boolean().optional().describe("Free games only"),
  })
  .describe("Optional filters");

export type Filters = z.infer<typeof filtersSchema>;

// lenient comparison: ignores case and punctuation ("roguelike" matches "Rogue-like")
const normalize = (sql: string) =>
  `replaceRegexpAll(lower(${sql}), '[^a-z0-9]', '')`;
const arrayMatch = (column: string, param: string) =>
  `arrayExists(x -> ${normalize("x")} = ${normalize(`{${param}:String}`)}, ${column})`;

// Turns the filters into WHERE clauses with typed parameters ({name:Type})
export const buildWhere = (filters: Filters = {}, extra: string[] = []) => {
  const clauses = [...extra];
  const params: Record<string, unknown> = {};
  const add = (clause: string, key: string, value: unknown) => {
    clauses.push(clause);
    params[key] = value;
  };

  if (filters.genre) add(arrayMatch("genres", "genre"), "genre", filters.genre);
  if (filters.tag) add(arrayMatch("tags", "tag"), "tag", filters.tag);
  if (filters.category)
    add(arrayMatch("categories", "category"), "category", filters.category);
  if (filters.publisher)
    add(arrayMatch("publishers", "publisher"), "publisher", filters.publisher);
  if (filters.developer)
    add(arrayMatch("developers", "developer"), "developer", filters.developer);
  if (filters.yearFrom)
    add("release_year >= {yearFrom:UInt16}", "yearFrom", filters.yearFrom);
  if (filters.yearTo)
    add("release_year <= {yearTo:UInt16}", "yearTo", filters.yearTo);
  if (filters.month)
    add("toMonth(release_date) = {month:UInt8}", "month", filters.month);
  if (filters.minPrice !== undefined)
    add("price >= {minPrice:Float32}", "minPrice", filters.minPrice);
  if (filters.maxPrice !== undefined)
    add("price <= {maxPrice:Float32}", "maxPrice", filters.maxPrice);
  if (filters.minReviews)
    add(
      "total_reviews >= {minReviews:UInt32}",
      "minReviews",
      filters.minReviews,
    );
  if (filters.platform) clauses.push(filters.platform); // Bool column: windows | mac | linux
  if (filters.freeOnly) clauses.push("is_free");

  return {
    where: clauses.length ? `WHERE ${clauses.join("\n  AND ")}` : "",
    params,
  };
};
