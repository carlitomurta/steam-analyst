"use client";

import { useAui } from "@assistant-ui/react";
import {
  ArrowLeftIcon,
  Loader2Icon,
  MessageSquareIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/i18n/locale-provider";
import { GameDetailView } from "../games/game-detail";
import { GameGrid } from "../games/game-grid";
import { SqlDetails } from "../sql-details";
import { StatsFooter } from "../stats-footer";
import type { Drilldown } from "./use-drilldown";

// Click result, shown inside the same card (right below the chart).
// A click never sends a message by itself: asking the agent is an explicit, secondary action.
export const DrilldownPanel = ({ drilldown }: { drilldown: Drilldown }) => {
  const { state, open, cancel } = drilldown;
  const { t } = useI18n();
  const aui = useAui();
  if (state.status === "idle") return null;

  // we are inside a message: thread().append() sends a new user message to the conversation
  const askAgent = () => aui.thread().append(t.card.askPrompt(state.label));
  const askButton = (
    <Button variant="outline" size="sm" onClick={askAgent}>
      <MessageSquareIcon className="size-3.5" /> {t.card.askAgent}
    </Button>
  );

  return (
    <div className="mt-4 space-y-3 border-t pt-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{state.label}</p>
        {state.status === "loading" ? (
          <Button variant="ghost" size="sm" onClick={cancel}>
            <Loader2Icon className="size-3.5 animate-spin" /> {t.card.cancel}{" "}
            <XIcon className="size-3.5" />
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={cancel}>
            <ArrowLeftIcon className="size-3.5" /> {t.card.back}
          </Button>
        )}
      </div>

      {state.status === "error" && (
        <p className="text-destructive text-sm">{state.message}</p>
      )}

      {state.status === "unavailable" && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-muted-foreground text-sm">{t.card.noAutoDetail}</p>
          {askButton}
        </div>
      )}

      {state.status === "done" && (
        <>
          {state.result.kind === "games" ? (
            <GameGrid
              games={state.result.rows}
              onSelect={(game) =>
                open(game.name, { kind: "game", appId: game.app_id })
              }
            />
          ) : (
            state.result.rows[0] && (
              <GameDetailView game={state.result.rows[0]} />
            )
          )}
          <StatsFooter stats={state.result.stats} />
          <SqlDetails sql={state.result.sql} params={state.result.params} />
          <div className="flex justify-end">{askButton}</div>
        </>
      )}
    </div>
  );
};
