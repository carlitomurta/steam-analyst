"use client";

import { create } from "zustand";
import type { UiContextEntry } from "../../../lib/agent/ui-context.ts";

const MAX_ENTRIES = 5;

// What the user opened by clicking charts (drill-downs answered without the LLM).
// It travels with the next chat message, so "and these games?" refers to what is on screen.
// Entries carry the id of the message they belong to: the server drops the ones whose
// message is not in the thread being sent (another thread, or a reloaded page).
export const useUiContext = create<{
  entries: UiContextEntry[];
  push: (entry: UiContextEntry) => void;
}>((set) => ({
  entries: [],
  push: (entry) =>
    set((state) => ({
      entries: [
        ...state.entries.filter(
          (e) => !(e.messageId === entry.messageId && e.label === entry.label),
        ),
        entry,
      ].slice(-MAX_ENTRIES),
    })),
}));
