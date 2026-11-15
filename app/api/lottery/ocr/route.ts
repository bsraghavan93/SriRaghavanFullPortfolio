// POST /api/lottery/ocr
// Accepts a base64-encoded image (EXIF already stripped by the client via canvas).
// Sends it to Claude Vision to extract lottery ticket data.
// Rate-limited to 10 requests per hour per IP (simple in-memory).

import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

const PERSONAL_PASSWORD = process.env.PERSONAL_PASSWORD ?? "Jarvison";

// Simple in-memory rate limiter (resets on cold start — fine for personal use)
const rateLimitMap = new Map<string, { count: number; reset: number }>();
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.reset) {
    rateLimitMap.set(ip, { count: 1, reset: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT) return false;
  entry.count++;
  return true;
}

function getIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

function authOk(req: NextRequest): boolean {
  const header = req.headers.get("x-auth");
  return header === PERSONAL_PASSWORD;
}

const OCR_PROMPT = `You are reading a Pennsylvania (PA) lottery ticket. Extract all information and return it as valid JSON.

Return ONLY a JSON object with these fields (use null for anything you can't read clearly):
{
  "game": string | null,           // e.g. "Powerball", "Mega Millions", "Cash 5", "Pick 3", "Powerball Xs & Os"
  "numbers": number[],             // main numbers (for Pick games, each digit as a number 0-9)
  "bonusNumber": number | null,    // Powerball, Mega Ball, Cash Ball, etc.
  "xsTeams": string[] | null,      // ONLY for Powerball Xs & Os: 8 NFL team abbreviations e.g. ["PHI","PIT",...]
  "multiplier": boolean,           // true if Power Play / Megaplier box was checked / purchased
  "multiplierValue": number | null,// if visible on ticket (e.g. 3x, 5x)
  "numDraws": number,              // how many draws purchased (default 1)
  "drawDates": string[],           // ISO dates YYYY-MM-DD, one per draw. Infer from purchase date + draw schedule if not shown.
  "quickPick": boolean,            // true if "QP" or "Quick Pick" printed
  "price": number | null,          // total ticket price in dollars
  "purchaseDate": string | null,   // ISO date YYYY-MM-DD
  "serial": string | null,         // ticket serial / barcode number if visible
  "confidence": "high" | "medium" | "low",
  "notes": string | null           // anything unusual or uncertain
}

PA Lottery game rules for context:
- Powerball: 5 numbers (1-69) + 1 Powerball (1-26), draws Mon/Wed/Sat
- Mega Millions: 5 numbers (1-70) + 1 Mega Ball (1-25), draws Tue/Fri
- Cash 5: 5 numbers (1-43), draws daily
- Match 6: 6 numbers (1-49), draws Mon/Wed/Sat
- Cash4Life: 5 numbers (1-60) + 1 Cash Ball (1-4), draws daily
- Treasure Hunt: 5 numbers (1-30), draws daily
- Pick 2/3/4/5: single digits 0-9, draws twice daily
- Powerball Xs & Os: 8 NFL team abbreviations (3-letter codes)

Be as accurate as possible. If you are uncertain about a number, still include your best guess but set confidence to "low".`;

export async function POST(req: NextRequest): Promise<NextResponse> {
  // Auth check
  if (!authOk(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Rate limit
  const ip = getIp(req);
  if (!checkRateLimit(ip)) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  let imageBase64: string;
  let mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif";

  try {
    const body = await req.json() as { image?: string; mediaType?: string };
    if (!body.image) return NextResponse.json({ error: "Missing image" }, { status: 400 });
    imageBase64 = body.image;
    const mt = body.mediaType ?? "image/jpeg";
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mt)) {
      return NextResponse.json({ error: "Unsupported media type" }, { status: 400 });
    }
    mediaType = mt as typeof mediaType;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "OCR service not configured" }, { status: 503 });
  }

  try {
    const client = new Anthropic({ apiKey });
    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: mediaType, data: imageBase64 },
            },
            { type: "text", text: OCR_PROMPT },
          ],
        },
      ],
    });

    const rawText = message.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { type: "text"; text: string }).text)
      .join("");

    // Extract JSON from Claude's response (it may wrap it in ```json blocks)
    const jsonMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/) ?? rawText.match(/(\{[\s\S]*\})/);
    const jsonStr = jsonMatch ? jsonMatch[1] : rawText;

    let extraction: unknown;
    try {
      extraction = JSON.parse(jsonStr);
    } catch {
      return NextResponse.json({ error: "Could not parse OCR response", raw: rawText }, { status: 422 });
    }

    return NextResponse.json({ extraction });
  } catch (err) {
    console.error("[ocr] Claude API error:", err);
    return NextResponse.json({ error: "OCR service error" }, { status: 503 });
  }
}
