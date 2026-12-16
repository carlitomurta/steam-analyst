"use client";

import { Treemap } from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { useI18n } from "@/components/i18n/locale-provider";
import { chartColor, shortLabel } from "../format";

type Node = { name: string; value: number };

type CellProps = {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  index?: number;
  name?: string;
  value?: number;
  depth?: number;
};

// Composition with many items (where a pie stops being readable): area = share of the total
export const TreemapChart = ({
  data,
  onSelect,
}: {
  data: Node[];
  onSelect?: (name: string) => void;
}) => {
  const { fmt } = useI18n();
  const nodes = data.filter((node) => node.value > 0);
  const config: ChartConfig = {};

  const Cell = ({
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    index = 0,
    name = "",
    value = 0,
    depth = 1,
  }: CellProps) => {
    if (depth === 0) return null; // root node
    const roomy = width > 70 && height > 36;
    return (
      <g
        className={onSelect ? "cursor-pointer" : undefined}
        onClick={() => onSelect?.(name)}
      >
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          rx={4}
          fill={chartColor(index)}
          stroke="var(--background)"
          strokeWidth={2}
        />
        {roomy && (
          <>
            <text
              x={x + 8}
              y={y + 18}
              fill="white"
              fontSize={12}
              fontWeight={600}
            >
              {shortLabel(name)}
            </text>
            <text
              x={x + 8}
              y={y + 33}
              fill="white"
              fontSize={11}
              opacity={0.85}
            >
              {fmt.compact(value)}
            </text>
          </>
        )}
      </g>
    );
  };

  return (
    <ChartContainer config={config} className="aspect-auto h-80 w-full">
      <Treemap
        data={nodes}
        dataKey="value"
        nameKey="name"
        isAnimationActive={false}
        content={<Cell />}
      />
    </ChartContainer>
  );
};
