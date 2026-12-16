"use client";

import { ExternalLinkIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/components/i18n/locale-provider";
import { steamUrl } from "../format";
import type { GameDetail } from "../types";

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="bg-muted/50 rounded-md p-2">
    <p className="text-muted-foreground text-[11px]">{label}</p>
    <p className="text-sm font-semibold">{value}</p>
  </div>
);

export const GameDetailView = ({ game }: { game: GameDetail }) => {
  const { t, fmt } = useI18n();
  const platforms = [
    game.windows && "Windows",
    game.mac && "Mac",
    game.linux && "Linux",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="grid gap-4 sm:grid-cols-[2fr_3fr]">
      <img
        src={game.header_image}
        alt={game.name}
        className="w-full rounded-lg border"
      />
      <div className="space-y-3">
        <div>
          <a
            href={steamUrl(game.app_id)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 font-semibold hover:underline"
          >
            {game.name} <ExternalLinkIcon className="size-3.5" />
          </a>
          <p className="text-muted-foreground text-xs">
            {game.developers.join(", ")} · {game.release_year} · {platforms}
          </p>
        </div>
        <p className="text-muted-foreground line-clamp-3 text-sm">
          {game.short_description}
        </p>
        <div className="grid grid-cols-3 gap-2">
          <Stat
            label={t.game.price}
            value={fmt.price(game.price, game.is_free)}
          />
          <Stat
            label={t.game.rating}
            value={game.rating === null ? "—" : `${game.rating}%`}
          />
          <Stat
            label={t.game.reviews}
            value={fmt.compact(game.total_reviews)}
          />
          <Stat
            label={t.game.owners}
            value={
              game.owners_max > 0
                ? `${fmt.compact(game.owners_min)}–${fmt.compact(game.owners_max)}`
                : "—"
            }
          />
          <Stat
            label={t.game.peak}
            value={fmt.orUnknown(game.peak_ccu, fmt.compact)}
          />
          <Stat
            label={t.game.playtime}
            value={fmt.orUnknown(
              game.playtime_hours,
              (h) => `${fmt.number(h)} h`,
            )}
          />
          {/* Boxleiter estimate (reviews × 30 × price); free games are excluded */}
          {game.est_revenue > 0 && (
            <Stat
              label={`${t.game.revenue}*`}
              value={fmt.usdCompact(game.est_revenue)}
            />
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          {game.tags.map((tag) => (
            <Badge key={tag} variant="outline">
              {tag}
            </Badge>
          ))}
        </div>
      </div>
    </div>
  );
};
