// ── Lottery prize matching & checking ────────────────────────────────────────
// Pure functions — no I/O, fully unit-tested.

import type { LotteryGame, LotteryTicket, LotteryDrawResult, LotteryTicketCheck } from "./lottery-types";
import { getGame } from "./lottery-games";

// ── Matching helpers ──────────────────────────────────────────────────────────

/** Count how many ticket numbers appear in the drawn numbers. */
export function countMatches(ticketNumbers: number[], drawnNumbers: number[]): number {
  const drawn = new Set(drawnNumbers);
  return ticketNumbers.filter((n) => drawn.has(n)).length;
}

/** Returns the specific ticket numbers that matched. */
export function getMatchedNumbers(ticketNumbers: number[], drawnNumbers: number[]): number[] {
  const drawn = new Set(drawnNumbers);
  return ticketNumbers.filter((n) => drawn.has(n));
}

/** For Powerball Xs & Os — count matching team abbreviations (case-insensitive). */
export function countTeamMatches(ticketTeams: string[], drawnTeams: string[]): number {
  const drawn = new Set(drawnTeams.map((t) => t.toUpperCase()));
  return ticketTeams.filter((t) => drawn.has(t.toUpperCase())).length;
}

// ── Prize calculation ─────────────────────────────────────────────────────────

export interface CheckResult {
  matchedNumbers: number[];
  matchCount: number;
  matchedBonus: boolean;
  prizeTier: string | null;
  basePrize: number;
  multiplierApplied: number | null;
  finalPrize: number;
  status: 'won' | 'not_a_winner';
}

/**
 * Determine the prize for one ticket against one draw result.
 * Returns full check result including tier name and final amount.
 */
export function checkTicket(
  ticket: LotteryTicket,
  result: LotteryDrawResult,
  game: LotteryGame
): CheckResult {
  let matchCount: number;
  let matchedNumbers: number[];
  let matchedBonus = false;

  if (game.xsAndOs) {
    // Xs & Os: match team abbreviations
    const tTeams = ticket.xs_teams ?? [];
    const rTeams = (result.numbers ?? []).map((i) => game.id); // teams stored as numbers (index)
    // For Xs & Os we store drawn teams as numbers (indices) and ticket as strings
    // Compare by count
    matchCount = countTeamMatches(
      ticket.xs_teams ?? [],
      (result.numbers ?? []).map((i) => String(i))
    );
    matchedNumbers = [];
  } else {
    matchedNumbers = getMatchedNumbers(ticket.numbers, result.numbers);
    matchCount = matchedNumbers.length;
    if (game.bonusCount > 0 && ticket.bonus_number !== null && result.bonus_number !== null) {
      matchedBonus = ticket.bonus_number === result.bonus_number;
    }
  }

  // Find the best matching prize tier
  for (const tier of game.prizeTiers) {
    if (tier.match === matchCount && tier.bonusMatch === matchedBonus) {
      // Matched this tier
      let basePrize = tier.amount;
      let multiplierApplied: number | null = null;
      let finalPrize = basePrize;

      if (tier.pariMutuel || tier.lifeAnnuity) {
        // Jackpot / annuity — we can't compute exact amount here
        finalPrize = 0;
      } else if (tier.powerPlayMultiplied && ticket.multiplier && ticket.multiplier_value) {
        multiplierApplied = ticket.multiplier_value;
        finalPrize = basePrize * ticket.multiplier_value;
        // Powerball $1M prize is capped at $2M with 2x even with higher multipliers per rules
        if (game.id === "powerball" && tier.amount === 1000000 && ticket.multiplier_value > 2) {
          multiplierApplied = 2;
          finalPrize = 2000000;
        }
      } else {
        finalPrize = basePrize;
      }

      return {
        matchedNumbers,
        matchCount,
        matchedBonus,
        prizeTier: tier.name,
        basePrize,
        multiplierApplied,
        finalPrize,
        status: 'won',
      };
    }
  }

  // Check if only the main numbers matched (no bonus required tier exists)
  // Some games don't have a bonus, so check without bonus too
  if (game.bonusCount === 0) {
    for (const tier of game.prizeTiers) {
      if (tier.match === matchCount) {
        const basePrize = tier.amount;
        return {
          matchedNumbers,
          matchCount,
          matchedBonus: false,
          prizeTier: tier.name,
          basePrize,
          multiplierApplied: null,
          finalPrize: basePrize,
          status: 'won',
        };
      }
    }
  }

  return {
    matchedNumbers,
    matchCount,
    matchedBonus,
    prizeTier: null,
    basePrize: 0,
    multiplierApplied: null,
    finalPrize: 0,
    status: 'not_a_winner',
  };
}

/**
 * Build a LotteryTicketCheck row from a check result.
 */
export function buildCheckRow(
  ticketId: string,
  drawDate: string,
  resultId: string | null,
  result: CheckResult
): Omit<LotteryTicketCheck, 'id' | 'checked_at'> {
  return {
    ticket_id: ticketId,
    draw_date: drawDate,
    result_id: resultId,
    matched_numbers: result.matchedNumbers,
    matched_bonus: result.matchedBonus,
    prize_tier: result.prizeTier,
    base_prize: result.basePrize,
    multiplier_applied: result.multiplierApplied,
    final_prize: result.finalPrize,
    status: result.status,
  };
}

/**
 * Convenience: check a ticket + draw result, returning the check row shape.
 * Returns null if the game is not found.
 */
export function evaluateTicket(
  ticket: LotteryTicket,
  result: LotteryDrawResult
): CheckResult | null {
  const game = getGame(ticket.game_id);
  if (!game) return null;
  return checkTicket(ticket, result, game);
}

// ── Power Play / Megaplier value extraction ───────────────────────────────────

/**
 * Power Play 10x is only available when the jackpot is ≤ $150M.
 * This helper derives the drawn multiplier value from result metadata.
 * multiplier_value in LotteryDrawResult is the drawn Power Play/Megaplier number.
 */
export function getMultiplierValue(result: LotteryDrawResult): number | null {
  return result.multiplier_value ?? null;
}

// ── Overall ticket status across multiple draws ───────────────────────────────

export type OverallStatus = 'pending_draw' | 'pending_check' | 'won' | 'not_a_winner';

export function getOverallStatus(
  draws: { draw_date: string; status: string }[],
  today: string
): OverallStatus {
  if (draws.length === 0) return 'pending_draw';
  if (draws.some((d) => d.status === 'won')) return 'won';
  if (draws.some((d) => d.draw_date > today)) return 'pending_draw';
  if (draws.some((d) => d.status === 'pending')) return 'pending_check';
  return 'not_a_winner';
}
