import type { ReactNode } from "react";
import { Loader2Icon, TriangleAlertIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SqlDetails } from "./sql-details";
import { StatsFooter } from "./stats-footer";
import type { QueryStats } from "./types";

type ToolCardProps = {
  title: string;
  badge?: string;
  stats?: QueryStats;
  sql?: string;
  params?: Record<string, unknown>;
  children: ReactNode;
};

// Shared frame for every generative UI card: title, content and ClickHouse footer
export const ToolCard = ({
  title,
  badge,
  stats,
  sql,
  params,
  children,
}: ToolCardProps) => (
  <Card className="my-3 w-full gap-3 py-4">
    <CardHeader className="flex flex-row items-center justify-between gap-2 px-4">
      <CardTitle className="text-base">{title}</CardTitle>
      {badge && <Badge variant="secondary">{badge}</Badge>}
    </CardHeader>
    <CardContent className="px-4">{children}</CardContent>
    {(stats || sql) && (
      <CardFooter className="flex flex-col items-start gap-2 px-4">
        {stats && <StatsFooter stats={stats} />}
        {sql && <SqlDetails sql={sql} params={params} />}
      </CardFooter>
    )}
  </Card>
);

export const ToolLoading = ({ label }: { label: string }) => (
  <Card className="my-3 w-full py-4">
    <CardContent className="text-muted-foreground flex items-center gap-2 px-4 text-sm">
      <Loader2Icon className="size-4 animate-spin" />
      {label}
    </CardContent>
  </Card>
);

export const ToolError = ({ message }: { message: string }) => (
  <Card className="border-destructive/40 my-3 w-full py-3">
    <CardContent className="text-destructive flex items-start gap-2 px-4 text-sm">
      <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
      <span className="break-words">{message}</span>
    </CardContent>
  </Card>
);
