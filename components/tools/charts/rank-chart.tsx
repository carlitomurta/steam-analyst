"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { useI18n } from "@/components/i18n/locale-provider";
import { DrilldownPanel } from "../drilldown/drilldown-panel";
import { useDrilldown } from "../drilldown/use-drilldown";
import { chartColor, shortLabel } from "../format";
import { ToolCard } from "../tool-card";
import { TreemapChart } from "./treemap";
import type { Filters, RankOutput } from "../types";

type Row = RankOutput["rows"][number];

// clicked bar -> equivalent filter to fetch that group's games
const toFilters = (
  dimension: RankOutput["dimension"],
  label: string,
  base: Filters,
): Filters => {
  if (dimension === "year")
    return { ...base, yearFrom: Number(label), yearTo: Number(label) };
  // "Windows" | "Mac" | "Linux" -> platform filter (Bool column)
  if (dimension === "platform")
    return { ...base, platform: label.toLowerCase() as Filters["platform"] };
  return { ...base, [dimension]: label };
};

export const RankChart = ({ output }: { output: RankOutput }) => {
  const drilldown = useDrilldown();
  const { t, fmt } = useI18n();
  const rows = output.rows.map((row, i) => ({ ...row, fill: chartColor(i) }));
  const isHorizontal = output.variant === "horizontal-bar";
  // shadcn's legend and tooltip look up each item's name in the config:
  // in a pie, each slice (label) needs its own entry
  const config: ChartConfig = {
    value: { label: t.metrics[output.metric], color: chartColor(0) },
    ...Object.fromEntries(
      rows.map((row) => [row.label, { label: row.label, color: row.fill }]),
    ),
  };

  const onSelect = (row: Row | undefined) => {
    if (!row) return;
    // game bar -> game detail; group bar (genre, tag...) -> that group's games
    if (output.dimension === "game" && row.app_id)
      return drilldown.open(row.label, { kind: "game", appId: row.app_id });
    const filters = toFilters(output.dimension, row.label, output.filters);
    drilldown.open(
      `${t.card.topGames} · ${t.dimensions[output.dimension]}: ${row.label}`,
      { kind: "games", filters },
    );
  };

  return (
    <ToolCard
      title={output.title}
      badge={output.variant}
      stats={output.stats}
      sql={output.sql}
      params={output.params}
    >
      {output.variant === "treemap" ? (
        <TreemapChart
          data={rows.map((row) => ({ name: row.label, value: row.value }))}
          onSelect={(name) => onSelect(rows.find((row) => row.label === name))}
        />
      ) : (
        <ChartContainer config={config} className="aspect-auto h-80 w-full">
          {output.variant === "pie" ? (
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent nameKey="label" />} />
              <Pie
                data={rows}
                dataKey="value"
                nameKey="label"
                innerRadius={60}
                className="cursor-pointer"
                onClick={(entry) => onSelect(entry.payload as Row)}
              >
                {rows.map((row) => (
                  <Cell key={row.label} fill={row.fill} />
                ))}
              </Pie>
              <ChartLegend content={<ChartLegendContent nameKey="label" />} />
            </PieChart>
          ) : (
            // vertical bars: clicking anywhere in the column selects the item.
            // horizontal bars: Recharts doesn't report the item on chart click,
            // so the click goes on the bar itself (<Bar> onClick)
            <BarChart
              data={rows}
              layout={isHorizontal ? "vertical" : "horizontal"}
              className="cursor-pointer"
              onClick={
                isHorizontal
                  ? undefined
                  : (state) => onSelect(rows[Number(state?.activeTooltipIndex)])
              }
            >
              <CartesianGrid
                vertical={output.variant === "horizontal-bar"}
                horizontal={output.variant !== "horizontal-bar"}
              />
              {output.variant === "horizontal-bar" ? (
                <>
                  <XAxis type="number" tickFormatter={fmt.compact} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={150}
                    tickLine={false}
                    tickFormatter={shortLabel}
                  />
                </>
              ) : (
                <>
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    interval={0}
                    angle={-30}
                    textAnchor="end"
                    height={80}
                    tickFormatter={shortLabel}
                  />
                  <YAxis tickFormatter={fmt.compact} />
                </>
              )}
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar
                dataKey="value"
                radius={4}
                onClick={
                  isHorizontal
                    ? (entry) => onSelect(entry.payload as Row)
                    : undefined
                }
              />
            </BarChart>
          )}
        </ChartContainer>
      )}
      <p className="text-muted-foreground mt-1 text-xs">
        {output.dimension === "game"
          ? t.card.clickBarGame
          : output.variant === "pie" || output.variant === "treemap"
            ? t.card.clickSlice
            : t.card.clickBar}
      </p>
      <DrilldownPanel drilldown={drilldown} />
    </ToolCard>
  );
};
