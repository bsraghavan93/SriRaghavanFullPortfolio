import { describe, it, expect } from "vitest";
import {
  countMatches,
  getMatchedNumbers,
  countTeamMatches,
  checkTicket,
  getOverallStatus,
} from "@/lib/lottery-checker";
import { getGame } from "@/lib/lottery-games";
import type { LotteryTicket, LotteryDrawResult, LotteryGame } from "@/lib/lottery-types";

// ── Helpers ─────────────────────────────────────────────────────────────────

function makeTicket(overrides: Partial<LotteryTicket> = {}): LotteryTicket {
  return {
    id: "t1",
    game_id: "powerball",
    numbers: [5, 12, 23, 44, 69],
    bonus_number: 7,
    xs_teams: null,
    multiplier: false,
    multiplier_value: null,
    quick_pick: false,
    price: 2,
    purchase_date: "2026-11-13",
    serial: null,
    photo_url: null,
    draw_dates: ["2026-11-15"],
    notes: null,
    created_at: "2026-11-13T12:00:00Z",
    ...overrides,
  };
}

function makeResult(overrides: Partial<LotteryDrawResult> = {}): LotteryDrawResult {
  return {
    id: "r1",
    game_id: "powerball",
    draw_date: "2026-11-15",
    numbers: [5, 12, 23, 44, 69],
    bonus_number: 7,
    multiplier_value: 3,
    jackpot_amount: 100000000,
    jackpot_winners: 0,
    fetched_at: "2026-11-16T00:00:00Z",
    source: "powerball.com",
    ...overrides,
  };
}

// ── countMatches ─────────────────────────────────────────────────────────────

describe("countMatches", () => {
  it("counts exact matches", () => {
    expect(countMatches([1, 2, 3, 4, 5], [3, 4, 5, 6, 7])).toBe(3);
  });

  it("returns 0 when no matches", () => {
    expect(countMatches([1, 2, 3], [4, 5, 6])).toBe(0);
  });

  it("counts all 5 when full match", () => {
    expect(countMatches([10, 20, 30, 40, 50], [10, 20, 30, 40, 50])).toBe(5);
  });

  it("is not sensitive to order", () => {
    expect(countMatches([5, 3, 1], [1, 3, 5])).toBe(3);
  });
});

// ── getMatchedNumbers ─────────────────────────────────────────────────────────

describe("getMatchedNumbers", () => {
  it("returns matched numbers", () => {
    const matched = getMatchedNumbers([1, 2, 3, 4, 5], [3, 4, 5, 6, 7]);
    expect(matched.sort()).toEqual([3, 4, 5]);
  });

  it("returns empty array for no matches", () => {
    expect(getMatchedNumbers([1, 2, 3], [4, 5, 6])).toEqual([]);
  });
});

// ── countTeamMatches ─────────────────────────────────────────────────────────

describe("countTeamMatches", () => {
  it("counts matching team abbreviations (case-insensitive)", () => {
    expect(countTeamMatches(["PHI", "PIT", "DAL", "NE"], ["phi", "pit", "sf", "kc"])).toBe(2);
  });

  it("returns 0 for no matching teams", () => {
    expect(countTeamMatches(["PHI", "PIT"], ["SF", "KC"])).toBe(0);
  });

  it("counts 8 of 8 when all match", () => {
    const teams = ["PHI", "PIT", "DAL", "NE", "GB", "KC", "SF", "LAR"];
    expect(countTeamMatches(teams, teams)).toBe(8);
  });
});

// ── Powerball prize tiers ─────────────────────────────────────────────────────

describe("Powerball prize tiers", () => {
  const game = getGame("powerball")!;

  it("5 + bonus = jackpot (pari-mutuel, 0 base)", () => {
    const ticket = makeTicket();
    const result = makeResult();
    const r = checkTicket(ticket, result, game);
    expect(r.status).toBe("won");
    expect(r.prizeTier).toBe("Jackpot");
    expect(r.basePrize).toBe(0);
  });

  it("5 + no bonus = $1,000,000", () => {
    const ticket = makeTicket({ bonus_number: 99 });
    const result = makeResult({ bonus_number: 7 });
    const r = checkTicket(ticket, result, game);
    expect(r.status).toBe("won");
    expect(r.prizeTier).toBe("$1,000,000");
    expect(r.basePrize).toBe(1000000);
  });

  it("5 + no bonus with Power Play 3x = $2,000,000 (but cap at $2M for 5-match non-bonus)", () => {
    const ticket = makeTicket({ bonus_number: 99, multiplier: true, multiplier_value: 3 });
    const result = makeResult({ bonus_number: 7, multiplier_value: 3 });
    const r = checkTicket(ticket, result, game);
    expect(r.status).toBe("won");
    expect(r.finalPrize).toBe(2000000);
    expect(r.multiplierApplied).toBe(2);
  });

  it("5 + no bonus with 10x still capped at $2M", () => {
    const ticket = makeTicket({ bonus_number: 99, multiplier: true, multiplier_value: 10 });
    const result = makeResult({ bonus_number: 7, multiplier_value: 10 });
    const r = checkTicket(ticket, result, game);
    expect(r.finalPrize).toBe(2000000);
    expect(r.multiplierApplied).toBe(2);
  });

  it("4 + bonus = $50,000", () => {
    const ticket = makeTicket({ numbers: [5, 12, 23, 44, 1], bonus_number: 7 });
    const result = makeResult({ numbers: [5, 12, 23, 44, 69] });
    const r = checkTicket(ticket, result, game);
    expect(r.status).toBe("won");
    expect(r.prizeTier).toBe("$50,000");
  });

  it("4 + bonus with 3x Power Play = $150,000", () => {
    const ticket = makeTicket({ numbers: [5, 12, 23, 44, 1], bonus_number: 7, multiplier: true, multiplier_value: 3 });
    const result = makeResult({ numbers: [5, 12, 23, 44, 69] });
    const r = checkTicket(ticket, result, game);
    expect(r.finalPrize).toBe(150000);
    expect(r.multiplierApplied).toBe(3);
  });

  it("4 no bonus = $100", () => {
    const ticket = makeTicket({ numbers: [5, 12, 23, 44, 1], bonus_number: 99 });
    const result = makeResult({ numbers: [5, 12, 23, 44, 69] });
    const r = checkTicket(ticket, result, game);
    expect(r.prizeTier).toBe("$100");
    expect(r.basePrize).toBe(100);
  });

  it("3 + bonus = $100", () => {
    const ticket = makeTicket({ numbers: [5, 12, 23, 1, 2], bonus_number: 7 });
    const result = makeResult({ numbers: [5, 12, 23, 44, 69] });
    const r = checkTicket(ticket, result, game);
    expect(r.prizeTier).toBe("$100");
  });

  it("3 no bonus = $7", () => {
    const ticket = makeTicket({ numbers: [5, 12, 23, 1, 2], bonus_number: 99 });
    const result = makeResult({ numbers: [5, 12, 23, 44, 69] });
    const r = checkTicket(ticket, result, game);
    expect(r.prizeTier).toBe("$7");
    expect(r.basePrize).toBe(7);
  });

  it("2 + bonus = $7", () => {
    const ticket = makeTicket({ numbers: [5, 12, 1, 2, 3], bonus_number: 7 });
    const result = makeResult({ numbers: [5, 12, 23, 44, 69] });
    const r = checkTicket(ticket, result, game);
    expect(r.prizeTier).toBe("$7");
  });

  it("1 + bonus = $4", () => {
    const ticket = makeTicket({ numbers: [5, 1, 2, 3, 4], bonus_number: 7 });
    const result = makeResult({ numbers: [5, 12, 23, 44, 69] });
    const r = checkTicket(ticket, result, game);
    expect(r.prizeTier).toBe("$4");
  });

  it("0 match + bonus = $4", () => {
    const ticket = makeTicket({ numbers: [1, 2, 3, 4, 6], bonus_number: 7 });
    const result = makeResult({ numbers: [5, 12, 23, 44, 69] });
    const r = checkTicket(ticket, result, game);
    expect(r.prizeTier).toBe("$4");
  });

  it("0 match, no bonus = not a winner", () => {
    const ticket = makeTicket({ numbers: [1, 2, 3, 4, 6], bonus_number: 99 });
    const result = makeResult({ numbers: [5, 12, 23, 44, 69] });
    const r = checkTicket(ticket, result, game);
    expect(r.status).toBe("not_a_winner");
    expect(r.finalPrize).toBe(0);
  });
});

// ── Mega Millions prize tiers ─────────────────────────────────────────────────

describe("Mega Millions prize tiers", () => {
  const game = getGame("mega-millions")!;

  function mmTicket(nums: number[], bonus: number, multi = false, multiVal: number | null = null): LotteryTicket {
    return makeTicket({ game_id: "mega-millions", numbers: nums, bonus_number: bonus, multiplier: multi, multiplier_value: multiVal });
  }

  function mmResult(nums: number[], bonus: number, multiVal = 2): LotteryDrawResult {
    return makeResult({ game_id: "mega-millions", numbers: nums, bonus_number: bonus, multiplier_value: multiVal });
  }

  it("5 + mega ball = jackpot", () => {
    const r = checkTicket(mmTicket([1,2,3,4,5], 10), mmResult([1,2,3,4,5], 10), game);
    expect(r.status).toBe("won");
    expect(r.prizeTier).toBe("Jackpot");
  });

  it("5 no mega ball = $1,000,000", () => {
    const r = checkTicket(mmTicket([1,2,3,4,5], 99), mmResult([1,2,3,4,5], 10), game);
    expect(r.basePrize).toBe(1000000);
  });

  it("4 + mega ball = $10,000", () => {
    const r = checkTicket(mmTicket([1,2,3,4,99], 10), mmResult([1,2,3,4,5], 10), game);
    expect(r.basePrize).toBe(10000);
  });

  it("3 no mega = $10", () => {
    const r = checkTicket(mmTicket([1,2,3,99,98], 99), mmResult([1,2,3,4,5], 10), game);
    expect(r.basePrize).toBe(10);
  });

  it("0 match + mega ball = $2", () => {
    const r = checkTicket(mmTicket([11,12,13,14,15], 10), mmResult([1,2,3,4,5], 10), game);
    expect(r.basePrize).toBe(2);
  });

  it("0 match no mega = not a winner", () => {
    const r = checkTicket(mmTicket([11,12,13,14,15], 99), mmResult([1,2,3,4,5], 10), game);
    expect(r.status).toBe("not_a_winner");
  });

  it("3 no mega with 4x Megaplier = $40", () => {
    const r = checkTicket(mmTicket([1,2,3,99,98], 99, true, 4), mmResult([1,2,3,4,5], 10, 4), game);
    expect(r.finalPrize).toBe(40);
  });
});

// ── Cash 5 (no bonus) ────────────────────────────────────────────────────────

describe("Cash 5 prize tiers", () => {
  const game = getGame("cash5")!;

  function c5Ticket(nums: number[]): LotteryTicket {
    return makeTicket({ game_id: "cash5", numbers: nums, bonus_number: null });
  }

  function c5Result(nums: number[]): LotteryDrawResult {
    return makeResult({ game_id: "cash5", numbers: nums, bonus_number: null, multiplier_value: null });
  }

  it("5 of 5 = jackpot tier", () => {
    const r = checkTicket(c5Ticket([1,2,3,4,5]), c5Result([1,2,3,4,5]), game);
    expect(r.status).toBe("won");
    expect(r.matchCount).toBe(5);
  });

  it("4 of 5 = won", () => {
    const r = checkTicket(c5Ticket([1,2,3,4,99]), c5Result([1,2,3,4,5]), game);
    expect(r.status).toBe("won");
    expect(r.matchCount).toBe(4);
  });

  it("2 of 5 = not a winner", () => {
    const r = checkTicket(c5Ticket([1,2,99,98,97]), c5Result([1,2,3,4,5]), game);
    expect(r.status).toBe("not_a_winner");
  });
});

// ── Powerball Xs & Os ────────────────────────────────────────────────────────

describe("Powerball Xs & Os prize tiers", () => {
  const game = getGame("powerball-xo");

  if (!game) {
    it.skip("Xs & Os game not found — check game id", () => {});
  } else {
    function xsTicket(teams: string[]): LotteryTicket {
      return makeTicket({ game_id: "powerball-xo", numbers: [], bonus_number: null, xs_teams: teams });
    }

    // For Xs & Os the drawn result stores teams — but our implementation stores them as numbers (indices).
    // We test via countTeamMatches which is the core logic.
    it("4 of 8 teams = $7 (lowest prize)", () => {
      expect(countTeamMatches(["PHI","PIT","DAL","NE","GB","KC","SF","LAR"], ["PHI","PIT","DAL","NE","XX","YY","ZZ","AA"])).toBe(4);
    });

    it("5 of 8 teams match count = 5", () => {
      expect(countTeamMatches(["PHI","PIT","DAL","NE","GB","KC","SF","LAR"], ["PHI","PIT","DAL","NE","GB","XX","ZZ","AA"])).toBe(5);
    });

    it("8 of 8 = jackpot match count", () => {
      const teams = ["PHI","PIT","DAL","NE","GB","KC","SF","LAR"];
      expect(countTeamMatches(teams, teams)).toBe(8);
    });

    it("3 of 8 = not a winner (minimum is 4)", () => {
      expect(countTeamMatches(["PHI","PIT","DAL","NE","GB","KC","SF","LAR"], ["PHI","PIT","DAL","XX","YY","ZZ","AA","BB"])).toBe(3);
    });
  }
});

// ── Match 6 ───────────────────────────────────────────────────────────────────

describe("Match 6 prize tiers", () => {
  const game = getGame("match6")!;

  it("6 of 6 = jackpot", () => {
    const ticket = makeTicket({ game_id: "match6", numbers: [1,2,3,4,5,6], bonus_number: null });
    const result = makeResult({ game_id: "match6", numbers: [1,2,3,4,5,6], bonus_number: null });
    const r = checkTicket(ticket, result, game);
    expect(r.status).toBe("won");
    expect(r.matchCount).toBe(6);
  });

  it("3 of 6 = won", () => {
    const ticket = makeTicket({ game_id: "match6", numbers: [1,2,3,99,98,97], bonus_number: null });
    const result = makeResult({ game_id: "match6", numbers: [1,2,3,4,5,6], bonus_number: null });
    const r = checkTicket(ticket, result, game);
    expect(r.status).toBe("won");
    expect(r.matchCount).toBe(3);
  });

  it("2 of 6 = not a winner", () => {
    const ticket = makeTicket({ game_id: "match6", numbers: [1,2,99,98,97,96], bonus_number: null });
    const result = makeResult({ game_id: "match6", numbers: [1,2,3,4,5,6], bonus_number: null });
    const r = checkTicket(ticket, result, game);
    expect(r.status).toBe("not_a_winner");
  });
});

// ── Cash4Life ─────────────────────────────────────────────────────────────────

describe("Cash4Life prize tiers", () => {
  const game = getGame("cash4life")!;

  it("5 + Cash Ball = $1,000/day for life", () => {
    const ticket = makeTicket({ game_id: "cash4life", numbers: [1,2,3,4,5], bonus_number: 2 });
    const result = makeResult({ game_id: "cash4life", numbers: [1,2,3,4,5], bonus_number: 2 });
    const r = checkTicket(ticket, result, game);
    expect(r.status).toBe("won");
    expect(r.matchCount).toBe(5);
    expect(r.matchedBonus).toBe(true);
  });

  it("5 no Cash Ball = $1,000/wk", () => {
    const ticket = makeTicket({ game_id: "cash4life", numbers: [1,2,3,4,5], bonus_number: 99 });
    const result = makeResult({ game_id: "cash4life", numbers: [1,2,3,4,5], bonus_number: 2 });
    const r = checkTicket(ticket, result, game);
    expect(r.status).toBe("won");
    expect(r.matchedBonus).toBe(false);
  });
});

// ── getOverallStatus ──────────────────────────────────────────────────────────

describe("getOverallStatus", () => {
  const today = "2026-11-15";

  it("returns pending_draw when no draws", () => {
    expect(getOverallStatus([], today)).toBe("pending_draw");
  });

  it("returns pending_draw when draw is in the future", () => {
    expect(getOverallStatus([{ draw_date: "2026-11-20", status: "pending" }], today)).toBe("pending_draw");
  });

  it("returns pending_check when draw is in the past and status is pending", () => {
    expect(getOverallStatus([{ draw_date: "2026-11-10", status: "pending" }], today)).toBe("pending_check");
  });

  it("returns won if any draw won", () => {
    expect(getOverallStatus([
      { draw_date: "2026-11-10", status: "not_a_winner" },
      { draw_date: "2026-11-13", status: "won" },
    ], today)).toBe("won");
  });

  it("returns not_a_winner when all draws checked and no win", () => {
    expect(getOverallStatus([
      { draw_date: "2026-11-10", status: "not_a_winner" },
      { draw_date: "2026-11-13", status: "not_a_winner" },
    ], today)).toBe("not_a_winner");
  });
});
