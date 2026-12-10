"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Camera, Upload, Check, AlertCircle, Loader2, X } from "lucide-react";
import { useLottery } from "@/hooks/useLottery";
import { LOTTERY_GAMES, getGame } from "@/lib/lottery-games";
import NumberBall from "@/components/lottery/NumberBall";
import type { OcrExtraction } from "@/lib/lottery-types";

const AUTH_KEY = "personal_authed";

type Step = "capture" | "review" | "saving";

function stripExif(file: File): Promise<{ base64: string; mediaType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext("2d")!.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (!blob) return reject(new Error("Canvas export failed"));
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = reader.result as string;
          const base64 = dataUrl.split(",")[1];
          resolve({ base64, mediaType: "image/jpeg" });
        };
        reader.readAsDataURL(blob);
      }, "image/jpeg", 0.92);
    };
    img.onerror = reject;
    img.src = url;
  });
}

export default function AddTicketPage() {
  const router = useRouter();
  const { runOcr, saveTicket } = useLottery();
  const [authed, setAuthed] = useState(false);
  const [checked, setChecked] = useState(false);
  const [step, setStep] = useState<Step>("capture");
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMediaType, setImageMediaType] = useState<string>("image/jpeg");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Editable review form state
  const [gameId, setGameId] = useState("powerball");
  const [numbersStr, setNumbersStr] = useState("");
  const [bonusStr, setBonusStr] = useState("");
  const [xsTeamsStr, setXsTeamsStr] = useState("");
  const [multiplier, setMultiplier] = useState(false);
  const [multiplierValue, setMultiplierValue] = useState("");
  const [quickPick, setQuickPick] = useState(false);
  const [price, setPrice] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [serial, setSerial] = useState("");
  const [drawDatesStr, setDrawDatesStr] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setAuthed(localStorage.getItem(AUTH_KEY) === "true");
    }
    setChecked(true);
    setPurchaseDate(new Date().toISOString().slice(0, 10));
  }, []);

  if (!checked) return null;
  if (!authed) {
    if (typeof window !== "undefined") window.location.href = "/personal";
    return null;
  }

  function applyOcr(ext: OcrExtraction) {
    if (ext.game) {
      const matched = LOTTERY_GAMES.find(
        (g) => g.name.toLowerCase().includes(ext.game!.toLowerCase()) ||
               ext.game!.toLowerCase().includes(g.name.toLowerCase())
      );
      if (matched) setGameId(matched.id);
    }
    setNumbersStr(ext.numbers.join(", "));
    setBonusStr(ext.bonusNumber != null ? String(ext.bonusNumber) : "");
    setXsTeamsStr((ext.xsTeams ?? []).join(", "));
    setMultiplier(ext.multiplier);
    setMultiplierValue(ext.multiplierValue != null ? String(ext.multiplierValue) : "");
    setQuickPick(ext.quickPick);
    setPrice(ext.price != null ? String(ext.price) : "");
    setPurchaseDate(ext.purchaseDate ?? new Date().toISOString().slice(0, 10));
    setSerial(ext.serial ?? "");
    setDrawDatesStr(ext.drawDates.join(", "));
    setNotes(ext.notes ?? "");
  }

  async function handleFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setOcrError("Please select an image file.");
      return;
    }
    setOcrError(null);
    setOcrLoading(true);
    try {
      const { base64, mediaType } = await stripExif(file);
      setImageBase64(base64);
      setImageMediaType(mediaType);
      setImagePreview(`data:${mediaType};base64,${base64}`);
      const extraction: OcrExtraction = await runOcr(base64, mediaType);
      applyOcr(extraction);
      setStep("review");
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : "OCR failed");
    } finally {
      setOcrLoading(false);
    }
  }

  async function handleSave() {
    setSaveError(null);
    const game = getGame(gameId);
    if (!game) { setSaveError("Select a game"); return; }

    const isXsOs = gameId === "powerball-xo";
    const numbers = isXsOs ? [] : numbersStr.split(/[,\s]+/).map(Number).filter((n) => !isNaN(n) && n > 0);
    const xsTeams = isXsOs ? xsTeamsStr.split(/[,\s]+/).map((s) => s.trim().toUpperCase()).filter(Boolean) : null;
    const bonus = bonusStr ? Number(bonusStr) : null;
    const drawDates = drawDatesStr.split(/[,\s]+/).map((s) => s.trim()).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));

    if (!isXsOs && numbers.length !== game.pickCount) {
      setSaveError(`${game.name} requires ${game.pickCount} numbers`);
      return;
    }
    if (isXsOs && (xsTeams?.length ?? 0) !== 8) {
      setSaveError("Powerball Xs & Os requires 8 NFL teams");
      return;
    }
    if (drawDates.length === 0) {
      setSaveError("At least one draw date is required (YYYY-MM-DD)");
      return;
    }

    setStep("saving");
    try {
      await saveTicket(
        {
          game_id: gameId,
          numbers,
          bonus_number: bonus,
          xs_teams: xsTeams,
          multiplier,
          multiplier_value: multiplierValue ? Number(multiplierValue) : null,
          quick_pick: quickPick,
          price: price ? Number(price) : null,
          purchase_date: purchaseDate || null,
          serial: serial || null,
          draw_dates: drawDates,
          notes: notes || null,
        },
        imageBase64 ?? undefined,
        imageMediaType
      );
      router.push("/personal/lottery-ticket");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Save failed");
      setStep("review");
    }
  }

  const game = getGame(gameId);
  const isXsOs = gameId === "powerball-xs-and-os";
  const previewNumbers = numbersStr.split(/[,\s]+/).map(Number).filter((n) => !isNaN(n) && n > 0);
  const previewTeams = xsTeamsStr.split(/[,\s]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 p-4 sm:p-6">
      <div className="max-w-lg mx-auto space-y-6">
        {/* Header */}
        <div>
          <Link href="/personal/lottery-ticket" className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 mb-1 block">
            ← Lottery Tracker
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Add Ticket</h1>
        </div>

        {/* Step: Capture */}
        {step === "capture" && (
          <div className="space-y-4">
            <div
              className="rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 p-8 text-center space-y-4 cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              {ocrLoading ? (
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="h-10 w-10 animate-spin text-blue-500" />
                  <p className="text-sm text-gray-500">Reading ticket with Claude Vision…</p>
                </div>
              ) : (
                <>
                  <Upload className="h-10 w-10 text-gray-400 mx-auto" />
                  <div>
                    <p className="font-medium text-gray-700 dark:text-gray-300">Upload ticket photo</p>
                    <p className="text-xs text-gray-400 mt-1">Tap to choose from gallery</p>
                  </div>
                </>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />

            <button
              onClick={() => cameraInputRef.current?.click()}
              disabled={ocrLoading}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 py-3 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors"
            >
              <Camera className="h-4 w-4" />
              Take a photo
            </button>

            {ocrError && (
              <div className="flex items-start gap-2 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-3 text-sm text-red-700 dark:text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                {ocrError}
              </div>
            )}

            <div className="text-center">
              <button
                onClick={() => setStep("review")}
                className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
              >
                Enter numbers manually instead
              </button>
            </div>
          </div>
        )}

        {/* Step: Review */}
        {(step === "review" || step === "saving") && (
          <div className="space-y-5">
            {/* Image preview */}
            {imagePreview && (
              <div className="relative rounded-xl overflow-hidden">
                <img src={imagePreview} alt="Ticket" className="w-full max-h-48 object-contain bg-gray-100 dark:bg-gray-800" />
                <button
                  onClick={() => { setImagePreview(null); setImageBase64(null); }}
                  className="absolute top-2 right-2 rounded-full bg-black/50 p-1 text-white hover:bg-black/70"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Game selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Game</label>
              <select
                value={gameId}
                onChange={(e) => setGameId(e.target.value)}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2.5 text-sm text-gray-900 dark:text-white"
              >
                {LOTTERY_GAMES.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>

            {/* Numbers */}
            {isXsOs ? (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                  NFL Teams (8, comma-separated)
                </label>
                <input
                  value={xsTeamsStr}
                  onChange={(e) => setXsTeamsStr(e.target.value)}
                  placeholder="PHI, PIT, DAL, NE, GB, KC, SF, LAR"
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2.5 text-sm text-gray-900 dark:text-white"
                />
                {previewTeams.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {previewTeams.map((t, i) => <NumberBall key={i} number={t} variant="xs-team" size="sm" />)}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                  Numbers ({game?.pickCount} required)
                </label>
                <input
                  value={numbersStr}
                  onChange={(e) => setNumbersStr(e.target.value)}
                  placeholder="e.g. 5, 12, 23, 44, 69"
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2.5 text-sm text-gray-900 dark:text-white"
                />
                {previewNumbers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {previewNumbers.map((n) => <NumberBall key={n} number={n} variant="default" size="sm" />)}
                  </div>
                )}
              </div>
            )}

            {/* Bonus number */}
            {game?.bonusCount && game.bonusCount > 0 && !isXsOs && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                  {game.bonusName ?? "Bonus Number"}
                </label>
                <input
                  value={bonusStr}
                  onChange={(e) => setBonusStr(e.target.value)}
                  placeholder="e.g. 7"
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2.5 text-sm text-gray-900 dark:text-white"
                />
              </div>
            )}

            {/* Multiplier */}
            {game?.multiplierName && (
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="multiplier"
                  checked={multiplier}
                  onChange={(e) => setMultiplier(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                <label htmlFor="multiplier" className="text-sm text-gray-700 dark:text-gray-200">
                  {game.multiplierName} (+${game.multiplierCost}/draw)
                </label>
                {multiplier && (
                  <input
                    value={multiplierValue}
                    onChange={(e) => setMultiplierValue(e.target.value)}
                    placeholder="2x"
                    className="w-16 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-2 py-1 text-sm"
                  />
                )}
              </div>
            )}

            {/* Draw dates */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                Draw Date(s) — YYYY-MM-DD, comma-separated
              </label>
              <input
                value={drawDatesStr}
                onChange={(e) => setDrawDatesStr(e.target.value)}
                placeholder="2026-11-15, 2026-11-18"
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2.5 text-sm text-gray-900 dark:text-white"
              />
            </div>

            {/* Meta row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Purchase Date</label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2.5 text-sm text-gray-900 dark:text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Price</label>
                <input
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="$2.00"
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2.5 text-sm text-gray-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="quickpick"
                checked={quickPick}
                onChange={(e) => setQuickPick(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              <label htmlFor="quickpick" className="text-sm text-gray-700 dark:text-gray-200">Quick Pick</label>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Serial / Barcode</label>
              <input
                value={serial}
                onChange={(e) => setSerial(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2.5 text-sm text-gray-900 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Notes</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Optional"
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2.5 text-sm text-gray-900 dark:text-white resize-none"
              />
            </div>

            {saveError && (
              <div className="flex items-start gap-2 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-3 text-sm text-red-700 dark:text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                {saveError}
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <button
                onClick={() => setStep("capture")}
                disabled={step === "saving"}
                className="flex-1 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 py-3 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors"
              >
                Back
              </button>
              <button
                onClick={handleSave}
                disabled={step === "saving"}
                className="flex-1 rounded-xl bg-blue-600 py-3 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                {step === "saving" ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>
                ) : (
                  <><Check className="h-4 w-4" /> Save Ticket</>
                )}
              </button>
            </div>

            <p className="text-center text-xs text-gray-400 dark:text-gray-500">
              Always verify numbers on the ticket before saving.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
