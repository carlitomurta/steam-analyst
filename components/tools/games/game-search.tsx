"use client";

import { useI18n } from "@/components/i18n/locale-provider";
import { DrilldownPanel } from "../drilldown/drilldown-panel";
import { useDrilldown } from "../drilldown/use-drilldown";
import { ToolCard } from "../tool-card";
import type { SearchOutput } from "../types";
import { GameGrid } from "./game-grid";

export const GameSearch = ({ output }: { output: SearchOutput }) => {
  const drilldown = useDrilldown();
  const { t } = useI18n();

  return (
    <ToolCard
      title={output.title}
      badge={`${output.rows.length} ${t.card.games}`}
      stats={output.stats}
      sql={output.sql}
      params={output.params}
    >
      {drilldown.state.status === "idle" && (
        <GameGrid
          games={output.rows}
          onSelect={(game) =>
            drilldown.open(game.name, { kind: "game", appId: game.app_id })
          }
        />
      )}
      <DrilldownPanel drilldown={drilldown} />
    </ToolCard>
  );
};
