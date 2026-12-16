"use client";

import { ZapIcon } from "lucide-react";
import { useI18n } from "@/components/i18n/locale-provider";
import type { QueryStats } from "./types";

// Numbers reported by ClickHouse itself (X-ClickHouse-Summary header)
export const StatsFooter = ({ stats }: { stats: QueryStats }) => {
  const { t, fmt } = useI18n();
  return (
    <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
      <ZapIcon className="size-3.5 text-amber-500" />
      <span className="font-medium">{stats.elapsedMs} ms</span>
      <span>
        · {fmt.number(stats.readRows)} {t.card.rowsRead}
      </span>
      <span>
        · {fmt.bytes(stats.readBytes)} {t.card.processed}
      </span>
    </p>
  );
};
