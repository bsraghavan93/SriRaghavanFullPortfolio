"use client";

import NumberBall from "./NumberBall";
import GameBadge from "./GameBadge";
import { getGame } from "@/lib/lottery-games";
import type { LotteryTicket, LotteryTicketCheck } from "@/lib/lottery-types";
import { getOverallTicketStatus } from "@/hooks/useLottery";

interface TicketCardProps {
  ticket: LotteryTicket;
  onClick?: () => void;
}

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  won: { label: "Winner!", cls: "bg-yellow-400 text-yellow-900" },
  not_a_winner: { label: "Not a winner", cls: "bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300" },
  pending_draw: { label: "Upcoming", cls: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" },
  pending_check: { label: "Pending check", cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" },
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function TicketCard({ ticket, onClick }: TicketCardProps) {
  const game = getGame(ticket.game_id);
  const overallStatus = getOverallTicketStatus(ticket);
  const statusInfo = STATUS_LABEL[overallStatus] ?? STATUS_LABEL.pending_draw;

  // Best check (highest prize, or most matches)
  const checks = ticket.checks ?? [];
  const bestCheck = checks.reduce<LotteryTicketCheck | null>((best, c) => {
    if (!best) return c;
    if ((c.final_prize ?? 0) > (best.final_prize ?? 0)) return c;
    return best;
  }, null);

  const isXsOs = ticket.game_id === "powerball-xo";

  return (
    <button
      onClick={onClick}
      className="w-full text-left rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 shadow-sm hover:shadow-md transition-shadow space-y-3"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <GameBadge gameId={ticket.game_id} />
        <span className={`text-xs font-semibold rounded-full px-2 py-0.5 ${statusInfo.cls}`}>
          {statusInfo.label}
        </span>
      </div>

      {/* Numbers */}
      {isXsOs ? (
        <div className="flex flex-wrap gap-1.5">
          {(ticket.xs_teams ?? []).map((team, i) => {
            const isMatched = bestCheck?.matched_numbers?.includes(i) ?? false;
            return (
              <NumberBall
                key={`${team}-${i}`}
                number={team}
                variant={isMatched ? "matched" : "xs-team"}
                size="sm"
              />
            );
          })}
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {ticket.numbers.map((n) => {
            const isMatched = bestCheck?.matched_numbers?.includes(n) ?? false;
            return (
              <NumberBall
                key={n}
                number={n}
                variant={isMatched ? "matched" : "default"}
                size="sm"
              />
            );
          })}
          {ticket.bonus_number != null && (
            <NumberBall
              number={ticket.bonus_number}
              variant={bestCheck?.matched_bonus ? "matched-bonus" : "bonus"}
              size="sm"
            />
          )}
        </div>
      )}

      {/* Footer row */}
      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
        <span>
          {ticket.draw_dates.length === 1
            ? formatDate(ticket.draw_dates[0])
            : `${ticket.draw_dates.length} draws · ${formatDate(ticket.draw_dates[0])}`}
        </span>
        {overallStatus === "won" && bestCheck && bestCheck.final_prize > 0 && (
          <span className="text-yellow-600 dark:text-yellow-400 font-semibold">
            ${bestCheck.final_prize.toLocaleString()}
          </span>
        )}
        {ticket.multiplier && game?.multiplierName && (
          <span className="text-purple-500 font-medium">
            {game.multiplierName}
            {ticket.multiplier_value ? ` ${ticket.multiplier_value}x` : ""}
          </span>
        )}
      </div>
    </button>
  );
}
