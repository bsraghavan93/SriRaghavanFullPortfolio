"use client";

interface WinnerBannerProps {
  totalWon: number;
  winCount: number;
}

export default function WinnerBanner({ totalWon, winCount }: WinnerBannerProps) {
  if (winCount === 0) return null;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-yellow-400 via-amber-400 to-orange-400 p-5 text-gray-900 shadow-lg mb-4">
      <div className="relative z-10 flex items-center justify-between gap-4">
        <div>
          <div className="text-2xl font-bold">
            {winCount === 1 ? "You have a winning ticket!" : `${winCount} winning tickets!`}
          </div>
          {totalWon > 0 && (
            <div className="mt-1 text-lg font-semibold opacity-90">
              Total won: ${totalWon.toLocaleString()}
            </div>
          )}
          <div className="mt-2 text-sm font-medium opacity-80">
            Always verify with the PA Lottery before discarding or claiming.
          </div>
        </div>
        <span className="text-5xl select-none">🎉</span>
      </div>
      {/* Decorative circles */}
      <span className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/20 pointer-events-none" />
      <span className="absolute -bottom-8 -left-8 w-40 h-40 rounded-full bg-white/10 pointer-events-none" />
    </div>
  );
}
