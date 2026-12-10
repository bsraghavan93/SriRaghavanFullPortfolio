"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Filter } from "lucide-react";
import { useLottery, getOverallTicketStatus } from "@/hooks/useLottery";
import TicketCard from "@/components/lottery/TicketCard";
import type { LotteryTicket } from "@/lib/lottery-types";

const AUTH_KEY = "personal_authed";

type FilterType = "all" | "upcoming" | "pending" | "won" | "not_a_winner";

const FILTERS: { key: FilterType; label: string }[] = [
  { key: "all", label: "All" },
  { key: "upcoming", label: "Upcoming" },
  { key: "pending", label: "Pending" },
  { key: "won", label: "Won" },
  { key: "not_a_winner", label: "Not a Winner" },
];

export default function LotteryHistoryPage() {
  const [authed, setAuthed] = useState(false);
  const [checked, setChecked] = useState(false);
  const { tickets, loading } = useLottery();
  const [filter, setFilter] = useState<FilterType>("all");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setAuthed(localStorage.getItem(AUTH_KEY) === "true");
    }
    setChecked(true);
  }, []);

  if (!checked) return null;
  if (!authed) {
    if (typeof window !== "undefined") window.location.href = "/personal";
    return null;
  }

  function matchesFilter(ticket: LotteryTicket): boolean {
    if (filter === "all") return true;
    const status = getOverallTicketStatus(ticket);
    if (filter === "upcoming") return status === "pending_draw";
    if (filter === "pending") return status === "pending_check";
    if (filter === "won") return status === "won";
    if (filter === "not_a_winner") return status === "not_a_winner";
    return true;
  }

  const filtered = tickets.filter(matchesFilter);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 p-4 sm:p-6">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <Link href="/personal/lottery-ticket" className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 mb-1 block">
              ← Lottery Tracker
            </Link>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">All Tickets</h1>
          </div>
          <Link
            href="/personal/lottery-ticket/add"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Add</span>
          </Link>
        </div>

        {/* Filter chips */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {FILTERS.map((f) => {
            const count = f.key === "all"
              ? tickets.length
              : tickets.filter((t) => {
                  const s = getOverallTicketStatus(t);
                  if (f.key === "upcoming") return s === "pending_draw";
                  if (f.key === "pending") return s === "pending_check";
                  return s === f.key;
                }).length;

            return (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  filter === f.key
                    ? "bg-blue-600 text-white"
                    : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-750"
                }`}
              >
                {f.label}
                <span className={`ml-1.5 ${filter === f.key ? "text-blue-200" : "text-gray-400 dark:text-gray-500"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Ticket list */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="rounded-2xl h-28 bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 p-10 text-center space-y-3">
            <div className="text-4xl">🎫</div>
            <p className="text-gray-500 dark:text-gray-400">
              {filter === "all" ? "No tickets yet" : `No ${FILTERS.find((f) => f.key === filter)?.label.toLowerCase()} tickets`}
            </p>
            {filter === "all" && (
              <Link
                href="/personal/lottery-ticket/add"
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
              >
                <Plus className="h-4 w-4" />
                Add your first ticket
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((ticket) => (
              <TicketCard key={ticket.id} ticket={ticket} />
            ))}
          </div>
        )}

        <p className="text-center text-xs text-gray-400 dark:text-gray-500 pb-4">
          Results are informational. Always verify with the PA Lottery before discarding a ticket or claiming a prize.
        </p>
      </div>
    </div>
  );
}
