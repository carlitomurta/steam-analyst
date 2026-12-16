"use client";

import { CodeIcon } from "lucide-react";
import { useI18n } from "@/components/i18n/locale-provider";

type SqlDetailsProps = {
  sql: string;
  params?: Record<string, unknown>;
};

// "View SQL": shows the query that actually ran on ClickHouse
export const SqlDetails = ({ sql, params }: SqlDetailsProps) => {
  const { t } = useI18n();
  return (
    <details className="group text-xs">
      <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer list-none items-center gap-1.5 select-none">
        <CodeIcon className="size-3.5" />
        <span className="group-open:hidden">{t.card.showSql}</span>
        <span className="hidden group-open:inline">{t.card.hideSql}</span>
      </summary>
      <pre className="bg-muted mt-2 max-h-72 overflow-auto rounded-md p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap">
        {sql}
      </pre>
      {params && Object.keys(params).length > 0 && (
        <pre className="bg-muted mt-1 overflow-auto rounded-md p-3 font-mono text-[11px]">
          {`-- ${t.card.params}\n${JSON.stringify(params, null, 2)}`}
        </pre>
      )}
    </details>
  );
};
