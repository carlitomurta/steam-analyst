"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { useI18n } from "@/components/i18n/locale-provider";
import { DrilldownPanel } from "../drilldown/drilldown-panel";
import { useDrilldown } from "../drilldown/use-drilldown";
import { chartColor } from "../format";
import { ToolCard } from "../tool-card";
import type { TrendOutput } from "../types";

export const TrendChart = ({ output }: { output: TrendOutput }) => {
  const drilldown = useDrilldown();
  const { t, fmt } = useI18n();
  const config: ChartConfig = Object.fromEntries(
    output.series.map((name, i) => [
      name,
      {
        label: name === "total" ? t.metrics[output.metric] : name,
        color: chartColor(i),
      },
    ]),
  );

  // click a year -> games from that year with the same filters
  const onSelectYear = (year: unknown) => {
    if (year === undefined || year === null) return;
    const filters = {
      ...output.filters,
      yearFrom: Number(year),
      yearTo: Number(year),
    };
    drilldown.open(`${t.card.topGamesOf} ${year}`, { kind: "games", filters });
  };

  const isArea = output.variant !== "line";
  const Chart = isArea ? AreaChart : LineChart;
  const axes = (
    <>
      <CartesianGrid vertical={false} />
      <XAxis dataKey="year" tickLine={false} />
      <YAxis tickFormatter={fmt.compact} />
      <ChartTooltip content={<ChartTooltipContent />} />
      {output.series.length > 1 && (
        <ChartLegend content={<ChartLegendContent />} />
      )}
    </>
  );

  return (
    <ToolCard
      title={output.title}
      badge={output.variant}
      stats={output.stats}
      sql={output.sql}
      params={output.params}
    >
      <ChartContainer config={config} className="aspect-auto h-80 w-full">
        <Chart
          data={output.rows}
          className="cursor-pointer"
          onClick={(state) => onSelectYear(state?.activeLabel)}
        >
          {axes}
          {/* direct color: series names like "Free To Play" are not valid CSS variables */}
          {output.series.map((name, i) =>
            isArea ? (
              <Area
                key={name}
                dataKey={name}
                type="monotone"
                fill={chartColor(i)}
                stroke={chartColor(i)}
                fillOpacity={0.3}
                stackId={
                  output.variant === "stacked-area" ? "stack" : undefined
                }
              />
            ) : (
              <Line
                key={name}
                dataKey={name}
                type="monotone"
                stroke={chartColor(i)}
                strokeWidth={2}
                dot={false}
              />
            ),
          )}
        </Chart>
      </ChartContainer>
      <p className="text-muted-foreground mt-1 text-xs">{t.card.clickYear}</p>
      <DrilldownPanel drilldown={drilldown} />
    </ToolCard>
  );
};
