"use client";

import { useState, useEffect, useCallback } from "react";
import type { LotteryTicket, LotteryTicketCheck, TicketStatus } from "@/lib/lottery-types";
import { LOTTERY_GAMES } from "@/lib/lottery-games";

const AUTH_KEY = "personal_authed";
const PW_KEY = "personal_password";

function getAuthHeader(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const pw = localStorage.getItem(PW_KEY) ?? "Jarvison";
  return { "x-auth": pw };
}

export type OverallTicketStatus = TicketStatus | "pending";

export function getOverallTicketStatus(ticket: LotteryTicket): OverallTicketStatus {
  const checks = ticket.checks ?? [];
  if (!checks.length) {
    const today = new Date().toISOString().slice(0, 10);
    const hasFutureDraws = ticket.draw_dates.some((d) => d > today);
    return hasFutureDraws ? "pending_draw" : "pending_check";
  }
  if (checks.some((c) => c.status === "won")) return "won";
  if (checks.some((c) => c.status === "pending")) {
    const today = new Date().toISOString().slice(0, 10);
    const pendingCheck = checks.find((c) => c.status === "pending");
    if (pendingCheck) {
      return pendingCheck.draw_date > today ? "pending_draw" : "pending_check";
    }
  }
  return "not_a_winner";
}

export function useLottery() {
  const [tickets, setTickets] = useState<LotteryTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/lottery/tickets", { headers: getAuthHeader() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setTickets(data.tickets ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const saveTicket = useCallback(
    async (ticket: Omit<LotteryTicket, "id" | "created_at" | "photo_url" | "checks">, photoBase64?: string, photoMediaType?: string) => {
      const res = await fetch("/api/lottery/tickets", {
        method: "POST",
        headers: { ...getAuthHeader(), "Content-Type": "application/json" },
        body: JSON.stringify({ ticket, photoBase64, photoMediaType }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Save failed" }));
        throw new Error(err.error ?? "Save failed");
      }
      await fetchTickets();
      return await res.json();
    },
    [fetchTickets]
  );

  const runOcr = useCallback(async (imageBase64: string, mediaType: string) => {
    const res = await fetch("/api/lottery/ocr", {
      method: "POST",
      headers: { ...getAuthHeader(), "Content-Type": "application/json" },
      body: JSON.stringify({ image: imageBase64, mediaType }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: "OCR failed" }));
      throw new Error(err.error ?? "OCR failed");
    }
    return (await res.json()).extraction;
  }, []);

  const triggerCheck = useCallback(async () => {
    const res = await fetch("/api/lottery/check-tickets", {
      method: "POST",
      headers: getAuthHeader(),
    });
    if (!res.ok) throw new Error("Check failed");
    await fetchTickets();
    return await res.json();
  }, [fetchTickets]);

  // Derived stats
  const pendingTickets = tickets.filter((t) => {
    const s = getOverallTicketStatus(t);
    return s === "pending_draw" || s === "pending_check";
  });

  const winningTickets = tickets.filter((t) => getOverallTicketStatus(t) === "won");

  const totalWon = winningTickets.reduce((sum, t) => {
    const checks = t.checks ?? [];
    return sum + checks.reduce((s, c) => s + (c.final_prize ?? 0), 0);
  }, 0);

  return {
    tickets,
    loading,
    error,
    fetchTickets,
    saveTicket,
    runOcr,
    triggerCheck,
    pendingTickets,
    winningTickets,
    totalWon,
    games: LOTTERY_GAMES,
  };
}
