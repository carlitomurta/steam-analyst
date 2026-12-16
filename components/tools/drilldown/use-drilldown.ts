"use client";

import { useAuiState } from "@assistant-ui/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DrilldownRequest } from "../../../lib/drilldown/schema.ts";
import type { GameDetail, GameSummary, QueryStats } from "../types";
import { useUiContext } from "./ui-context";

export type DrilldownResult =
  | {
      kind: "games";
      rows: GameSummary[];
      sql: string;
      params: Record<string, unknown>;
      stats: QueryStats;
    }
  | {
      kind: "game";
      rows: GameDetail[];
      sql: string;
      params: Record<string, unknown>;
      stats: QueryStats;
    };

type DrilldownState =
  | { status: "idle" }
  | { status: "loading"; label: string }
  | { status: "done"; label: string; result: DrilldownResult }
  | { status: "error"; label: string; message: string }
  // a click with no safe mapping to filters: the panel offers to ask the agent
  | { status: "unavailable"; label: string };

// Chart click -> /api/drilldown (no LLM). Each card has its own
// AbortController: the query can be cancelled while it runs.
export const useDrilldown = () => {
  const [state, setState] = useState<DrilldownState>({ status: "idle" });
  const controllerRef = useRef<AbortController | null>(null);
  const messageId = useAuiState((s) => s.message.id);
  const pushContext = useUiContext((s) => s.push);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setState({ status: "idle" });
  }, []);

  const open = useCallback(
    async (label: string, request: DrilldownRequest) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      setState({ status: "loading", label });

      try {
        const response = await fetch("/api/drilldown", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(request),
          signal: controller.signal,
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? response.statusText);
        setState({ status: "done", label, result: body });
        // the next question in this thread knows what the user is looking at
        pushContext({
          messageId,
          label,
          filters: request.kind === "game" ? undefined : request.filters,
          games: (body as DrilldownResult).rows
            .slice(0, 5)
            .map((game) => game.name),
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState({
          status: "error",
          label,
          message: error instanceof Error ? error.message : String(error),
        });
      }
    },
    [messageId, pushContext],
  );

  const unavailable = useCallback((label: string) => {
    controllerRef.current?.abort();
    setState({ status: "unavailable", label });
  }, []);

  useEffect(() => () => controllerRef.current?.abort(), []);

  return { state, open, cancel, unavailable };
};

export type Drilldown = ReturnType<typeof useDrilldown>;
