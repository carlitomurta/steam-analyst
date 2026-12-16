"use client";

import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
  ZAxis,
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
import { TreemapChart } from "../charts/treemap";
import { chartColor, shortLabel } from "../format";
import type { SqlChart as SqlChartSpec } from "../types";
import {
  type Drawable,
  drilldownFor,
  heatmapGrid,
  pivotSeries,
  radarData,
  resolveChart,
  type Row,
  splitAxes,
} from "./chart-spec";

const CARTESIAN = new Set([
  "bar",
  "horizontal-bar",
  "stacked-bar",
  "line",
  "area",
  "stacked-area",
  "combo",
]);

export const SqlChart = ({
  title,
  chart,
  columns,
  rows,
}: {
  title: string;
  chart: SqlChartSpec;
  columns: string[];
  rows: Row[];
}) => {
  const { t } = useI18n();
  const drilldown = useDrilldown();
  const spec = resolveChart(chart, columns, rows);
  if (!spec) return null;

  // Click = drill-down straight from ClickHouse (no LLM). Without a safe mapping,
  // the panel explains it and offers to ask the agent: nothing is sent on its own.
  const onItem = (row: Row | undefined) => {
    if (!row) return;
    const value = row[spec.x];
    const label = `${title} · ${spec.x}: ${value}${spec.series && row[spec.series] !== undefined ? ` · ${spec.series}: ${row[spec.series]}` : ""}`;
    const request = drilldownFor(chart, row);
    if (request) drilldown.open(label, request);
    else drilldown.unavailable(label);
  };

  const clickable = spec.type !== "kpi" && spec.type !== "radar";
  return (
    <>
      <ChartBody spec={spec} rows={rows} columns={columns} onItem={onItem} />
      {clickable && (
        <p className="text-muted-foreground mt-1 mb-3 text-xs">
          {t.sql.clickToDrill}
        </p>
      )}
      <DrilldownPanel drilldown={drilldown} />
    </>
  );
};

type BodyProps = {
  spec: Drawable;
  rows: Row[];
  columns: string[];
  onItem: (row: Row | undefined) => void;
};

const ChartBody = (props: BodyProps) => {
  const { spec } = props;
  if (CARTESIAN.has(spec.type)) return <CartesianBody {...props} />;
  switch (spec.type) {
    case "pie":
      return <PieBody {...props} />;
    case "treemap":
      return (
        <TreemapChart
          data={props.rows.map((row) => ({
            name: String(row[spec.x]),
            value: Number(row[spec.y[0]!]),
          }))}
          onSelect={(name) =>
            props.onItem(props.rows.find((row) => String(row[spec.x]) === name))
          }
        />
      );
    case "scatter":
    case "bubble":
      return <ScatterBody {...props} />;
    case "heatmap":
      return <HeatmapBody {...props} />;
    case "radar":
      return <RadarBody {...props} />;
    case "kpi":
      return <KpiBody {...props} />;
    default:
      return null;
  }
};

// bar, horizontal-bar, stacked-bar, line, area, stacked-area and combo share one ComposedChart:
// series in long format are pivoted, and measures on very different scales get a right axis
const CartesianBody = ({ spec, rows: raw, onItem }: BodyProps) => {
  const { fmt } = useI18n();
  const pivoted = spec.series
    ? pivotSeries(raw, spec.x, spec.series, spec.y[0]!)
    : undefined;
  const rows = pivoted?.rows ?? raw;
  const measures = pivoted?.y ?? spec.y;
  const horizontal = spec.type === "horizontal-bar";
  const stacked = spec.type === "stacked-bar" || spec.type === "stacked-area";
  const axes =
    horizontal || stacked
      ? { left: measures, right: [] }
      : splitAxes(rows, measures, spec.type === "combo");

  const config: ChartConfig = Object.fromEntries(
    measures.map((col, i) => [col, { label: col, color: chartColor(i) }]),
  );
  // a click on a pivoted chart only tells the x (not which segment/line was hit):
  // drill down on x alone instead of guessing a series value
  const rowAt = (index: unknown) => {
    const point = rows[Number(index)];
    if (!point) return undefined;
    return pivoted ? { [spec.x]: point[spec.x] } : point;
  };

  const series = measures.map((col, i) => {
    const yAxisId = axes.right.includes(col) ? "right" : "left";
    const color = chartColor(i);
    // in a bar chart, a measure moved to the right axis becomes a line (classic combo)
    const asLine =
      spec.type === "line" ||
      (yAxisId === "right" &&
        spec.type !== "area" &&
        spec.type !== "stacked-area");
    if (asLine)
      return (
        <Line
          key={col}
          yAxisId={yAxisId}
          dataKey={col}
          type="monotone"
          stroke={color}
          strokeWidth={2}
          dot={rows.length <= 24}
        />
      );
    if (spec.type === "area" || spec.type === "stacked-area")
      return (
        <Area
          key={col}
          yAxisId={yAxisId}
          dataKey={col}
          type="monotone"
          fill={color}
          stroke={color}
          fillOpacity={0.3}
          stackId={stacked ? "stack" : undefined}
        />
      );
    return (
      <Bar
        key={col}
        yAxisId={yAxisId}
        dataKey={col}
        fill={color}
        radius={stacked ? 0 : 4}
        stackId={stacked ? "stack" : undefined}
        // horizontal bars: Recharts doesn't report the item on chart click
        onClick={
          horizontal ? (entry) => onItem(entry.payload as Row) : undefined
        }
      />
    );
  });

  return (
    <ChartContainer config={config} className="aspect-auto h-80 w-full">
      <ComposedChart
        data={rows}
        layout={horizontal ? "vertical" : "horizontal"}
        className="cursor-pointer"
        onClick={
          horizontal
            ? undefined
            : (state) => onItem(rowAt(state?.activeTooltipIndex))
        }
      >
        <CartesianGrid vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tickFormatter={fmt.compact} />
            <YAxis
              yAxisId="left"
              type="category"
              dataKey={spec.x}
              width={150}
              tickLine={false}
              tickFormatter={shortLabel}
            />
          </>
        ) : (
          <>
            <XAxis
              dataKey={spec.x}
              tickLine={false}
              interval={rows.length > 24 ? "preserveStartEnd" : 0}
              angle={rows.length > 8 ? -30 : 0}
              textAnchor={rows.length > 8 ? "end" : "middle"}
              height={rows.length > 8 ? 80 : 30}
              tickFormatter={shortLabel}
            />
            <YAxis yAxisId="left" tickFormatter={fmt.compact} />
            {axes.right.length > 0 && (
              <YAxis
                yAxisId="right"
                orientation="right"
                tickFormatter={fmt.compact}
              />
            )}
          </>
        )}
        <ChartTooltip content={<ChartTooltipContent />} />
        {measures.length > 1 && (
          <ChartLegend content={<ChartLegendContent />} />
        )}
        {series}
      </ComposedChart>
    </ChartContainer>
  );
};

const PieBody = ({ spec, rows, onItem }: BodyProps) => {
  const config: ChartConfig = Object.fromEntries(
    rows.map((row, i) => [
      String(row[spec.x]),
      { label: String(row[spec.x]), color: chartColor(i) },
    ]),
  );
  return (
    <ChartContainer config={config} className="aspect-auto h-80 w-full">
      <PieChart>
        <ChartTooltip content={<ChartTooltipContent nameKey={spec.x} />} />
        <Pie
          data={rows}
          dataKey={spec.y[0]!}
          nameKey={spec.x}
          innerRadius={60}
          className="cursor-pointer"
          onClick={(entry) => onItem(entry.payload as Row)}
        >
          {rows.map((row, i) => (
            <Cell key={String(row[spec.x])} fill={chartColor(i)} />
          ))}
        </Pie>
        <ChartLegend content={<ChartLegendContent nameKey={spec.x} />} />
      </PieChart>
    </ChartContainer>
  );
};

const ScatterBody = ({ spec, rows, columns, onItem }: BodyProps) => {
  const { fmt } = useI18n();
  const y = spec.y[0]!;
  // the first text column names each point in the tooltip
  const nameColumn = columns.find(
    (col) => col !== spec.x && rows.some((row) => typeof row[col] === "string"),
  );
  const config: ChartConfig = {
    [y]: { label: y, color: chartColor(1) },
  };
  return (
    <ChartContainer config={config} className="aspect-auto h-80 w-full">
      <ScatterChart>
        <CartesianGrid />
        <XAxis
          type="number"
          dataKey={spec.x}
          name={spec.x}
          tickFormatter={fmt.compact}
        />
        <YAxis type="number" dataKey={y} name={y} tickFormatter={fmt.compact} />
        {spec.size && (
          <ZAxis
            type="number"
            dataKey={spec.size}
            name={spec.size}
            range={[40, 600]}
          />
        )}
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) =>
                nameColumn
                  ? String((payload?.[0]?.payload as Row)?.[nameColumn] ?? "")
                  : ""
              }
            />
          }
        />
        <Scatter
          data={rows}
          fill={chartColor(1)}
          fillOpacity={0.6}
          className="cursor-pointer"
          onClick={(entry) => onItem(entry.payload as Row)}
        />
      </ScatterChart>
    </ChartContainer>
  );
};

// Heatmap: a grid of x × series colored by the first measure (darker = higher)
const HeatmapBody = ({ spec, rows, onItem }: BodyProps) => {
  const { fmt } = useI18n();
  const grid = heatmapGrid(rows, spec.x, spec.series!, spec.y[0]!);
  const range = grid.max - grid.min || 1;
  return (
    <div className="max-h-96 overflow-auto">
      <table className="w-full border-separate border-spacing-0.5 text-[11px]">
        <thead>
          <tr>
            <th />
            {grid.xs.map((x) => (
              <th
                key={x}
                className="text-muted-foreground px-1 font-normal whitespace-nowrap"
              >
                {shortLabel(x)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.ys.map((y) => (
            <tr key={y}>
              <th className="text-muted-foreground pr-2 text-right font-normal whitespace-nowrap">
                {shortLabel(y)}
              </th>
              {grid.xs.map((x) => {
                const value = grid.value(x, y);
                const share =
                  value === undefined ? 0 : (value - grid.min) / range;
                return (
                  <td
                    key={x}
                    title={`${y} · ${x}: ${value === undefined ? "—" : fmt.number(value)}`}
                    onClick={() =>
                      onItem({
                        [spec.x]: x,
                        [spec.series!]: y,
                        [spec.y[0]!]: value,
                      })
                    }
                    className="h-7 min-w-9 cursor-pointer rounded-sm text-center tabular-nums transition-opacity hover:opacity-80"
                    style={{
                      background:
                        value === undefined
                          ? "var(--muted)"
                          : `color-mix(in oklch, var(--chart-1) ${Math.round(15 + share * 85)}%, transparent)`,
                    }}
                  >
                    {value === undefined ? "" : fmt.compact(value)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// Radar: each measure scaled to 0-100 of its own max, so different units share the chart
const RadarBody = ({ spec, rows }: BodyProps) => {
  const { t } = useI18n();
  const { data, items } = radarData(rows, spec.x, spec.y);
  const config: ChartConfig = Object.fromEntries(
    items.map((item, i) => [item, { label: item, color: chartColor(i) }]),
  );
  return (
    <>
      <ChartContainer config={config} className="aspect-auto h-80 w-full">
        <RadarChart data={data}>
          <PolarGrid />
          <PolarAngleAxis dataKey="measure" tickFormatter={shortLabel} />
          <ChartTooltip content={<ChartTooltipContent />} />
          {items.map((item, i) => (
            <Radar
              key={item}
              dataKey={item}
              stroke={chartColor(i)}
              fill={chartColor(i)}
              fillOpacity={0.2}
            />
          ))}
          <ChartLegend content={<ChartLegendContent />} />
        </RadarChart>
      </ChartContainer>
      <p className="text-muted-foreground mt-1 text-xs">{t.sql.radarHint}</p>
    </>
  );
};

// KPI: headline numbers, one card per measure (and per row when comparing 2-4 groups)
const KpiBody = ({ spec, rows, columns }: BodyProps) => {
  const { fmt } = useI18n();
  const hasLabel = columns.includes(spec.x) && !spec.y.includes(spec.x);
  return (
    <div className="space-y-3">
      {rows.map((row, r) => (
        <div key={r}>
          {hasLabel && rows.length > 1 && (
            <p className="mb-1.5 text-sm font-medium">{String(row[spec.x])}</p>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {spec.y.map((col) => (
              <div key={col} className="bg-muted/50 rounded-lg border p-3">
                <p className="text-muted-foreground truncate text-xs">{col}</p>
                <p className="text-2xl font-semibold tabular-nums">
                  {fmt.number(Number(row[col]))}
                </p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
