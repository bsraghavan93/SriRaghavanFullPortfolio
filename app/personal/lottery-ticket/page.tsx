"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, RefreshCw, History, AlertTriangle } from "lucide-react";
import { useLottery, getOverallTicketStatus } from "@/hooks/useLottery";
import WinnerBanner from "@/components/lottery/WinnerBanner";
import TicketCard from "@/components/lottery/TicketCard";

const AUTH_KEY = "personal_authed";

export default function LotteryPage() {
  const [authed, setAuthed] = useState(false);
  const [checked, setChecked] = useState(false);
  const { tickets, loading, error, fetchTickets, triggerCheck, pendingTickets, winningTickets, totalWon } = useLottery();
  const [checking, setChecking] = useState(false);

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

  const handleCheck = async () => {
    setChecking(true);
    try {
      await triggerCheck();
    } catch (e) {
      console.error(e);
    } finally {
      setChecking(false);
    }
  };

  const recentTickets = tickets.slice(0, 6);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 p-4 sm:p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <Link href="/personal" className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 mb-1 block">
              ← Personal Hub
            </Link>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Lottery Tracker</h1>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={handleCheck}
              disabled={checking}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Check</span>
            </button>
            <Link
              href="/personal/lottery-ticket/add"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Add Ticket</span>
            </Link>
          </div>
        </div>

        {/* Winner banner */}
        {winningTickets.length > 0 && (
          <WinnerBanner totalWon={totalWon} winCount={winningTickets.length} />
        )}

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Total Tickets", value: tickets.length, color: "text-gray-900 dark:text-white" },
            { label: "Pending", value: pendingTickets.length, color: "text-blue-600 dark:text-blue-400" },
            { label: "Won", value: winningTickets.length, color: "text-yellow-600 dark:text-yellow-400" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 text-center shadow-sm">
              <div className={`text-2xl font-bold ${stat.color}`}>{stat.value}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{stat.label}</div>
            </div>
          ))}
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-3 text-sm text-red-700 dark:text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Recent tickets */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="rounded-2xl h-28 bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        ) : tickets.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 p-10 text-center space-y-3">
            <div className="text-4xl">🎰</div>
            <p className="text-gray-500 dark:text-gray-400">No tickets yet</p>
            <Link
              href="/personal/lottery-ticket/add"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Add your first ticket
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-gray-700 dark:text-gray-300">Recent Tickets</h2>
              <Link href="/personal/lottery-ticket/history" className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline">
                <History className="h-3.5 w-3.5" />
                View all
              </Link>
            </div>
            {recentTickets.map((ticket) => (
              <TicketCard key={ticket.id} ticket={ticket} />
            ))}
          </div>
        )}

        {/* Disclaimer */}
        <p className="text-center text-xs text-gray-400 dark:text-gray-500 pb-4">
          Results are informational. Always verify with the PA Lottery before discarding a ticket or claiming a prize.
        </p>
      </div>
    </div>
  );
}
