// POST /api/lottery/check-tickets
// Called by Vercel Cron after draw times. Checks all pending tickets against
// available results and updates their status.
//
// Auth: Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` automatically.

import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { fetchWinningNumbers } from "@/lib/lottery-results";
import { evaluateTicket } from "@/lib/lottery-checker";
import { getGame, LOTTERY_GAMES } from "@/lib/lottery-games";
import type { LotteryTicket, LotteryDrawResult } from "@/lib/lottery-types";

function authOk(req: NextRequest): boolean {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.LOTTERY_CRON_SECRET;
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) return true;
  // Also allow personal password for manual triggers from the UI
  const xAuth = req.headers.get("x-auth");
  const pw = process.env.PERSONAL_PASSWORD ?? "Jarvison";
  return xAuth === pw;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!authOk(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sb = createServerClient();
  const today = new Date().toISOString().slice(0, 10);

  // Find all pending checks whose draw_date has passed
  const { data: pendingChecks, error: pcErr } = await sb
    .from("lottery_ticket_checks")
    .select("*, ticket:lottery_tickets(*)")
    .eq("status", "pending")
    .lte("draw_date", today);

  if (pcErr) return NextResponse.json({ error: pcErr.message }, { status: 500 });
  if (!pendingChecks?.length) return NextResponse.json({ checked: 0, message: "Nothing pending" });

  let checked = 0;
  let won = 0;
  const errors: string[] = [];

  for (const check of pendingChecks) {
    const ticket = check.ticket as LotteryTicket;
    const drawDate: string = check.draw_date;
    const game = getGame(ticket.game_id);
    if (!game) continue;

    // Try to get cached result first
    const { data: cached } = await sb
      .from("lottery_draw_results")
      .select("*")
      .eq("game_id", ticket.game_id)
      .eq("draw_date", drawDate)
      .maybeSingle();

    let result: LotteryDrawResult | null = cached as LotteryDrawResult | null;

    if (!result) {
      // Fetch from source and cache
      const fetched = await fetchWinningNumbers(game, drawDate);
      if (!fetched || !fetched.numbers?.length) {
        // Results not yet available — skip, cron will retry
        continue;
      }
      const { data: saved, error: saveErr } = await sb
        .from("lottery_draw_results")
        .upsert(
          { ...fetched, fetched_at: new Date().toISOString() },
          { onConflict: "game_id,draw_date" }
        )
        .select()
        .single();

      if (saveErr) {
        errors.push(`Save result ${ticket.game_id}/${drawDate}: ${saveErr.message}`);
        continue;
      }
      result = saved as LotteryDrawResult;
    }

    // Evaluate ticket against result
    const checkResult = evaluateTicket(ticket, result);
    if (!checkResult) continue;

    const { error: updateErr } = await sb
      .from("lottery_ticket_checks")
      .update({
        result_id: result.id,
        matched_numbers: checkResult.matchedNumbers,
        matched_bonus: checkResult.matchedBonus,
        prize_tier: checkResult.prizeTier,
        base_prize: checkResult.basePrize,
        multiplier_applied: checkResult.multiplierApplied,
        final_prize: checkResult.finalPrize,
        status: checkResult.status,
        checked_at: new Date().toISOString(),
      })
      .eq("id", check.id);

    if (updateErr) {
      errors.push(`Update check ${check.id}: ${updateErr.message}`);
      continue;
    }

    checked++;
    if (checkResult.status === "won") won++;
  }

  return NextResponse.json({ checked, won, errors: errors.length ? errors : undefined });
}
