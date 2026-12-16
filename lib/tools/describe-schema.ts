import { tool } from "ai";
import { z } from "zod";
import { describeSchema } from "../queries/schema.ts";

export const describeSchemaInput = z.object({
  tables: z
    .array(z.string())
    .optional()
    .describe("Optional: only these tables. Omit to see all of them"),
});

// Replaces the MCP list_tables: besides the columns, it returns the database COMMENTs,
// how the tables connect (JOIN keys) and the ClickHouse SQL rules
export const describeSchemaTool = tool({
  description:
    "Shows the database tables (games, game_tags, game_packages, companies, tag_pairs), columns with descriptions, the JOIN keys and ClickHouse SQL tips. Call it BEFORE writing SQL in run_query.",
  inputSchema: describeSchemaInput,
  execute: async ({ tables }, { abortSignal }) =>
    describeSchema({ tables, signal: abortSignal }),
  // the model gets compact text, one line per table (fewer tokens than JSON)
  toModelOutput: ({ output }) => ({
    type: "text",
    value: [
      "TABLES (steam database):",
      ...output.tables.map(
        (table) =>
          `- ${table.name} (${table.rows ?? "?"} rows)${table.comment ? `: ${table.comment}` : ""}\n  ${table.columns
            .map(
              (c) =>
                `${c.name} ${c.type}${c.comment ? ` -- ${c.comment}` : ""}`,
            )
            .join("\n  ")}`,
      ),
      "JOINS:",
      ...output.relations.map((r) => `- ${r.from} -> ${r.to}: ${r.how}`),
      "RULES:",
      ...output.rules.map((rule) => `- ${rule}`),
    ].join("\n"),
  }),
});
