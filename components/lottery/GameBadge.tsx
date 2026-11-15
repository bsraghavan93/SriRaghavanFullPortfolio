"use client";

import { getGame } from "@/lib/lottery-games";

interface GameBadgeProps {
  gameId: string;
  size?: "sm" | "md";
}

export default function GameBadge({ gameId, size = "md" }: GameBadgeProps) {
  const game = getGame(gameId);
  if (!game) return <span className="text-gray-400 text-xs">{gameId}</span>;

  const textSize = size === "sm" ? "text-xs px-2 py-0.5" : "text-sm px-3 py-1";

  return (
    <span
      className={`inline-block rounded-full font-semibold ${textSize}`}
      style={{ backgroundColor: game.color, color: game.textColor ?? "#fff" }}
    >
      {game.shortName}
    </span>
  );
}
