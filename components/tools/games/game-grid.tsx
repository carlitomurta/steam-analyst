"use client";

import { StarIcon } from "lucide-react";
import { useI18n } from "@/components/i18n/locale-provider";
import type { GameSummary } from "../types";

type GameGridProps = {
  games: GameSummary[];
  onSelect?: (game: GameSummary) => void;
};

export const GameGrid = ({ games, onSelect }: GameGridProps) => {
  const { t, fmt } = useI18n();
  if (!games.length)
    return <p className="text-muted-foreground text-sm">{t.card.noGames}</p>;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {games.map((game) => (
        <button
          key={game.app_id}
          type="button"
          onClick={() => onSelect?.(game)}
          className="bg-card hover:ring-primary/40 group overflow-hidden rounded-lg border text-left transition hover:ring-2"
        >
          {/* cover image from the Steam CDN */}
          <img
            src={game.header_image}
            alt={game.name}
            loading="lazy"
            className="aspect-[460/215] w-full object-cover"
          />
          <div className="space-y-1 p-2">
            <p className="line-clamp-1 text-sm font-medium">{game.name}</p>
            <div className="text-muted-foreground flex items-center justify-between text-xs">
              <span>{fmt.price(game.price, game.is_free)}</span>
              {game.rating !== null && (
                <span className="flex items-center gap-0.5">
                  <StarIcon className="size-3 fill-amber-400 text-amber-400" />
                  {game.rating}% · {fmt.compact(game.total_reviews)}
                </span>
              )}
            </div>
            <p className="text-muted-foreground line-clamp-1 text-[11px]">
              {game.release_year} · {game.genres.slice(0, 2).join(", ")}
            </p>
          </div>
        </button>
      ))}
    </div>
  );
};
