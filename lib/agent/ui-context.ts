import { z } from "zod";
import { filtersSchema } from "../queries/filters.ts";

// Drill-downs the user opened by clicking (no LLM involved), sent with the next message.
// It comes from the browser, so it is validated and trimmed like any other input.

// long labels are trimmed, not rejected (they are built from chart titles and values)
const text = (max: number) => z.string().transform((s) => s.slice(0, max));

export const uiContextEntry = z.object({
  messageId: z.string().max(100),
  label: text(200),
  filters: filtersSchema.optional().catch(undefined),
  games: z.array(text(200)).max(5).default([]),
});

export type UiContextEntry = z.infer<typeof uiContextEntry>;

const MAX_ENTRIES = 5;

// Keeps only valid clicks made on messages of the thread being sent.
// Each entry is checked on its own: one malformed click doesn't erase the others
export const recentClicks = (
  raw: unknown,
  messageIds: Set<string>,
): Omit<UiContextEntry, "messageId">[] =>
  (Array.isArray(raw) ? raw.slice(-MAX_ENTRIES) : []).flatMap((item) => {
    const parsed = uiContextEntry.safeParse(item);
    if (!parsed.success || !messageIds.has(parsed.data.messageId)) return [];
    const { messageId: _, ...entry } = parsed.data;
    return [entry];
  });
