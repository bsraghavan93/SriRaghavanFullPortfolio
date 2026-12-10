"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Volume2, VolumeX, WifiOff, X, Plus, Trash2, LayoutGrid, ChevronLeft, ChevronRight } from "lucide-react";
import { useNotes } from "@/hooks/useNotes";

// ── Local automation-server helpers ────────────────────────────────────────
// Same local Flask server the mute button already talks to (see
// local-automation-server/app.py) — every dock icon below calls a named
// action registered there (POST /run/<name>), which does the real OS-level
// work (launching Chrome fullscreen, starting a native app, etc.).
const MUTE_TOKEN = process.env.NEXT_PUBLIC_MUTE_API_TOKEN ?? "";
const MUTE_BASE  = "http://localhost:5051";

async function muteApiFetch(path: string, method = "GET"): Promise<boolean | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3000);
  try {
    const r = await fetch(`${MUTE_BASE}${path}`, {
      method,
      headers: { "X-API-Token": MUTE_TOKEN },
      signal: ctrl.signal,
    });
    if (!r.ok) return null;
    const d = await r.json() as Record<string, Record<string, boolean>>;
    return d.result?.muted ?? d.state?.muted ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Fire-and-check a named automation action. Returns whether the local server
// actually ran it — callers use this to fall back gracefully when it's offline.
async function runAction(name: string): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3000);
  try {
    const r = await fetch(`${MUTE_BASE}/run/${name}`, {
      method: "POST",
      headers: { "X-API-Token": MUTE_TOKEN },
      signal: ctrl.signal,
    });
    return r.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

// ── Constants ──────────────────────────────────────────────────────────────
const AUTH_KEY = "personal_authed";

const DAYS_SHORT = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const MONTHS     = ["January","February","March","April","May","June","July","August","September","October","November","December"];

const ZONES = [
  { label: "PST", city: "Los Angeles", tz: "America/Los_Angeles", color: "#a78bfa", glow: "rgba(167,139,250,0.55)" },
  { label: "CST", city: "Chicago",     tz: "America/Chicago",     color: "#34d399", glow: "rgba(52,211,153,0.55)"  },
  { label: "EST", city: "New York",    tz: "America/New_York",    color: "#f472b6", glow: "rgba(244,114,182,0.55)" },
];

// The two mini clock slots (left card) are user-selectable from this catalog;
// the big EST clock stays fixed. Each slot keeps its own fixed color
// (matching ZONES[0]/[1] above) regardless of which city is picked — only
// the city/timezone changes. The on-screen zone label (PST, GMT+2, IST, …)
// is derived live from the timezone via Intl rather than stored here, so it
// stays correct across DST changes instead of being a fixed, eventually-wrong string.
type WorldClockCity = { city: string; country: string; tz: string };
const WORLD_CLOCK_CATALOG: WorldClockCity[] = [
  { city: "Los Angeles",  country: "USA",           tz: "America/Los_Angeles" },
  { city: "Denver",       country: "USA",           tz: "America/Denver" },
  { city: "Chicago",      country: "USA",           tz: "America/Chicago" },
  { city: "New York",     country: "USA",           tz: "America/New_York" },
  { city: "Toronto",      country: "Canada",        tz: "America/Toronto" },
  { city: "Mexico City",  country: "Mexico",        tz: "America/Mexico_City" },
  { city: "São Paulo",    country: "Brazil",        tz: "America/Sao_Paulo" },
  { city: "London",       country: "UK",            tz: "Europe/London" },
  { city: "Paris",        country: "France",        tz: "Europe/Paris" },
  { city: "Berlin",       country: "Germany",       tz: "Europe/Berlin" },
  { city: "Athens",       country: "Greece",        tz: "Europe/Athens" },
  { city: "Moscow",       country: "Russia",        tz: "Europe/Moscow" },
  { city: "Dubai",        country: "UAE",           tz: "Asia/Dubai" },
  { city: "Mumbai",       country: "India",         tz: "Asia/Kolkata" },
  { city: "Chennai",      country: "India",         tz: "Asia/Kolkata" },
  { city: "Dhaka",        country: "Bangladesh",    tz: "Asia/Dhaka" },
  { city: "Bangkok",      country: "Thailand",      tz: "Asia/Bangkok" },
  { city: "Singapore",    country: "Singapore",     tz: "Asia/Singapore" },
  { city: "Hong Kong",    country: "China",         tz: "Asia/Hong_Kong" },
  { city: "Shanghai",     country: "China",         tz: "Asia/Shanghai" },
  { city: "Tokyo",        country: "Japan",         tz: "Asia/Tokyo" },
  { city: "Seoul",        country: "South Korea",   tz: "Asia/Seoul" },
  { city: "Sydney",       country: "Australia",     tz: "Australia/Sydney" },
  { city: "Melbourne",    country: "Australia",     tz: "Australia/Melbourne" },
  { city: "Auckland",     country: "New Zealand",   tz: "Pacific/Auckland" },
  { city: "Cairo",        country: "Egypt",         tz: "Africa/Cairo" },
  { city: "Johannesburg", country: "South Africa",  tz: "Africa/Johannesburg" },
  { city: "Lagos",        country: "Nigeria",       tz: "Africa/Lagos" },
];
const WORLD_CLOCK_STORAGE_KEY = "ipaddock_world_clocks_v1";
const WORLD_CLOCK_SLOT_STYLE = [
  { color: "#a78bfa", glow: "rgba(167,139,250,0.55)" },
  { color: "#34d399", glow: "rgba(52,211,153,0.55)" },
];

function getTzAbbr(tz: string, now: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(now);
  return parts.find(p => p.type === "timeZoneName")?.value ?? "";
}

// ── Brand icons (inline SVG, real logo marks instead of generic emoji) ─────
function GoogleGIcon() {
  return (
    <svg width="62%" height="62%" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12 c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24 c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"/>
      <path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039 l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"/>
      <path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36 c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"/>
      <path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571 c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z"/>
    </svg>
  );
}

function YouTubeIcon() {
  return (
    <svg width="70%" height="70%" viewBox="0 0 24 24">
      <path fill="#FF0000" d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"/>
      <path fill="#FFFFFF" d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  );
}

function GmailIcon() {
  return (
    <svg width="66%" height="66%" viewBox="0 0 48 48">
      <path fill="#4CAF50" d="M45,16.2l-5,2.75l-5,4.75L35,40h7c1.657,0,3-1.343,3-3V16.2z"/>
      <path fill="#1E88E5" d="M3,16.2l3.614,1.71L13,23.7V40H6c-1.657,0-3-1.343-3-3V16.2z"/>
      <path fill="#E53935" d="M35,11.2v12.5l-11,8.334L13,23.7V11.2l11,8.334L35,11.2z"/>
      <path fill="#C62828" d="M3,12.298V16.2l10,7.5V11.2L9.876,8.859C9.132,8.301,8.228,8,7.298,8h-.789C4.573,8,3,9.573,3,11.509V12.298z"/>
      <path fill="#FBC02D" d="M45,12.298V16.2l-10,7.5V11.2l3.124-2.341C38.868,8.301,39.772,8,40.702,8h.789C43.427,8,45,9.573,45,11.509V12.298z"/>
    </svg>
  );
}

function YouTubeMusicIcon() {
  return (
    <svg width="70%" height="70%" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="12" fill="#FF0000"/>
      <circle cx="12" cy="12" r="7.7" fill="#FFFFFF"/>
      <circle cx="12" cy="12" r="6.2" fill="#FF0000"/>
      <path fill="#FFFFFF" d="M9.8 8.6v6.8l5.9-3.4z"/>
    </svg>
  );
}

function ClaudeIcon() {
  // Anthropic's sunburst mark — 8 tapered rays radiating from the center.
  return (
    <svg width="64%" height="64%" viewBox="0 0 24 24">
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x="11.15" y="1.5" width="1.7" height="8.5" rx="0.85" fill="#D97757" transform={`rotate(${i * 45} 12 12)`} />
      ))}
    </svg>
  );
}

// Each opens fullscreen via the local automation server's matching action
// (see local-automation-server/actions/browser.py); `fallbackUrl` is used if
// that server is offline, opening a normal maximized browser tab instead.
const SHORTCUTS = [
  { label: "Search",   Icon: GoogleGIcon,      action: "open_google_search",  fallbackUrl: "https://google.com" },
  { label: "YouTube",  Icon: YouTubeIcon,      action: "open_youtube",        fallbackUrl: "https://youtube.com" },
  { label: "Gmail",    Icon: GmailIcon,        action: "open_gmail",          fallbackUrl: "https://mail.google.com" },
  { label: "Playlist", Icon: YouTubeMusicIcon, action: "open_tamil_playlist", fallbackUrl: "https://www.youtube.com/results?search_query=tamil+latest+hit+songs+playlist" },
  { label: "Usage",    Icon: ClaudeIcon,       action: "open_claude_usage",  fallbackUrl: "https://claude.ai/new#settings/usage" },
];

// App drawer — native desktop apps, categorized. These only work while the
// local automation server is running (a browser can't launch a native .exe
// on its own); action names map 1:1 to local-automation-server/actions/apps.py.
const APP_CATEGORIES = [
  {
    title: "Design",
    apps: [
      { label: "Photoshop",     emoji: "🎨", action: "launch_photoshop" },
      { label: "After Effects", emoji: "🎬", action: "launch_aftereffects" },
      { label: "Lightroom",     emoji: "📷", action: "launch_lightroom" },
    ],
  },
  {
    title: "Development",
    apps: [
      { label: "Visual Studio", emoji: "🛠️", action: "launch_visual_studio" },
      { label: "VS Code",       emoji: "💻", action: "launch_vscode" },
    ],
  },
  {
    title: "3D & Printing",
    apps: [
      { label: "Blender",  emoji: "🧊", action: "launch_blender" },
      { label: "Creality",  emoji: "🖨️", action: "launch_creality" },
    ],
  },
  {
    title: "Productivity",
    apps: [
      { label: "Claude", emoji: "🤖", action: "launch_claude" },
    ],
  },
];

// ── WMO weather codes ──────────────────────────────────────────────────────
function wmoIcon(code: number): string {
  if (code === 0) return "☀️";
  if (code <= 2)  return "🌤";
  if (code === 3) return "☁️";
  if (code <= 49) return "🌫";
  if (code <= 55) return "🌦";
  if (code <= 65) return "🌧";
  if (code <= 77) return "❄️";
  if (code <= 82) return "🌦";
  if (code <= 86) return "❄️";
  return "⛈";
}
function wmoDesc(code: number): string {
  if (code === 0) return "Clear Sky";
  if (code === 1) return "Mainly Clear";
  if (code === 2) return "Partly Cloudy";
  if (code === 3) return "Overcast";
  if (code <= 49) return "Fog";
  if (code <= 55) return "Drizzle";
  if (code <= 65) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Showers";
  if (code <= 86) return "Snow Showers";
  return "Thunderstorm";
}
const cToF = (c: number) => Math.round(c * 9 / 5 + 32);

// ── XHR helper ─────────────────────────────────────────────────────────────
function xhrGet(url: string, onOk: (d: unknown) => void, onErr: () => void) {
  const xhr = new XMLHttpRequest();
  xhr.open("GET", url, true);
  xhr.onreadystatechange = function () {
    if (xhr.readyState !== 4) return;
    if (xhr.status === 200) { try { onOk(JSON.parse(xhr.responseText)); } catch { onErr(); } }
    else onErr();
  };
  xhr.onerror = onErr;
  try { xhr.send(); } catch { onErr(); }
}

// ── Internet speed test widget ─────────────────────────────────────────────
// Uses Cloudflare's public speed-test endpoints (CORS-open, no key needed):
//   GET  /__down?bytes=N  -> streams N bytes of data
//   POST /__up            -> swallows the request body
// We time the transfer via XHR progress events and cap each phase so a slow
// connection can't hang the widget. XHR (not fetch streaming) keeps it working
// on older iPad Safari.
const SPEED_DOWN_URL = "https://speed.cloudflare.com/__down?bytes=25000000";
const SPEED_UP_URL   = "https://speed.cloudflare.com/__up";
const SPEED_MAX_MS   = 6000;

function measureTransfer(
  kind: "down" | "up",
  onProgress: (mbps: number) => void,
  onDone: (mbps: number | null) => void,
) {
  const xhr = new XMLHttpRequest();
  const target = kind === "up" ? xhr.upload : xhr;
  let t0 = 0, last = 0, finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    onDone(last > 0 ? last : null);
  };
  const tick = (loaded: number) => {
    const now = performance.now();
    if (!t0) { t0 = now; return; } // start the clock at first byte
    const sec = (now - t0) / 1000;
    if (sec < 0.15) return;        // ignore the noisy first instants
    last = (loaded * 8) / 1e6 / sec;
    onProgress(last);
    if (now - t0 > SPEED_MAX_MS) { try { xhr.abort(); } catch {} finish(); }
  };

  target.onprogress = (e: ProgressEvent) => tick(e.loaded);
  xhr.onload  = finish;
  xhr.onabort = finish;
  xhr.onerror = () => { if (!finished) { finished = true; onDone(last > 0 ? last : null); } };

  try {
    if (kind === "down") {
      xhr.open("GET", `${SPEED_DOWN_URL}&r=${Date.now()}`, true);
      xhr.send();
    } else {
      xhr.open("POST", `${SPEED_UP_URL}?r=${Date.now()}`, true);
      xhr.send(new Uint8Array(12_000_000));
    }
  } catch { onDone(null); }
}

const fmtMbps = (v: number | null) =>
  v === null ? "—" : v >= 100 ? Math.round(v).toString() : v.toFixed(1);

function SpeedWidget() {
  const [phase, setPhase] = useState<"idle" | "down" | "up" | "done" | "error">("idle");
  const [down, setDown] = useState<number | null>(null);
  const [up,   setUp]   = useState<number | null>(null);
  const busy = phase === "down" || phase === "up";

  const run = () => {
    if (busy) return;
    setDown(null); setUp(null); setPhase("down");
    measureTransfer("down", v => setDown(v), d => {
      setDown(d);
      setPhase("up");
      measureTransfer("up", v => setUp(v), u => {
        setUp(u);
        setPhase(d === null && u === null ? "error" : "done");
      });
    });
  };

  const labelStyle: React.CSSProperties = {
    fontSize: "clamp(8px,min(0.95vw,1.1vh),12px)", letterSpacing: "0.28em",
    textTransform: "uppercase", color: T.muted, fontWeight: 600,
  };
  const unitStyle: React.CSSProperties = {
    fontSize: "clamp(8px,min(1vw,1.2vh),12px)", letterSpacing: "0.18em",
    color: T.muted, fontWeight: 600, marginLeft: 6,
  };

  return (
    <div
      onClick={run}
      style={{
        ...card, flex: "0 0 auto", position: "relative", overflow: "hidden", cursor: "pointer",
        minHeight: "clamp(84px,14vh,150px)", padding: "clamp(8px,1.4vh,16px) clamp(12px,1.6vw,20px)",
        display: "flex", flexDirection: "column", justifyContent: "space-between",
        touchAction: "manipulation", WebkitTapHighlightColor: "transparent",
        boxShadow: busy ? "0 0 28px rgba(124,90,245,0.28)" : "none",
        transition: "box-shadow 0.3s ease",
      }}
    >
      {/* soft violet glow, same family as the clock orbs */}
      <div style={{ position:"absolute", inset:0, pointerEvents:"none", background:"radial-gradient(ellipse at 15% 20%, rgba(124,90,245,0.16), transparent 60%)" }} />
      {busy && (
        <div style={{ position:"absolute", left:0, right:0, top:0, height:"40%", pointerEvents:"none", background:"linear-gradient(180deg, transparent, rgba(167,139,250,0.14), transparent)", animation:"scan-line 1.8s linear infinite" }} />
      )}

      {/* Download — large */}
      <div style={{ position:"relative" }}>
        <div style={{ ...labelStyle, color: phase === "down" ? "#a78bfa" : T.muted }}>
          {phase === "down" ? "Download · testing" : "Download"}
        </div>
        <div style={{ display:"flex", alignItems:"baseline", marginTop:2 }}>
          <span style={{
            fontSize: "clamp(26px,min(4.4vw,5.6vh),56px)", fontWeight: 800, lineHeight: 1.05,
            letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums",
            background: "linear-gradient(90deg,#c4b5fd,#7c5af5 60%,#60a5fa)",
            WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
            filter: "drop-shadow(0 0 12px rgba(124,90,245,0.55))",
            opacity: phase === "idle" ? 0.35 : 1,
          }}>{phase === "idle" ? "—" : fmtMbps(down)}</span>
          <span style={unitStyle}>Mbps</span>
        </div>
      </div>

      {/* Upload — small */}
      <div style={{ position:"relative", display:"flex", alignItems:"baseline", gap:10 }}>
        <span style={{ ...labelStyle, color: phase === "up" ? "#f472b6" : T.muted }}>
          {phase === "up" ? "Upload · testing" : "Upload"}
        </span>
        <span style={{ marginLeft:"auto", display:"flex", alignItems:"baseline" }}>
          <span style={{
            fontSize: "clamp(14px,min(2vw,2.6vh),26px)", fontWeight: 700, color: "#f472b6",
            textShadow: "0 0 10px rgba(244,114,182,0.5)", fontVariantNumeric: "tabular-nums",
            opacity: phase === "idle" ? 0.35 : 1,
          }}>{phase === "idle" || phase === "down" ? "—" : fmtMbps(up)}</span>
          <span style={unitStyle}>Mbps</span>
        </span>
      </div>

      {phase === "idle" && (
        <div style={{ position:"absolute", top:"clamp(8px,1.4vh,16px)", right:"clamp(12px,1.6vw,20px)", ...labelStyle, fontSize:"clamp(7px,min(0.8vw,0.95vh),10px)", opacity:0.6 }}>Tap to test</div>
      )}
      {phase === "error" && (
        <div style={{ position:"absolute", top:"clamp(8px,1.4vh,16px)", right:"clamp(12px,1.6vw,20px)", ...labelStyle, color:"#f87171" }}>Offline</div>
      )}
    </div>
  );
}

function openMain(url: string) {
  window.open(url, "_blank", "left=100,top=100,width=1366,height=900,noopener,noreferrer");
}

// ── Focus timer ─────────────────────────────────────────────────────────────
const FOCUS_PRESETS_MIN = [20, 30, 45, 60];

const FOCUS_QUOTES = [
  "Well done! Small sessions like this add up to big progress.",
  "Nice work — that's real, focused effort in the books.",
  "Session complete. Momentum beats motivation every time.",
  "You showed up and did the work. That's the whole game.",
  "Great focus! Rest for a bit, then go again.",
  "Done and dusted. Future you says thanks.",
  "That's a wrap — deep work like that compounds fast.",
  "Solid session. Progress over perfection, every time.",
];

function formatMMSS(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// Synthesizes a short, pleasant ascending chime with the Web Audio API —
// no audio file to ship, just a few sine-wave notes with a soft envelope.
function playChime() {
  try {
    const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioContextCtor();
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    notes.forEach((freq, i) => {
      const start = ctx.currentTime + i * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.22, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.9);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch {
    // Web Audio unavailable — silently skip the chime.
  }
}

// ── Types ──────────────────────────────────────────────────────────────────
type ZoneTime = { hhmm: string; ss: string; ampm: string; abbr: string };
type CalDay   = { num: number | null; isToday: boolean };
type EstDateParts = { year: number; month: number; day: number; weekday: string };
type HEntry   = { label: string; icon: string; tempC: number; precip: number };
type DEntry   = { day: string; icon: string; highC: number; lowC: number; precip: number };
type WData    = { icon: string; desc: string; tempC: number; feelsC: number; humidity: number; windMph: number; hourly: HEntry[]; daily: DEntry[] };

// ── Open-Meteo URL (Downingtown, PA) ──────────────────────────────────────
const WEATHER_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=40.0068&longitude=-75.7035" +
  "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m" +
  "&hourly=temperature_2m,precipitation_probability,weather_code" +
  "&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max" +
  "&temperature_unit=celsius&wind_speed_unit=mph&timezone=America%2FNew_York&forecast_days=7";

function parseWeather(raw: unknown): WData {
  const d    = raw as Record<string, unknown>;
  const cur  = d.current as Record<string, number>;
  const hrly = d.hourly  as Record<string, unknown[]>;
  const dly  = d.daily   as Record<string, unknown[]>;

  // The API request pins &timezone=America/New_York, so hourly.time is labeled
  // in Eastern wall-clock time regardless of where this page happens to run.
  // Matching it against the device's own local hour (as this used to) only
  // worked by coincidence when the device's system timezone was also Eastern -
  // anywhere else, the match always failed, idx fell back to 0, and the
  // hourly row got permanently stuck showing the forecast's first hours
  // instead of advancing with real time.
  const now = new Date();
  const curKey = getEstHourKey(now);
  const times  = hrly.time as string[];
  let idx = times.findIndex(t => t === curKey);
  if (idx < 0) idx = 0;

  const hourly: HEntry[] = [];
  for (let i = idx; i < idx + 5 && i < times.length; i++) {
    const h24  = parseInt(times[i].slice(11, 13));
    const ampm = h24 >= 12 ? "PM" : "AM";
    const h12  = h24 === 0 ? 12 : h24 > 12 ? h24 - 12 : h24;
    hourly.push({
      label:  `${h12}${ampm}`,
      icon:   wmoIcon((hrly.weather_code as number[])[i]),
      tempC:  Math.round((hrly.temperature_2m as number[])[i]),
      precip: (hrly.precipitation_probability as number[])[i] ?? 0,
    });
  }

  const daily: DEntry[] = (dly.time as string[]).map((t, i) => {
    const dt = new Date(t + "T12:00:00");
    return {
      day:    i === 0 ? "Today" : DAYS_SHORT[dt.getDay()],
      icon:   wmoIcon((dly.weather_code as number[])[i]),
      highC:  Math.round((dly.temperature_2m_max as number[])[i]),
      lowC:   Math.round((dly.temperature_2m_min as number[])[i]),
      precip: (dly.precipitation_probability_max as number[])[i] ?? 0,
    };
  });

  return {
    icon:     wmoIcon(cur.weather_code),
    desc:     wmoDesc(cur.weather_code),
    tempC:    Math.round(cur.temperature_2m),
    feelsC:   Math.round(cur.apparent_temperature),
    humidity: cur.relative_humidity_2m,
    windMph:  Math.round(cur.wind_speed_10m),
    hourly,
    daily,
  };
}


// ── CSS animations ─────────────────────────────────────────────────────────
const ANIM = `
  @keyframes twinkle { 0%,100%{opacity:0.2;transform:scale(1)} 50%{opacity:0.9;transform:scale(1.6)} }
  @keyframes scan-line {
    0%{transform:translateY(-100%);opacity:0} 5%{opacity:0.25} 95%{opacity:0.25} 100%{transform:translateY(200%);opacity:0}
  }
  @keyframes orb-pulse { 0%,100%{transform:scale(1);opacity:0.55} 50%{transform:scale(1.15);opacity:0.75} }
  @keyframes mute-ring { 0%,100%{box-shadow:0 0 0 0 rgba(248,113,113,0)} 50%{box-shadow:0 0 0 10px rgba(248,113,113,0.22)} }
  @keyframes toast-slide { 0%{opacity:0;transform:translateY(12px)} 15%{opacity:1;transform:translateY(0)} 80%{opacity:1} 100%{opacity:0} }
  @keyframes celebrate-pop { 0%{transform:scale(0.85);opacity:0} 60%{transform:scale(1.03);opacity:1} 100%{transform:scale(1);opacity:1} }
  @keyframes celebrate-glow { 0%,100%{box-shadow:0 0 40px rgba(124,90,245,0.35)} 50%{box-shadow:0 0 70px rgba(124,90,245,0.65)} }
`;

// ── Dark theme tokens (always dark) ───────────────────────────────────────
const T = {
  bg:          "linear-gradient(145deg, #04071a 0%, #0b0420 50%, #060e1c 100%)",
  card:        "rgba(10,6,28,0.92)",
  border:      "rgba(255,255,255,0.08)",
  text:        "#ffffff",
  muted:       "rgba(255,255,255,0.35)",
  sub:         "rgba(255,255,255,0.60)",
  inputBg:     "rgba(255,255,255,0.07)",
  divider:     "rgba(255,255,255,0.07)",
  iconBtn:     "rgba(255,255,255,0.06)",
  iconBtnBrd:  "rgba(255,255,255,0.10)",
  iconColor:   "rgba(255,255,255,0.5)",
  todoDoneTxt: "rgba(255,255,255,0.28)",
  popBg:       "rgba(14,8,36,0.97)",
};

const card: React.CSSProperties = {
  background: T.card, border: `1px solid ${T.border}`, borderRadius: 22,
};

const iconBtn = (extra?: React.CSSProperties): React.CSSProperties => ({
  display: "flex", alignItems: "center", justifyContent: "center",
  background: T.iconBtn, border: `1px solid ${T.iconBtnBrd}`,
  color: T.iconColor, borderRadius: 14, cursor: "pointer",
  touchAction: "manipulation",
  ...extra,
});

// ── EST-anchored date helpers ──────────────────────────────────────────────
// The dashboard's "today" is defined by US Eastern time (matching the big EST
// clock), not the device's local timezone — so the calendar rolls over exactly
// at midnight Eastern regardless of where this page happens to be running.
function getEstDateParts(now: Date): EstDateParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric", month: "numeric", day: "numeric", weekday: "long",
  }).formatToParts(now);
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? "0";
  return {
    year:    Number(get("year")),
    month:   Number(get("month")) - 1, // 0-indexed, to match MONTHS/Date conventions
    day:     Number(get("day")),
    weekday: get("weekday"),
  };
}

// Same EST-anchoring as getEstDateParts, but formatted to match Open-Meteo's
// hourly.time keys (YYYY-MM-DDTHH:00) so the current-hour lookup in
// parseWeather works regardless of the device's own timezone.
function getEstHourKey(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:00`;
}

function buildMonthDays(year: number, month: number, today: { year: number; month: number; day: number }): CalDay[] {
  const firstDow = new Date(year, month, 1).getDay();
  const total    = new Date(year, month + 1, 0).getDate();
  const days: CalDay[] = [];
  for (let i = 0; i < firstDow; i++) days.push({ num: null, isToday: false });
  for (let d = 1; d <= total; d++) {
    days.push({ num: d, isToday: year === today.year && month === today.month && d === today.day });
  }
  return days;
}

// Reused by both the dashboard's mini calendar and the 3-month popup — weekend
// columns (Su/Sa, index 0/6) render in red so they're distinguishable at a glance.
function MonthGrid({ days, cellFont, headerFont, gap }: { days: CalDay[]; cellFont: string; headerFont: string; gap: string }) {
  const weekRows = Math.max(1, Math.ceil(days.length / 7));
  return (
    <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gridTemplateRows: `auto repeat(${weekRows}, 1fr)`, gap, minHeight: 0 }}>
      {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((h, i) => (
        <div key={h} style={{ display: "flex", alignItems: "center", justifyContent: "center", fontSize: headerFont, fontWeight: 600, color: (i === 0 || i === 6) ? "#f87171" : T.muted }}>{h}</div>
      ))}
      {days.map((d, i) => {
        const weekend = i % 7 === 0 || i % 7 === 6;
        return (
          <div
            key={i}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: cellFont, borderRadius: "clamp(6px,0.8vw,12px)",
              color: d.num ? (d.isToday ? "#fff" : weekend ? "#f87171" : T.sub) : "transparent",
              background: d.isToday ? "rgba(124,90,245,0.85)" : "transparent",
              fontWeight: d.isToday ? 700 : 400,
              boxShadow: d.isToday ? "0 0 18px rgba(124,90,245,0.6)" : "none",
            }}
          >
            {d.num}
          </div>
        );
      })}
    </div>
  );
}

// ── Dock section IDs resolved at runtime ──────────────────────────────────
// We look up TruStage/UCLA sections from Supabase by title.
// Items in the dock are ALL checklist_items from all notes in that section.

// ══════════════════════════════════════════════════════════════════════════════
export default function IpadDockPage() {
  const router = useRouter();
  const [authed,     setAuthed]     = useState(false);
  const [muted,       setMuted]       = useState(false);
  const [muteOffline, setMuteOffline] = useState(false);
  const [showToast,   setShowToast]   = useState(false);
  const [showWeekly, setShowWeekly] = useState(false);
  const [showCalPopup, setShowCalPopup] = useState(false);
  const [calPopupOffset, setCalPopupOffset] = useState(0); // months from today, shifts by 3 per arrow tap
  const [showAppDrawer, setShowAppDrawer] = useState(false);
  const [launcherToast, setLauncherToast] = useState<string | null>(null);
  const [showFocusPopup, setShowFocusPopup] = useState(false);
  const [focusRemaining, setFocusRemaining] = useState<number | null>(null);
  const [focusCustomMin, setFocusCustomMin] = useState("");
  const [focusCompleteQuote, setFocusCompleteQuote] = useState<string | null>(null);
  const [todoPopup,  setTodoPopup]  = useState<string | null>(null);

  const [zoneTimes, setZoneTimes] = useState<ZoneTime[]>(ZONES.map(() => ({ hhmm: "0:00", ss: "00", ampm: "AM", abbr: "" })));
  const [worldClocks, setWorldClocks] = useState<[WorldClockCity, WorldClockCity]>([WORLD_CLOCK_CATALOG[0], WORLD_CLOCK_CATALOG[2]]);
  const worldClocksRef = useRef(worldClocks);
  const [clockPickerSlot, setClockPickerSlot] = useState<number | null>(null);
  const [clockPickerSearch, setClockPickerSearch] = useState("");
  const [dateInfo,  setDateInfo]  = useState({ day: "", date: "" });
  const [cal,       setCal]       = useState<{ month: string; year: string; days: CalDay[] }>({ month: "", year: "", days: [] });
  const [estToday,  setEstToday]  = useState<{ year: number; month: number; day: number }>({ year: 0, month: 0, day: 0 });
  const [weather,   setWeather]   = useState<WData | null>(null);
  const [inputMap,  setInputMap]  = useState<Record<string, string>>({});
  const estDateKeyRef = useRef<string>("");

  const { sections, notes, addItem, updateItem, deleteItem, getOrCreateDefaultNote } = useNotes();

  // Dock sections: show pinned sections first, then by position. Default to TruStage+UCLA.
  const dockSections = sections
    .filter((s) => !s.archived)
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || a.position - b.position)
    .slice(0, 4); // Show up to 4 sections in dock sidebar

  const getSectionItems = useCallback(
    (sectionId: string) =>
      notes
        .filter((n) => n.section_id === sectionId && !n.archived)
        .flatMap((n) => (n.checklist_items ?? []))
        .sort((a, b) => a.position - b.position),
    [notes]
  );

  const addTodo = useCallback(
    async (sectionId: string, text: string) => {
      if (!text.trim()) return;
      const note = await getOrCreateDefaultNote(sectionId);
      await addItem(note.id, text.trim());
      setInputMap((p) => ({ ...p, [sectionId]: "" }));
    },
    [getOrCreateDefaultNote, addItem]
  );

  const toggleTodo = useCallback(
    async (itemId: string, noteId: string, done: boolean) => {
      await updateItem(itemId, noteId, { completed: done });
    },
    [updateItem]
  );

  const deleteTodo = useCallback(
    async (itemId: string, noteId: string) => {
      await deleteItem(itemId, noteId);
    },
    [deleteItem]
  );

  // Auth
  useEffect(() => {
    if (localStorage.getItem(AUTH_KEY) !== "true") router.replace("/personal");
    else setAuthed(true);
  }, [router]);

  // Font
  useEffect(() => {
    const link = document.createElement("link");
    link.rel  = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Orbitron:wght@700;900&family=Inter:wght@300;400;600&display=swap";
    document.head.appendChild(link);
    return () => { if (document.head.contains(link)) document.head.removeChild(link); };
  }, []);

  // Mute server — sync initial state on load (one-shot, no retry)
  useEffect(() => {
    muteApiFetch("/status/mute").then(state => {
      if (state === null) setMuteOffline(true);
      else { setMuted(state); setMuteOffline(false); }
    });
  }, []);

  // Keep a ref in sync with the world-clock selection so the tick effect below
  // (mount-only deps) always reads the latest picked cities without needing
  // to restart its interval every time the user changes a slot.
  useEffect(() => { worldClocksRef.current = worldClocks; }, [worldClocks]);

  // Load saved world-clock picks once on mount; persist on every change.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(WORLD_CLOCK_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as WorldClockCity[];
        if (Array.isArray(saved) && saved.length === 2 && saved[0]?.tz && saved[1]?.tz) {
          setWorldClocks([saved[0], saved[1]]);
        }
      }
    } catch {}
  }, []);

  const selectWorldClock = (slot: number, entry: WorldClockCity) => {
    setWorldClocks(prev => {
      const next: [WorldClockCity, WorldClockCity] = [...prev];
      next[slot] = entry;
      try { localStorage.setItem(WORLD_CLOCK_STORAGE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    setClockPickerSlot(null);
    setClockPickerSearch("");
  };

  // Clock — also drives dateInfo and the calendar, both anchored to EST so the
  // date and month grid roll over exactly at midnight Eastern, not local midnight.
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const tzList = [worldClocksRef.current[0].tz, worldClocksRef.current[1].tz, ZONES[2].tz];
      setZoneTimes(tzList.map((tz, i) => {
        const abbr = getTzAbbr(tz, now);
        if (i === 2) {
          const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true }).format(now);
          const [tp, period = ""] = f.split(" ");
          const s = tp.split(":");
          return { hhmm: `${s[0]}:${s[1]}`, ss: s[2] || "00", ampm: period, abbr };
        }
        const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true }).format(now);
        const [tp, period = ""] = f.split(" ");
        return { hhmm: tp, ss: "", ampm: period, abbr };
      }));

      const est = getEstDateParts(now);
      setDateInfo({ day: est.weekday, date: `${MONTHS[est.month]} ${est.day}, ${est.year}` });

      const key = `${est.year}-${est.month}-${est.day}`;
      if (key !== estDateKeyRef.current) {
        estDateKeyRef.current = key;
        const today = { year: est.year, month: est.month, day: est.day };
        setEstToday(today);
        setCal({ month: MONTHS[est.month], year: String(est.year), days: buildMonthDays(est.year, est.month, today) });
      }

      setFocusRemaining(prev => (prev === null ? null : Math.max(0, prev - 1)));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // Fires exactly once when the focus countdown hits zero.
  useEffect(() => {
    if (focusRemaining !== 0) return;
    setFocusRemaining(null);
    setFocusCompleteQuote(FOCUS_QUOTES[Math.floor(Math.random() * FOCUS_QUOTES.length)]);
    playChime();
    setTimeout(() => setFocusCompleteQuote(null), 8000);
  }, [focusRemaining]);

  // Weather (Open-Meteo, XHR for old iOS compat) — refetched every 10 min so the
  // 5-hour window advances forward as real hours pass, no manual scrolling needed.
  useEffect(() => {
    const go = () => xhrGet(WEATHER_URL, (d) => { try { setWeather(parseWeather(d)); } catch {} }, () => {});
    go();
    const id = setInterval(go, 10 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  // Handlers
  const handleMute = async () => {
    const newState = await muteApiFetch("/run/mute", "POST");
    if (newState === null) {
      setMuteOffline(true);
    } else {
      setMuteOffline(false);
      setMuted(newState);
    }
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2500);
  };

  const flashLauncherToast = (msg: string) => {
    setLauncherToast(msg);
    setTimeout(() => setLauncherToast(null), 2500);
  };

  // Dock shortcuts: ask the local automation server to open the site fullscreen
  // in its own Chrome window; if that server's offline, fall back to a normal
  // maximized browser tab so the icon still works with zero extra setup.
  const openShortcut = async (action: string, fallbackUrl: string) => {
    const ok = await runAction(action);
    if (!ok) {
      openMain(fallbackUrl);
      flashLauncherToast("Automation server offline — opened in a browser tab instead");
    }
  };

  // App drawer tiles: no browser fallback is possible here — launching a
  // native .exe can only happen through the local automation server.
  const launchApp = async (action: string) => {
    const ok = await runAction(action);
    if (!ok) flashLauncherToast("Automation server offline — start local-automation-server/app.py");
  };

  const startFocusTimer = (minutes: number) => {
    if (!minutes || minutes <= 0) return;
    setFocusRemaining(Math.round(minutes * 60));
    setFocusCustomMin("");
    setShowFocusPopup(false);
  };

  const cancelFocusTimer = () => {
    setFocusRemaining(null);
    setShowFocusPopup(false);
  };

  if (!authed) return null;

  // ══════════════════════════════════════════════════════════════════════════
  return (
    <>
      <style>{ANIM}</style>

      {/* ── Weekly forecast popup ─────────────────────────────────────────── */}
      {showWeekly && (
        <div
          style={{ position:"fixed", inset:0, zIndex:500, background:"rgba(0,0,0,0.72)", display:"flex", alignItems:"center", justifyContent:"center" }}
          onClick={() => setShowWeekly(false)}
        >
          <div
            style={{ ...card, background:T.popBg, width:"min(80vw,760px)", padding:"30px 34px", boxShadow:"0 40px 100px rgba(0,0,0,0.5)", maxHeight:"80vh", overflowY:"auto" }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:26 }}>
              <div>
                <div style={{ fontSize:23, fontWeight:800, color:T.text }}>7-Day Forecast</div>
                <div style={{ fontSize:15, color:T.sub, marginTop:3 }}>Downingtown, PA</div>
              </div>
              <button onClick={() => setShowWeekly(false)} style={{ ...iconBtn({ width:38, height:38, borderRadius:11 }) }}>
                <X size={17} color={T.iconColor} />
              </button>
            </div>
            {weather?.daily.map((day, i) => (
              <div key={i} style={{ display:"flex", alignItems:"center", gap:20, padding:"18px 0", borderBottom: i < 6 ? `1px solid ${T.divider}` : "none" }}>
                <div style={{ width:64, fontSize:18, fontWeight:700, color:T.text }}>{day.day}</div>
                <div style={{ fontSize:36, width:48, textAlign:"center", flexShrink:0 }}>{day.icon}</div>
                <div style={{ flex:1, minWidth:0 }}>
                  <span style={{ fontSize:24, fontWeight:800, color:T.text }}>{day.highC}°C</span>
                  <span style={{ fontSize:15, color:T.sub, fontWeight:500 }}> / {cToF(day.highC)}°F</span>
                </div>
                <div style={{ width:110, flexShrink:0 }}>
                  <div style={{ fontSize:11, color:T.muted, textTransform:"uppercase", letterSpacing:"0.5px", marginBottom:2 }}>Low</div>
                  <span style={{ fontSize:18, fontWeight:700, color:T.sub }}>{day.lowC}°C</span>
                  <span style={{ fontSize:13, color:T.muted }}> / {cToF(day.lowC)}°F</span>
                </div>
                <div style={{ display:"flex", alignItems:"center", gap:8, width:100, flexShrink:0 }}>
                  <span style={{ fontSize:18 }}>💧</span>
                  <div style={{ flex:1, height:7, borderRadius:4, background:"rgba(96,165,250,0.18)", overflow:"hidden" }}>
                    <div style={{ width:`${day.precip}%`, height:"100%", background:"#60a5fa", borderRadius:4 }} />
                  </div>
                  <span style={{ fontSize:15, fontWeight:700, color:"#60a5fa", minWidth:36 }}>{day.precip}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Calendar popup: 3 months at a time, <> to shift by 3 months ────── */}
      {showCalPopup && (() => {
        const months = [-1, 0, 1].map((offset) => {
          let m = estToday.month + calPopupOffset + offset;
          let y = estToday.year;
          while (m < 0)  { m += 12; y -= 1; }
          while (m > 11) { m -= 12; y += 1; }
          const isCurrent = y === estToday.year && m === estToday.month;
          return { y, m, days: buildMonthDays(y, m, estToday), isCurrent };
        });
        return (
          <div
            style={{ position:"fixed", inset:0, zIndex:500, background:"rgba(0,0,0,0.72)", display:"flex", alignItems:"center", justifyContent:"center" }}
            onClick={() => setShowCalPopup(false)}
          >
            <div
              style={{ ...card, background:T.popBg, width:"min(86vw,1000px)", padding:"28px 32px", boxShadow:"0 40px 100px rgba(0,0,0,0.5)", maxHeight:"80vh", overflowY:"auto" }}
              onClick={e => e.stopPropagation()}
            >
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:22 }}>
                <div style={{ fontSize:20, fontWeight:700, color:T.text }}>Calendar</div>
                <div style={{ display:"flex", gap:10 }}>
                  {calPopupOffset !== 0 && (
                    <button onClick={() => setCalPopupOffset(0)} style={{ ...iconBtn({ padding:"0 14px", height:36, borderRadius:10, fontSize:12 }), color:T.iconColor }}>
                      Today
                    </button>
                  )}
                  <button onClick={() => setShowCalPopup(false)} style={{ ...iconBtn({ width:36, height:36, borderRadius:10 }) }}>
                    <X size={16} color={T.iconColor} />
                  </button>
                </div>
              </div>
              <div style={{ display:"flex", alignItems:"center", gap:14 }}>
                <button
                  onClick={() => setCalPopupOffset(o => o - 3)}
                  title="Previous 3 months"
                  style={{ ...iconBtn({ width:40, height:40, borderRadius:12, flexShrink:0 }) }}
                >
                  <ChevronLeft size={20} color={T.iconColor} />
                </button>
                <div style={{ display:"flex", gap:24, flex:1, minWidth:0 }}>
                  {months.map(({ y, m, days, isCurrent }) => (
                    <div
                      key={`${y}-${m}`}
                      style={{
                        flex:1, minWidth:0, display:"flex", flexDirection:"column", padding:"14px 16px", borderRadius:16,
                        background: isCurrent ? "rgba(124,90,245,0.10)" : "transparent",
                        border: isCurrent ? "1px solid rgba(124,90,245,0.35)" : `1px solid ${T.divider}`,
                      }}
                    >
                      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", marginBottom:12 }}>
                        <div style={{ fontSize:16, fontWeight:700, letterSpacing:"2px", textTransform:"uppercase", color: isCurrent ? "#a78bfa" : T.text }}>{MONTHS[m]}</div>
                        <div style={{ fontSize:13, color:T.muted }}>{y}</div>
                      </div>
                      <MonthGrid days={days} cellFont="15px" headerFont="11px" gap="4px" />
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => setCalPopupOffset(o => o + 3)}
                  title="Next 3 months"
                  style={{ ...iconBtn({ width:40, height:40, borderRadius:12, flexShrink:0 }) }}
                >
                  <ChevronRight size={20} color={T.iconColor} />
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── World clock picker — pick a city for the PST/CST slot ───────────── */}
      {clockPickerSlot !== null && (() => {
        const filtered = WORLD_CLOCK_CATALOG.filter(c => {
          const q = clockPickerSearch.trim().toLowerCase();
          if (!q) return true;
          return c.city.toLowerCase().includes(q) || c.country.toLowerCase().includes(q);
        });
        return (
          <div
            style={{ position:"fixed", inset:0, zIndex:500, background:"rgba(0,0,0,0.72)", display:"flex", alignItems:"center", justifyContent:"center" }}
            onClick={() => { setClockPickerSlot(null); setClockPickerSearch(""); }}
          >
            <div
              style={{ ...card, background:T.popBg, width:"min(60vw,440px)", maxHeight:"78vh", display:"flex", flexDirection:"column", padding:"26px 28px", boxShadow:"0 40px 100px rgba(0,0,0,0.5)" }}
              onClick={e => e.stopPropagation()}
            >
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
                <span style={{ fontSize:20, fontWeight:700, color:T.text }}>Choose a city</span>
                <button onClick={() => { setClockPickerSlot(null); setClockPickerSearch(""); }} style={{ ...iconBtn({ width:36, height:36, borderRadius:10 }) }}>
                  <X size={16} color={T.iconColor} />
                </button>
              </div>
              <input
                autoFocus
                value={clockPickerSearch}
                onChange={e => setClockPickerSearch(e.target.value)}
                placeholder="Search city or country…"
                style={{ background:T.inputBg, border:`1px solid ${T.border}`, borderRadius:12, padding:"12px 16px", color:T.text, fontSize:15, outline:"none", marginBottom:14, flexShrink:0 }}
              />
              <div style={{ flex:1, overflowY:"auto", display:"flex", flexDirection:"column", gap:2 }}>
                {filtered.length === 0 && (
                  <div style={{ fontSize:14, color:T.muted, textAlign:"center", marginTop:20 }}>No matches</div>
                )}
                {filtered.map(entry => {
                  const isSelected = worldClocks[clockPickerSlot].tz === entry.tz && worldClocks[clockPickerSlot].city === entry.city;
                  return (
                    <button
                      key={`${entry.city}-${entry.tz}`}
                      onClick={() => selectWorldClock(clockPickerSlot, entry)}
                      style={{
                        display:"flex", justifyContent:"space-between", alignItems:"center", width:"100%", textAlign:"left",
                        padding:"12px 14px", borderRadius:10, background: isSelected ? "rgba(124,90,245,0.15)" : "transparent",
                        border: isSelected ? "1px solid rgba(124,90,245,0.4)" : "1px solid transparent",
                        cursor:"pointer", touchAction:"manipulation",
                      }}
                    >
                      <span style={{ fontSize:15, fontWeight:600, color: isSelected ? "#a78bfa" : T.text }}>{entry.city}</span>
                      <span style={{ fontSize:12, color:T.muted }}>{entry.country}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── Focus timer popup ────────────────────────────────────────────────── */}
      {showFocusPopup && (
        <div
          style={{ position:"fixed", inset:0, zIndex:500, background:"rgba(0,0,0,0.72)", display:"flex", alignItems:"center", justifyContent:"center" }}
          onClick={() => setShowFocusPopup(false)}
        >
          <div
            style={{ ...card, background:T.popBg, width:"min(60vw,420px)", padding:"28px 32px", boxShadow:"0 40px 100px rgba(0,0,0,0.5)" }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:22 }}>
              <span style={{ fontSize:20, fontWeight:700, color:T.text }}>Focus Timer</span>
              <button onClick={() => setShowFocusPopup(false)} style={{ ...iconBtn({ width:36, height:36, borderRadius:10 }) }}>
                <X size={16} color={T.iconColor} />
              </button>
            </div>

            {focusRemaining !== null ? (
              <>
                <div style={{ textAlign:"center", fontFamily:"'Orbitron','Courier New',monospace", fontVariantNumeric:"tabular-nums", fontSize:52, fontWeight:900, color:T.text, margin:"12px 0 26px" }}>
                  {formatMMSS(focusRemaining)}
                </div>
                <button
                  onClick={cancelFocusTimer}
                  style={{ width:"100%", padding:"13px 16px", borderRadius:12, background:"rgba(248,113,113,0.15)", border:"1px solid rgba(248,113,113,0.45)", color:"#f87171", fontSize:15, fontWeight:600, cursor:"pointer", touchAction:"manipulation" }}
                >
                  Cancel Timer
                </button>
              </>
            ) : (
              <>
                <div style={{ display:"flex", gap:10, flexWrap:"wrap", marginBottom:18 }}>
                  {FOCUS_PRESETS_MIN.map(m => (
                    <button
                      key={m}
                      onClick={() => startFocusTimer(m)}
                      style={{ flex:"1 1 calc(50% - 5px)", padding:"14px 10px", borderRadius:12, background:"rgba(124,90,245,0.15)", border:"1px solid rgba(124,90,245,0.4)", color:"#a78bfa", fontSize:16, fontWeight:700, cursor:"pointer", touchAction:"manipulation" }}
                    >
                      {m} min
                    </button>
                  ))}
                </div>
                <div style={{ display:"flex", gap:10 }}>
                  <input
                    type="number"
                    min={1}
                    placeholder="Custom minutes"
                    value={focusCustomMin}
                    onChange={e => setFocusCustomMin(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") startFocusTimer(Number(focusCustomMin)); }}
                    style={{ flex:1, background:T.inputBg, border:`1px solid ${T.border}`, borderRadius:12, padding:"13px 16px", color:T.text, fontSize:16, outline:"none" }}
                  />
                  <button
                    onClick={() => startFocusTimer(Number(focusCustomMin))}
                    style={{ flexShrink:0, padding:"0 22px", borderRadius:12, background:"#7c5af5", border:"none", color:"#fff", fontSize:15, fontWeight:700, cursor:"pointer", touchAction:"manipulation" }}
                  >
                    Start
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Focus timer complete — celebratory popup with quote + chime ─────── */}
      {focusCompleteQuote && (
        <div
          style={{ position:"fixed", inset:0, zIndex:700, background:"rgba(0,0,0,0.78)", display:"flex", alignItems:"center", justifyContent:"center" }}
          onClick={() => setFocusCompleteQuote(null)}
        >
          <div
            style={{
              ...card, background:T.popBg, width:"min(64vw,460px)", padding:"40px 36px", textAlign:"center", position:"relative", overflow:"hidden",
              animation:"celebrate-pop 0.5s cubic-bezier(0.34,1.56,0.64,1), celebrate-glow 2.4s ease-in-out infinite 0.5s",
            }}
            onClick={e => e.stopPropagation()}
          >
            {[[10,15],[85,10],[20,85],[90,80],[50,8],[70,50],[8,50]].map(([l,t],i) => (
              <div key={i} style={{ position:"absolute", left:`${l}%`, top:`${t}%`, width:i%2===0?6:4, height:i%2===0?6:4, borderRadius:"50%", background:["#a78bfa","#34d399","#f472b6","#60a5fa"][i%4], animation:`twinkle ${1.6+i*0.3}s ease-in-out infinite ${i*0.2}s`, pointerEvents:"none" }} />
            ))}
            <div style={{ fontSize:44, marginBottom:8 }}>🎉</div>
            <div style={{ fontSize:24, fontWeight:800, color:T.text, marginBottom:14 }}>Well done!</div>
            <div style={{ fontSize:16, color:T.sub, lineHeight:1.5 }}>{focusCompleteQuote}</div>
          </div>
        </div>
      )}

      {/* ── App drawer popup — native apps, categorized ─────────────────────── */}
      {showAppDrawer && (
        <div
          style={{ position:"fixed", inset:0, zIndex:500, background:"rgba(0,0,0,0.72)", display:"flex", alignItems:"center", justifyContent:"center" }}
          onClick={() => setShowAppDrawer(false)}
        >
          <div
            style={{ ...card, background:T.popBg, width:"min(80vw,760px)", padding:"28px 32px", boxShadow:"0 40px 100px rgba(0,0,0,0.5)", maxHeight:"80vh", overflowY:"auto" }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:22 }}>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <LayoutGrid size={22} color="#a78bfa" />
                <span style={{ fontSize:20, fontWeight:700, color:T.text }}>Apps</span>
              </div>
              <button onClick={() => setShowAppDrawer(false)} style={{ ...iconBtn({ width:36, height:36, borderRadius:10 }) }}>
                <X size={16} color={T.iconColor} />
              </button>
            </div>

            {APP_CATEGORIES.map(cat => (
              <div key={cat.title} style={{ marginBottom:22 }}>
                <div style={{ fontSize:12, fontWeight:700, letterSpacing:"1.5px", textTransform:"uppercase", color:T.muted, marginBottom:12 }}>{cat.title}</div>
                <div style={{ display:"flex", flexWrap:"wrap", gap:14 }}>
                  {cat.apps.map(a => (
                    <button
                      key={a.action}
                      onClick={() => launchApp(a.action)}
                      style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:8, width:96, background:"none", border:"none", cursor:"pointer", padding:"10px 6px", borderRadius:14, WebkitTapHighlightColor:"transparent", touchAction:"manipulation" }}
                    >
                      <div style={{ width:56, height:56, borderRadius:16, background:T.inputBg, border:`1px solid ${T.border}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:28 }}>
                        {a.emoji}
                      </div>
                      <div style={{ fontSize:12, color:T.sub, textAlign:"center", lineHeight:1.3 }}>{a.label}</div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Todo popup (Supabase-backed) ────────────────────────────────── */}
      {todoPopup && (() => {
        const section = dockSections.find(s => s.id === todoPopup);
        if (!section) return null;
        const items = getSectionItems(section.id);
        const inputVal = inputMap[section.id] ?? "";
        const setInput = (v: string) => setInputMap(p => ({ ...p, [section.id]: v }));
        const color = section.color;
        const emoji = section.icon === "GraduationCap" ? "🎓" : section.icon === "Building" ? "🏢" : "📋";
        return (
          <div
            style={{ position:"fixed", inset:0, zIndex:500, background:"rgba(0,0,0,0.78)", display:"flex", alignItems:"center", justifyContent:"center" }}
            onClick={() => setTodoPopup(null)}
          >
            <div
              style={{ ...card, background:T.popBg, width:"min(70vw,660px)", maxHeight:"82vh", display:"flex", flexDirection:"column", padding:"26px 30px", boxShadow:"0 40px 100px rgba(0,0,0,0.6)" }}
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
                <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                  <span style={{ fontSize:26 }}>{emoji}</span>
                  <span style={{ fontSize:22, fontWeight:700, color }}>{section.title}</span>
                </div>
                <div style={{ display:"flex", gap:10, alignItems:"center" }}>
                  <span style={{ fontSize:14, color:T.muted }}>{items.filter(t=>!t.completed).length} remaining</span>
                  <button onClick={() => setTodoPopup(null)} style={{ ...iconBtn({ width:38, height:38, borderRadius:11 }) }}>
                    <X size={17} color={T.iconColor} />
                  </button>
                </div>
              </div>

              {/* List */}
              <div style={{ flex:1, overflowY:"auto", display:"flex", flexDirection:"column", gap:2 }}>
                {items.length === 0 && (
                  <div style={{ fontSize:16, color:T.muted, textAlign:"center", marginTop:36, opacity:0.6 }}>
                    No tasks yet — add one below
                  </div>
                )}
                {items.map(item => {
                  const noteId = item.note_id;
                  return (
                    <div key={item.id} style={{ display:"flex", alignItems:"center", gap:14, padding:"13px 6px", borderBottom:`1px solid ${T.divider}` }}>
                      <button
                        onClick={() => toggleTodo(item.id, noteId, !item.completed)}
                        style={{ flexShrink:0, width:30, height:30, borderRadius:9, border:`2px solid ${item.completed ? color : T.border}`, background: item.completed ? color : "transparent", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", touchAction:"manipulation" }}
                      >
                        {item.completed && <span style={{ color:"#fff", fontSize:16, fontWeight:800, lineHeight:1 }}>✓</span>}
                      </button>
                      <span style={{ flex:1, fontSize:20, fontWeight:500, color: item.completed ? T.todoDoneTxt : T.text, textDecoration: item.completed ? "line-through" : "none", lineHeight:1.4 }}>
                        {item.text}
                      </span>
                      <button onClick={() => deleteTodo(item.id, noteId)} style={{ flexShrink:0, background:"none", border:"none", cursor:"pointer", color:T.muted, opacity:0.5, padding:"0 4px", touchAction:"manipulation" }}>
                        <Trash2 size={17} />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Add input */}
              <div style={{ display:"flex", gap:10, marginTop:18, paddingTop:16, borderTop:`1px solid ${T.divider}` }}>
                <input
                  value={inputVal}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") addTodo(section.id, inputVal); }}
                  placeholder="Add new task…"
                  style={{ flex:1, background:T.inputBg, border:`1px solid ${T.border}`, borderRadius:12, padding:"13px 16px", color:T.text, fontSize:17, outline:"none", caretColor:color }}
                />
                <button
                  onClick={() => addTodo(section.id, inputVal)}
                  style={{ flexShrink:0, width:48, height:48, borderRadius:13, background:color, border:"none", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", touchAction:"manipulation" }}
                >
                  <Plus size={22} color="#fff" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── Mute toast ────────────────────────────────────────────────────── */}
      {showToast && (
        <div style={{ position:"fixed", bottom:30, left:"50%", transform:"translateX(-50%)", zIndex:600, background:"rgba(30,20,60,0.92)", color:"#fff", padding:"10px 20px", borderRadius:12, fontSize:13, border:"1px solid rgba(255,255,255,0.12)", animation:"toast-slide 2.5s ease forwards", whiteSpace:"nowrap" }}>
          {muteOffline ? "🔌 Mute server offline — is Flask running on :5051?" : muted ? "🔇 Muted" : "🔊 Unmuted"}
        </div>
      )}

      {/* ── Automation-server toast (shortcuts / app drawer) ────────────────── */}
      {launcherToast && (
        <div style={{ position:"fixed", bottom:30, left:"50%", transform:"translateX(-50%)", zIndex:600, background:"rgba(30,20,60,0.92)", color:"#fff", padding:"10px 20px", borderRadius:12, fontSize:13, border:"1px solid rgba(255,255,255,0.12)", animation:"toast-slide 2.5s ease forwards", whiteSpace:"nowrap" }}>
          🔌 {launcherToast}
        </div>
      )}

      {/* ── Ambient orbs ──────────────────────────────────────────────────── */}
      <div style={{ position:"fixed", inset:0, pointerEvents:"none", zIndex:0 }}>
        <div style={{ position:"absolute", width:700, height:700, borderRadius:"50%", background:"radial-gradient(circle, rgba(124,90,245,0.35), transparent 70%)", top:-250, left:-200, animation:"orb-pulse 8s ease-in-out infinite" }} />
        <div style={{ position:"absolute", width:500, height:500, borderRadius:"50%", background:"radial-gradient(circle, rgba(244,114,182,0.28), transparent 70%)", bottom:-150, right:100, animation:"orb-pulse 11s ease-in-out infinite 3s" }} />
        <div style={{ position:"absolute", width:380, height:380, borderRadius:"50%", background:"radial-gradient(circle, rgba(52,211,153,0.20), transparent 70%)", top:"40%", right:-100, animation:"orb-pulse 9s ease-in-out infinite 5s" }} />
      </div>

      {/* ── Star dots ─────────────────────────────────────────────────────── */}
      {[[8,12],[15,88],[22,35],[35,7],[42,65],[55,22],[62,80],[70,45],[78,15],[85,72],[92,38],[5,55],[48,92],[88,5]].map(([l,t],i) => (
        <div key={i} style={{ position:"fixed", left:`${l}%`, top:`${t}%`, width:i%3===0?3:2, height:i%3===0?3:2, borderRadius:"50%", background:"#fff", opacity:0.3, pointerEvents:"none", zIndex:0, animation:`twinkle ${2.5+i*0.4}s ease-in-out infinite ${i*0.3}s` }} />
      ))}

      {/* ══ PAGE SHELL — column: [content row] + [dock banner] ═══════════════ */}
      <div style={{ display:"flex", flexDirection:"column", width:"100vw", height:"100vh", overflow:"hidden", background:T.bg, color:T.text, fontFamily:"'Inter',-apple-system,sans-serif", userSelect:"none", WebkitUserSelect:"none", position:"relative", zIndex:1 }}>

        {/* ── TOP CONTENT (flex:1) ─────────────────────────────────────────── */}
        <div style={{ flex:1, display:"flex", gap:10, padding:"14px 14px 0 14px", minHeight:0, overflow:"hidden" }}>

          {/* LEFT MAIN ~68% */}
          <div style={{ flex:"0 0 68%", display:"flex", flexDirection:"column", gap:10, minWidth:0, minHeight:0, overflow:"hidden" }}>

            {/* Top bar: Hub | Date (centered) */}
            <div style={{ display:"flex", alignItems:"center", flexShrink:0, position:"relative" }}>
              <button onClick={() => router.push("/personal")} style={{ ...iconBtn({ padding:"7px 14px", borderRadius:11, fontSize:12 }), display:"flex", alignItems:"center", gap:6 }}>
                <ArrowLeft size={12} color={T.iconColor} />
                <span style={{ color:T.iconColor }}>Hub</span>
              </button>

              <div style={{ position:"absolute", left:"50%", top:"50%", transform:"translate(-50%,-50%)", fontSize:"clamp(11px,1.1vw,15px)", color:T.muted, letterSpacing:"1.5px", textTransform:"uppercase", whiteSpace:"nowrap" }}>
                {dateInfo.day} · {dateInfo.date}
              </div>
            </div>

            {/* CLOCKS: PST+CST stacked | EST big */}
            <div style={{ flex:"1.3", display:"grid", gridTemplateColumns:"0.6fr 1fr", gap:10, minHeight:0 }}>

              {/* PST + CST — tap either to pick a different city's clock */}
              <div style={{ ...card, display:"flex", flexDirection:"column", overflow:"hidden", position:"relative" }}>
                {[0,1].map((i) => (
                  <div
                    key={i}
                    onClick={() => setClockPickerSlot(i)}
                    style={{ flex:1, display:"flex", flexDirection:"column", justifyContent:"center", alignItems:"center", textAlign:"center", padding:"14px 16px", borderBottom: i === 0 ? `1px solid ${T.border}` : "none", position:"relative", overflow:"hidden", cursor:"pointer" }}
                  >
                    <div style={{ position:"absolute", left:0, right:0, height:1, background:`linear-gradient(90deg,transparent,${WORLD_CLOCK_SLOT_STYLE[i].color}55,transparent)`, animation:`scan-line ${6+i}s linear infinite ${i*2}s`, pointerEvents:"none" }} />
                    <div style={{ position:"absolute", top:10, right:12, width:6, height:6, borderRadius:"50%", background:WORLD_CLOCK_SLOT_STYLE[i].color, boxShadow:`0 0 10px ${WORLD_CLOCK_SLOT_STYLE[i].color}`, animation:`twinkle 2s ease-in-out infinite ${i*0.7}s` }} />
                    <div style={{ fontSize:"clamp(10px,1.3vw,17px)", fontWeight:800, color:WORLD_CLOCK_SLOT_STYLE[i].color, letterSpacing:"0.32em", textTransform:"uppercase", marginBottom:6, textShadow:`0 0 18px ${WORLD_CLOCK_SLOT_STYLE[i].color}` }}>{zoneTimes[i].abbr}</div>
                    <div style={{ fontFamily:"'Orbitron','Courier New',monospace", fontSize:"clamp(30px,3.8vw,58px)", fontWeight:900, letterSpacing:2, lineHeight:1, color:T.text, filter:`drop-shadow(0 0 20px ${WORLD_CLOCK_SLOT_STYLE[i].glow})`, whiteSpace:"nowrap" }}>{zoneTimes[i].hhmm}</div>
                    <div style={{ fontSize:"clamp(10px,1.2vw,16px)", fontWeight:700, color:WORLD_CLOCK_SLOT_STYLE[i].color, letterSpacing:"0.2em", marginTop:5, opacity:0.85 }}>{zoneTimes[i].ampm}</div>
                    <div style={{ fontSize:"clamp(9px,0.9vw,13px)", color:T.muted, letterSpacing:"2px", textTransform:"uppercase", marginTop:6 }}>{worldClocks[i].city}</div>
                  </div>
                ))}
              </div>

              {/* EST — tap to open the focus timer */}
              <div onClick={() => setShowFocusPopup(true)} style={{ ...card, display:"flex", flexDirection:"column", justifyContent:"center", alignItems:"center", textAlign:"center", position:"relative", overflow:"hidden", cursor:"pointer", boxShadow:`0 0 80px ${ZONES[2].glow}22, inset 0 1px 0 ${ZONES[2].color}15` }}>
                <div style={{ position:"absolute", left:0, right:0, height:1, background:`linear-gradient(90deg,transparent,${ZONES[2].color}55,transparent)`, animation:"scan-line 8s linear infinite 4s", pointerEvents:"none" }} />
                <div style={{ position:"absolute", top:14, right:18, width:9, height:9, borderRadius:"50%", background:ZONES[2].color, boxShadow:`0 0 16px ${ZONES[2].color}`, animation:"twinkle 2s ease-in-out infinite 1.4s" }} />
                <div style={{ fontSize:"clamp(15px,2vw,28px)", fontWeight:800, color:ZONES[2].color, letterSpacing:"0.35em", textTransform:"uppercase", marginBottom:"clamp(10px,2vh,22px)", textShadow:`0 0 28px ${ZONES[2].color}` }}>EST</div>
                {/* Wrapping the seconds in its own relatively-positioned, fixed-width
                    box (not centered inline with hh:mm) stops it from nudging the
                    minutes each tick — Orbitron's digits aren't fixed-width, so
                    without this the centered hh:mm+:ss row's total width (and
                    therefore hh:mm's position) shifted every second. */}
                <div style={{ position:"relative", display:"inline-block" }}>
                  <span style={{ fontFamily:"'Orbitron','Courier New',monospace", fontVariantNumeric:"tabular-nums", fontSize:"clamp(58px,7.5vw,110px)", fontWeight:900, letterSpacing:3, lineHeight:1, color:T.text, filter:`drop-shadow(0 0 36px ${ZONES[2].glow})`, whiteSpace:"nowrap" }}>{zoneTimes[2].hhmm}</span>
                  <span style={{ position:"absolute", left:"100%", bottom:"clamp(4px,0.5vh,8px)", marginLeft:"clamp(4px,0.5vw,8px)", width:"3ch", textAlign:"left", fontFamily:"'Orbitron','Courier New',monospace", fontVariantNumeric:"tabular-nums", fontSize:"clamp(22px,3vw,44px)", fontWeight:700, color:ZONES[2].color, opacity:0.75, whiteSpace:"nowrap" }}>:{zoneTimes[2].ss}</span>
                </div>
                <div style={{ fontSize:"clamp(14px,1.8vw,26px)", fontWeight:700, color:ZONES[2].color, letterSpacing:"0.2em", marginTop:"clamp(6px,1vh,14px)", opacity:0.85 }}>{zoneTimes[2].ampm}</div>
                <div style={{ fontSize:"clamp(10px,1.2vw,16px)", color:T.muted, letterSpacing:"3px", textTransform:"uppercase", marginTop:"clamp(10px,1.8vh,20px)" }}>New York</div>

                {focusRemaining !== null && (
                  <div style={{ position:"absolute", bottom:14, right:18, display:"flex", alignItems:"center", gap:7, background:"rgba(0,0,0,0.35)", border:`1px solid ${ZONES[2].color}55`, borderRadius:999, padding:"6px 12px" }}>
                    <span style={{ width:7, height:7, borderRadius:"50%", background:ZONES[2].color, animation:"twinkle 1.4s ease-in-out infinite", flexShrink:0 }} />
                    <span style={{ fontFamily:"'Orbitron','Courier New',monospace", fontVariantNumeric:"tabular-nums", fontSize:14, fontWeight:700, color:ZONES[2].color }}>{formatMMSS(focusRemaining)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* MIDDLE: Weather | Calendar */}
            <div style={{ flex:"1.3", display:"grid", gridTemplateColumns:"0.85fr 1.15fr", gap:10, minHeight:0 }}>

              {/* Weather */}
              <div onClick={() => weather && setShowWeekly(true)} style={{ ...card, padding:"clamp(8px,1.2vh,16px) clamp(10px,1.4vw,16px)", display:"flex", flexDirection:"column", cursor: weather ? "pointer" : "default", overflow:"hidden" }}>
                <div style={{ display:"flex", alignItems:"center", gap:12, flexShrink:0 }}>
                  <div style={{ fontSize:"clamp(28px,min(5vw,6vh),62px)", lineHeight:1, flexShrink:0 }}>{weather?.icon ?? "🌤"}</div>
                  <div style={{ minWidth:0 }}>
                    <div style={{ display:"flex", alignItems:"baseline", gap:8, flexWrap:"wrap" }}>
                      <span style={{ fontSize:"clamp(24px,min(4.2vw,5vh),58px)", fontWeight:700, lineHeight:1, color:T.text }}>{weather?.tempC ?? "--"}°C</span>
                      <span style={{ fontSize:"clamp(14px,min(2vw,2.4vh),24px)", color:T.muted, fontWeight:500 }}>{weather ? cToF(weather.tempC) : "--"}°F</span>
                    </div>
                    <div style={{ fontSize:"clamp(12px,min(1.5vw,1.8vh),18px)", fontWeight:600, color:T.sub, marginTop:3 }}>{weather?.desc ?? "Loading…"}</div>
                    <div style={{ fontSize:"clamp(9px,min(1.1vw,1.4vh),13px)", color:T.muted, marginTop:2 }}>Downingtown, PA</div>
                  </div>
                </div>
                <div style={{ display:"flex", gap:"clamp(12px,1.8vw,22px)", marginTop:"clamp(4px,0.8vh,10px)", flexShrink:0 }}>
                  {([["Feels like", `${weather?.feelsC ?? "--"}°C`], ["Wind", `${weather?.windMph ?? "--"} mph`], ["Humidity", `${weather?.humidity ?? "--"}%`]] as [string,string][]).map(([lbl, val]) => (
                    <div key={lbl}>
                      <div style={{ fontSize:"clamp(12px,min(1.5vw,1.8vh),18px)", fontWeight:700, color:T.text }}>{val}</div>
                      <div style={{ fontSize:"clamp(8px,min(1vw,1.2vh),12px)", color:T.muted, textTransform:"uppercase", letterSpacing:"0.5px", marginTop:1 }}>{lbl}</div>
                    </div>
                  ))}
                </div>
                {weather && <div style={{ fontSize:"clamp(8px,min(1vw,1.2vh),12px)", color:T.muted, opacity:0.5, marginTop:"clamp(2px,0.4vh,6px)" }}>TAP FOR WEEKLY FORECAST ▸</div>}
                {/* Next 5 hours — fixed count, no horizontal scroll; the window itself
                    advances forward every hour via the periodic refetch above. */}
                <div style={{ flex:1, display:"flex", overflow:"hidden", gap:"clamp(4px,1vw,14px)", marginTop:"clamp(4px,0.8vh,10px)", alignItems:"center", minHeight:0 }}>
                  {(weather?.hourly ?? []).slice(0, 5).map((h, i) => (
                    <div key={i} style={{ flex:1, minWidth:0, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:2 }}>
                      <div style={{ fontSize:"clamp(9px,min(1.2vw,1.3vh),14px)", color:T.muted, whiteSpace:"nowrap", fontWeight:500 }}>{h.label}</div>
                      <div style={{ fontSize:"clamp(16px,min(3vw,3vh),36px)", lineHeight:1 }}>{h.icon}</div>
                      <div style={{ fontSize:"clamp(10px,min(1.4vw,1.5vh),16px)", fontWeight:700, color:T.text }}>{h.tempC}°</div>
                      <div style={{ width:"clamp(18px,3vw,36px)", height:3, borderRadius:2, background:"rgba(96,165,250,0.15)", overflow:"hidden" }}>
                        <div style={{ width:`${h.precip}%`, height:"100%", background:"#60a5fa", borderRadius:2 }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Calendar — grid rows sized in `fr` units (not fixed px/vh) so a
                  6-row month never overflows its card, whatever the viewport.
                  Tap to open a 3-month (prev/current/next) popup. */}
              <div onClick={() => { setCalPopupOffset(0); setShowCalPopup(true); }} style={{ ...card, padding:"clamp(8px,1.4vh,20px) clamp(12px,1.8vw,22px)", display:"flex", flexDirection:"column", minHeight:0, overflow:"hidden", cursor:"pointer" }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", marginBottom:"clamp(4px,0.8vh,12px)", flexShrink:0 }}>
                  <div style={{ fontSize:"clamp(13px,min(1.7vw,2vh),22px)", fontWeight:700, letterSpacing:"clamp(2px,0.3vw,4px)", textTransform:"uppercase", color:T.text }}>{cal.month}</div>
                  <div style={{ fontSize:"clamp(10px,min(1.3vw,1.5vh),17px)", color:T.muted }}>{cal.year}</div>
                </div>
                <MonthGrid days={cal.days} cellFont="clamp(10px,min(1.7vw,2.4vh),22px)" headerFont="clamp(8px,min(1vw,1.1vh),13px)" gap="clamp(1px,0.3vh,5px)" />
              </div>
            </div>
          </div>

          {/* RIGHT TODO SIDEBAR ~30% — tap card to open popup */}
          <div style={{ flex:"0 0 30%", display:"flex", flexDirection:"column", gap:10, minWidth:0, minHeight:0, overflow:"hidden" }}>
            {dockSections.length === 0 ? (
              <div style={{ ...card, flex:1, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:8, padding:16 }}>
                <span style={{ fontSize:28 }}>📝</span>
                <p style={{ fontSize:12, color:T.muted, textAlign:"center", lineHeight:1.5 }}>
                  Create sections in Quick Notes to see them here
                </p>
                <a href="/personal/notes" style={{ fontSize:11, color:"#7c5af5", textDecoration:"none" }}>Open Quick Notes →</a>
              </div>
            ) : dockSections.map(section => {
              const items = getSectionItems(section.id);
              const color = section.color;
              const emoji = section.icon === "GraduationCap" ? "🎓" : section.icon === "Building" ? "🏢" : section.icon === "Star" ? "⭐" : "📋";
              return (
                <div
                  key={section.id}
                  onClick={() => setTodoPopup(section.id)}
                  style={{ ...card, flex:1, display:"flex", flexDirection:"column", overflow:"hidden", minHeight:0, cursor:"pointer" }}
                >
                  {/* Section header */}
                  <div style={{ padding:"14px 16px 10px", borderBottom:`1px solid ${T.divider}`, flexShrink:0, display:"flex", alignItems:"center", gap:8 }}>
                    <span style={{ fontSize:18 }}>{emoji}</span>
                    <span style={{ fontSize:"clamp(13px,1.4vw,18px)", fontWeight:700, color, letterSpacing:"0.5px" }}>{section.title}</span>
                    <span style={{ marginLeft:"auto", fontSize:"clamp(10px,1vw,13px)", color:T.muted }}>{items.filter(t=>!t.completed).length} left</span>
                    <span style={{ fontSize:12, color:T.muted, opacity:0.45 }}>▶</span>
                  </div>

                  {/* Preview list */}
                  <div style={{ flex:1, padding:"8px 14px 10px", display:"flex", flexDirection:"column", gap:6, overflow:"hidden" }}>
                    {items.length === 0 && (
                      <div style={{ fontSize:"clamp(11px,1.1vw,14px)", color:T.muted, textAlign:"center", marginTop:18, opacity:0.5 }}>Tap to add tasks</div>
                    )}
                    {items.slice(0, 7).map(item => (
                      <div key={item.id} style={{ display:"flex", alignItems:"center", gap:8 }}>
                        <div style={{ flexShrink:0, width:14, height:14, borderRadius:4, border:`1.5px solid ${item.completed ? color : T.border}`, background: item.completed ? color : "transparent", display:"flex", alignItems:"center", justifyContent:"center" }}>
                          {item.completed && <span style={{ color:"#fff", fontSize:9, lineHeight:1 }}>✓</span>}
                        </div>
                        <span style={{ fontSize:"clamp(13px,1.4vw,17px)", color: item.completed ? T.todoDoneTxt : T.text, textDecoration: item.completed ? "line-through" : "none", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                          {item.text}
                        </span>
                      </div>
                    ))}
                    {items.length > 7 && (
                      <div style={{ fontSize:"clamp(10px,1vw,12px)", color:T.muted, opacity:0.4, marginTop:2 }}>+{items.length - 7} more…</div>
                    )}
                  </div>
                </div>
              );
            })}

            <SpeedWidget />
          </div>
        </div>

        {/* ── FULL-WIDTH DOCK BANNER — shortcuts, app drawer centered, mute last ─ */}
        <div style={{ ...card, margin:"8px 14px 12px", flexShrink:0, height:"clamp(60px,8vh,100px)", display:"flex", alignItems:"center", justifyContent:"center", gap:"clamp(4px,1.8vw,22px)", padding:"0 clamp(14px,2.5vw,32px)" }}>
          {SHORTCUTS.slice(0, 2).map(s => (
            <button
              key={s.label}
              onClick={() => openShortcut(s.action, s.fallbackUrl)}
              style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:"clamp(3px,0.5vh,6px)", background:"none", border:"none", color:T.text, padding:"6px clamp(6px,1.2vw,14px)", borderRadius:14, cursor:"pointer", WebkitTapHighlightColor:"transparent", transition:"transform 0.15s ease", touchAction:"manipulation" }}
              onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.18) translateY(-5px)"; }}
              onMouseLeave={e => { e.currentTarget.style.transform = "scale(1) translateY(0)"; }}
            >
              <div style={{ width:"clamp(40px,5.2vw,64px)", height:"clamp(40px,5.2vw,64px)", borderRadius:"clamp(10px,1.2vw,16px)", background:"#ffffff", border:`1px solid ${T.border}`, display:"flex", alignItems:"center", justifyContent:"center" }}>
                <s.Icon />
              </div>
              <div style={{ fontSize:"clamp(8px,0.9vw,12px)", color:T.muted, whiteSpace:"nowrap" }}>{s.label}</div>
            </button>
          ))}

          {/* App drawer — centered */}
          <button
            onClick={() => setShowAppDrawer(true)}
            style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:"clamp(3px,0.5vh,6px)", background:"none", border:"none", color:T.text, padding:"6px clamp(6px,1.2vw,14px)", borderRadius:14, cursor:"pointer", WebkitTapHighlightColor:"transparent", transition:"transform 0.15s ease", touchAction:"manipulation" }}
            onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.18) translateY(-5px)"; }}
            onMouseLeave={e => { e.currentTarget.style.transform = "scale(1) translateY(0)"; }}
          >
            <div style={{ width:"clamp(40px,5.2vw,64px)", height:"clamp(40px,5.2vw,64px)", borderRadius:"clamp(10px,1.2vw,16px)", background:"rgba(124,90,245,0.18)", border:"1px solid rgba(124,90,245,0.45)", display:"flex", alignItems:"center", justifyContent:"center" }}>
              <LayoutGrid size="clamp(20px,3vw,32px)" color="#a78bfa" />
            </div>
            <div style={{ fontSize:"clamp(8px,0.9vw,12px)", color:T.muted, whiteSpace:"nowrap" }}>Apps</div>
          </button>

          {SHORTCUTS.slice(2).map(s => (
            <button
              key={s.label}
              onClick={() => openShortcut(s.action, s.fallbackUrl)}
              style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:"clamp(3px,0.5vh,6px)", background:"none", border:"none", color:T.text, padding:"6px clamp(6px,1.2vw,14px)", borderRadius:14, cursor:"pointer", WebkitTapHighlightColor:"transparent", transition:"transform 0.15s ease", touchAction:"manipulation" }}
              onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.18) translateY(-5px)"; }}
              onMouseLeave={e => { e.currentTarget.style.transform = "scale(1) translateY(0)"; }}
            >
              <div style={{ width:"clamp(40px,5.2vw,64px)", height:"clamp(40px,5.2vw,64px)", borderRadius:"clamp(10px,1.2vw,16px)", background:"#ffffff", border:`1px solid ${T.border}`, display:"flex", alignItems:"center", justifyContent:"center" }}>
                <s.Icon />
              </div>
              <div style={{ fontSize:"clamp(8px,0.9vw,12px)", color:T.muted, whiteSpace:"nowrap" }}>{s.label}</div>
            </button>
          ))}

          <button
            onClick={handleMute}
            title={muteOffline ? "Mute server offline" : muted ? "Unmute" : "Mute"}
            style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:"clamp(3px,0.5vh,6px)", background:"none", border:"none", color:T.text, padding:"6px clamp(6px,1.2vw,14px)", borderRadius:14, cursor:"pointer", WebkitTapHighlightColor:"transparent", transition:"transform 0.15s ease", touchAction:"manipulation" }}
            onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.18) translateY(-5px)"; }}
            onMouseLeave={e => { e.currentTarget.style.transform = "scale(1) translateY(0)"; }}
          >
            <div
              style={{
                width:"clamp(40px,5.2vw,64px)", height:"clamp(40px,5.2vw,64px)", borderRadius:"clamp(10px,1.2vw,16px)",
                background: muteOffline ? "rgba(255,255,255,0.03)" : muted ? "rgba(248,113,113,0.18)" : T.inputBg,
                border:     muteOffline ? "1px solid rgba(255,255,255,0.06)" : muted ? "1px solid rgba(248,113,113,0.45)" : `1px solid ${T.border}`,
                display:"flex", alignItems:"center", justifyContent:"center",
                animation: (!muteOffline && muted) ? "mute-ring 2s ease-in-out infinite" : "none",
                opacity: muteOffline ? 0.45 : 1,
              }}
            >
              {muteOffline
                ? <WifiOff size={22} color="rgba(255,255,255,0.3)" />
                : muted
                  ? <VolumeX size={24} color="#f87171" />
                  : <Volume2 size={24} color={T.text} />
              }
            </div>
            <div style={{ fontSize:"clamp(8px,0.9vw,12px)", color:T.muted, whiteSpace:"nowrap" }}>
              {muteOffline ? "Offline" : muted ? "Muted" : "Mute"}
            </div>
          </button>
        </div>

      </div>
    </>
  );
}
