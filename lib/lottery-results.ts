// ── PA Lottery & Multi-State results fetcher ──────────────────────────────────
// Fetches winning numbers from official sources.
// All results are cached in lottery_draw_results — a date+game combo is only
// fetched once. Sources use their own public JSON endpoints; cache everything.
//
// Source selection:
//  Powerball       → powerball.com API (official, JSON)
//  Mega Millions   → megamillions.com API (official, JSON)
//  Cash4Life       → cash4life.org API (official, JSON)
//  PA games        → palottery.state.pa.us API (official site feed)
//
// If the primary source fails we log but don't throw — the cron retries next run.

import type { LotteryDrawResult } from "./lottery-types";
import type { LotteryGame } from "./lottery-types";

// ─────────────────────────────────────────────────────────────────────────────

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Fetch recent Powerball draws from the official API. */
async function fetchPowerballResults(game: LotteryGame, forDate: string): Promise<Partial<LotteryDrawResult> | null> {
  // Official Powerball.com public API (JSON)
  const url = "https://www.powerball.com/api/v1/nums/pb/recent?states=PA";
  const res = await fetch(url, {
    headers: { "User-Agent": "sriraghavan.dev lottery-tracker/1.0 (personal; not commercial)" },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  const json: unknown = await res.json();
  const rows = Array.isArray(json) ? json : (json as { data?: unknown[] }).data ?? [];
  for (const row of rows as Record<string, unknown>[]) {
    // The API returns rows like { date: "2026-11-13", num1..5, ball, multiplier }
    const drawDate: string = (row["date"] as string ?? "").slice(0, 10);
    if (drawDate !== forDate) continue;
    const nums = [1, 2, 3, 4, 5]
      .map((i) => Number(row[`num${i}`] ?? row[`number${i}`] ?? 0))
      .filter(Boolean);
    if (nums.length !== 5) continue;
    return {
      game_id: game.id,
      draw_date: drawDate,
      numbers: nums,
      bonus_number: Number(row["ball"] ?? row["powerball"] ?? 0) || null,
      multiplier_value: Number(row["multiplier"] ?? row["powerplay"] ?? 0) || null,
      source: "powerball.com",
    };
  }
  return null;
}

/** Fetch Mega Millions results. */
async function fetchMegaMillionsResults(game: LotteryGame, forDate: string): Promise<Partial<LotteryDrawResult> | null> {
  const url = `https://www.megamillions.com/cmspages/utilservice.asmx/GetDrawData?startDate=${forDate}&endDate=${forDate}&numberOfResults=1`;
  const res = await fetch(url, {
    headers: { "User-Agent": "sriraghavan.dev lottery-tracker/1.0 (personal; not commercial)" },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  const text = await res.text();
  // Response is JSON inside a d property or raw JSON
  const json: unknown = JSON.parse(text.replace(/^[^{[]*/, "").replace(/[^}\]]*$/, ""));
  const draws = ((json as { d?: unknown[] }).d ?? (Array.isArray(json) ? json : [json])) as Record<string, unknown>[];
  for (const draw of draws) {
    const drawDate = ((draw["DrawDate"] as string) ?? "").slice(0, 10);
    if (drawDate !== forDate) continue;
    const nums = ((draw["WinningNumbers"] as string) ?? "")
      .split(" ")
      .map(Number)
      .filter((n) => n > 0);
    if (nums.length !== 5) continue;
    return {
      game_id: game.id,
      draw_date: drawDate,
      numbers: nums,
      bonus_number: Number(draw["MegaBall"] ?? draw["megaball"] ?? 0) || null,
      multiplier_value: Number(draw["Megaplier"] ?? draw["megaplier"] ?? 0) || null,
      source: "megamillions.com",
    };
  }
  return null;
}

/** Fetch PA Lottery game results (Cash 5, Match 6, Treasure Hunt, Pick 2–5). */
async function fetchPALotteryResults(game: LotteryGame, forDate: string): Promise<Partial<LotteryDrawResult> | null> {
  // PA Lottery exposes a JSON endpoint their own frontend uses.
  // Endpoint: https://www.palottery.state.pa.us/api/v1/DrawGames/WinningNumbers
  // with query params: gameId=<code>&startDate=<YYYY-MM-DD>&endDate=<YYYY-MM-DD>
  const code = game.paGameCode ?? game.id;
  const url = `https://www.palottery.state.pa.us/api/v1/DrawGames/WinningNumbers?gameSlug=${encodeURIComponent(code)}&startDate=${forDate}&endDate=${forDate}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "sriraghavan.dev lottery-tracker/1.0 (personal; not commercial)" },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  const json: unknown = await res.json();
  const draws = (Array.isArray(json) ? json : (json as { results?: unknown[] }).results ?? []) as Record<string, unknown>[];
  for (const draw of draws) {
    const drawDate = ((draw["drawDate"] as string) ?? (draw["date"] as string) ?? "").slice(0, 10);
    if (drawDate !== forDate) continue;
    const rawNums = (draw["winningNumbers"] as string) ?? (draw["numbers"] as string) ?? "";
    const nums = rawNums.split(/[\s,-]+/).map(Number).filter((n) => !isNaN(n));
    if (!nums.length) continue;
    return {
      game_id: game.id,
      draw_date: drawDate,
      numbers: nums,
      bonus_number: Number(draw["bonusNumber"] ?? draw["bonus"] ?? 0) || null,
      multiplier_value: null,
      source: "palottery.state.pa.us",
    };
  }
  return null;
}

/** Fetch Cash4Life results. */
async function fetchCash4LifeResults(game: LotteryGame, forDate: string): Promise<Partial<LotteryDrawResult> | null> {
  const url = `https://www.cash4life.org/winningnumbers/ajax?action=get_draw_results&draw_date=${forDate}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "sriraghavan.dev lottery-tracker/1.0 (personal; not commercial)" },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    // Fall back to PA Lottery
    return fetchPALotteryResults(game, forDate);
  }
  const json: unknown = await res.json();
  const draw = (json as { data?: Record<string, unknown> }).data ?? (json as Record<string, unknown>);
  const rawNums = (draw["numbers"] as string) ?? (draw["winning_numbers"] as string) ?? "";
  const nums = rawNums.split(/[\s,-]+/).map(Number).filter((n) => !isNaN(n) && n > 0);
  if (!nums.length) return fetchPALotteryResults(game, forDate);
  return {
    game_id: game.id,
    draw_date: forDate,
    numbers: nums,
    bonus_number: Number(draw["cashBall"] ?? draw["cash_ball"] ?? draw["bonus"] ?? 0) || null,
    multiplier_value: null,
    source: "cash4life.org",
  };
}

// ── Main dispatcher ───────────────────────────────────────────────────────────

/**
 * Fetch winning numbers for a game on a specific draw date.
 * Returns null if unavailable / draw hasn't happened yet.
 */
export async function fetchWinningNumbers(
  game: LotteryGame,
  drawDate: Date | string
): Promise<Partial<LotteryDrawResult> | null> {
  const dateStr = typeof drawDate === "string" ? drawDate.slice(0, 10) : isoDate(drawDate);

  try {
    switch (game.resultSource) {
      case "powerball":
        return await fetchPowerballResults(game, dateStr);
      case "megamillions":
        return await fetchMegaMillionsResults(game, dateStr);
      case "cash4life":
        return await fetchCash4LifeResults(game, dateStr);
      case "palottery":
      default:
        return await fetchPALotteryResults(game, dateStr);
    }
  } catch (err) {
    console.error(`[lottery-results] Failed to fetch ${game.id} for ${dateStr}:`, err);
    return null;
  }
}
