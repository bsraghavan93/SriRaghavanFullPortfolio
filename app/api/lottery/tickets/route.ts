// POST /api/lottery/tickets — save a confirmed ticket (+ upload photo to Supabase Storage)
// GET  /api/lottery/tickets — list all tickets

import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import type { LotteryTicket } from "@/lib/lottery-types";

const PERSONAL_PASSWORD = process.env.PERSONAL_PASSWORD ?? "Jarvison";
const BUCKET = "lottery-tickets";

function authOk(req: NextRequest): boolean {
  return req.headers.get("x-auth") === PERSONAL_PASSWORD;
}

// ── POST: save ticket ─────────────────────────────────────────────────────────
export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!authOk(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: {
    ticket: Omit<LotteryTicket, "id" | "created_at" | "photo_url" | "checks">;
    photoBase64?: string;
    photoMediaType?: string;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const sb = createServerClient();

  // Upload photo to Supabase Storage if provided
  let photoUrl: string | null = null;
  if (body.photoBase64) {
    const buf = Buffer.from(body.photoBase64, "base64");
    const ext = body.photoMediaType?.includes("png") ? "png" : "jpg";
    const fileName = `${Date.now()}.${ext}`;

    const { error: uploadErr } = await sb.storage
      .from(BUCKET)
      .upload(fileName, buf, {
        contentType: body.photoMediaType ?? "image/jpeg",
        upsert: false,
      });

    if (uploadErr) {
      console.error("[tickets] Storage upload error:", uploadErr);
      // Don't fail the whole request — just skip the photo
    } else {
      photoUrl = fileName;
    }
  }

  const { data, error } = await sb
    .from("lottery_tickets")
    .insert({ ...body.ticket, photo_url: photoUrl })
    .select()
    .single();

  if (error) {
    console.error("[tickets] Insert error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Create a pending check row for each draw date
  if (data && body.ticket.draw_dates?.length) {
    const checks = body.ticket.draw_dates.map((d) => ({
      ticket_id: (data as { id: string }).id,
      draw_date: d,
      status: "pending",
    }));
    await sb.from("lottery_ticket_checks").insert(checks);
  }

  return NextResponse.json({ ticket: data });
}

// ── GET: list tickets ─────────────────────────────────────────────────────────
export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!authOk(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sb = createServerClient();
  const { data, error } = await sb
    .from("lottery_tickets")
    .select("*, checks:lottery_ticket_checks(*)")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ tickets: data });
}
