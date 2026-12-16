"use client";

import {
  CartesianGrid,
  Scatter,
  ScatterChart as RechartsScatter,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { useI18n } from "@/components/i18n/locale-provider";
import { DrilldownPanel } from "../drilldown/drilldown-panel";
import { useDrilldown } from "../drilldown/use-drilldown";
import { chartColor } from "../format";
import { ToolCard } from "../tool-card";
import type { ScatterOutput } from "../types";

type Point = ScatterOutput["rows"][number];

const PointTooltip = ({
  active,
  payload,
  output,
}: {
  active?: boolean;
  payload?: { payload: Point }[];
  output: ScatterOutput;
}) => {
  const { t, fmt } = useI18n();
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="bg-background rounded-md border px-3 py-2 text-xs shadow-md">
      <p className="font-medium">{point.name}</p>
      <p>
        {t.fields[output.x]}: {fmt.number(point.x)}
      </p>
      <p>
        {t.fields[output.y]}: {fmt.number(point.y)}
      </p>
    </div>
  );
};

export const ScatterChart = ({ output }: { output: ScatterOutput }) => {
  const drilldown = useDrilldown();
  const { t, fmt } = useI18n();
  const config = { points: { label: t.metrics.games, color: chartColor(1) } };

  return (
    <ToolCard
      title={output.title}
      badge={`${output.variant} · ${output.rows.length} ${t.card.games}`}
      stats={output.stats}
      sql={output.sql}
      params={output.params}
    >
      <ChartContainer config={config} className="aspect-auto h-96 w-full">
        <RechartsScatter>
          <CartesianGrid />
          <XAxis
            type="number"
            dataKey="x"
            name={t.fields[output.x]}
            tickFormatter={fmt.compact}
            label={{
              value: t.fields[output.x],
              position: "insideBottom",
              offset: -4,
            }}
          />
          <YAxis
            type="number"
            dataKey="y"
            name={t.fields[output.y]}
            tickFormatter={fmt.compact}
            label={{
              value: t.fields[output.y],
              angle: -90,
              position: "insideLeft",
            }}
          />
          {/* bubble: the point size becomes a third metric */}
          <ZAxis
            type="number"
            dataKey="size"
            range={output.variant === "bubble" ? [20, 400] : [30, 30]}
          />
          <ChartTooltip content={<PointTooltip output={output} />} />
          <Scatter
            data={output.rows}
            fill={chartColor(1)}
            fillOpacity={0.6}
            className="cursor-pointer"
            onClick={(entry) => {
              const point = entry.payload as Point;
              drilldown.open(point.name, { kind: "game", appId: point.app_id });
            }}
          />
        </RechartsScatter>
      </ChartContainer>
      <p className="text-muted-foreground mt-1 text-xs">{t.card.scatterHint}</p>
      <DrilldownPanel drilldown={drilldown} />
    </ToolCard>
  );
};
