// GET /api/lottery/results?gameId=powerball&date=2026-11-13
// Fetches (or returns cached) winning numbers for a game + draw date.
// Called on-demand from the UI for the latest results display.

import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { fetchWinningNumbers } from "@/lib/lottery-results";
import { getGame } from "@/lib/lottery-games";

const PERSONAL_PASSWORD = process.env.PERSONAL_PASSWORD ?? "Jarvison";

function authOk(req: NextRequest): boolean {
  return req.headers.get("x-auth") === PERSONAL_PASSWORD;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!authOk(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const gameId = searchParams.get("gameId");
  const date = searchParams.get("date");

  if (!gameId || !date) {
    return NextResponse.json({ error: "Missing gameId or date" }, { status: 400 });
  }

  const game = getGame(gameId);
  if (!game) return NextResponse.json({ error: "Unknown game" }, { status: 404 });

  const sb = createServerClient();

  // Return cached result if already in DB
  const { data: cached } = await sb
    .from("lottery_draw_results")
    .select("*")
    .eq("game_id", gameId)
    .eq("draw_date", date)
    .maybeSingle();

  if (cached) return NextResponse.json({ result: cached });

  // Fetch from source
  const fetched = await fetchWinningNumbers(game, date);
  if (!fetched) {
    return NextResponse.json({ result: null, message: "Results not yet available" });
  }

  const { data: saved, error } = await sb
    .from("lottery_draw_results")
    .upsert({ ...fetched, fetched_at: new Date().toISOString() }, { onConflict: "game_id,draw_date" })
    .select()
    .single();

  if (error) {
    console.error("[results] DB upsert error:", error);
    return NextResponse.json({ result: fetched });
  }

  return NextResponse.json({ result: saved });
}
