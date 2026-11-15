// ── PA Lottery Game Configuration ────────────────────────────────────────────
// Adding a new game = add one entry to this array.
// Prize tiers are ordered best → worst; match=0,bonusMatch=true means bonus-only match.

import type { LotteryGame } from "./lottery-types";

export const NFL_TEAMS = [
  "ARI","ATL","BAL","BUF","CAR","CHI","CIN","CLE",
  "DAL","DEN","DET","GB","HOU","IND","JAX","KC",
  "LAC","LAR","LV","MIA","MIN","NE","NO","NYG",
  "NYJ","PHI","PIT","SEA","SF","TB","TEN","WSH",
] as const;

export const LOTTERY_GAMES: LotteryGame[] = [
  // ── Powerball ─────────────────────────────────────────────────────────────
  {
    id: "powerball",
    name: "Powerball",
    shortName: "PB",
    pickCount: 5,
    numberMin: 1,
    numberMax: 69,
    bonusCount: 1,
    bonusMin: 1,
    bonusMax: 26,
    bonusName: "Powerball",
    multiplierName: "Power Play",
    multiplierCost: 1,
    multiplierValues: [2, 3, 4, 5, 10],
    drawDays: ["Monday", "Wednesday", "Saturday"],
    drawTimeEt: "10:59 PM",
    pricePerDraw: 2,
    color: "#e63946",
    textColor: "#fff",
    resultSource: "powerball",
    prizeTiers: [
      { match: 5, bonusMatch: true,  name: "Jackpot",       amount: 0,       pariMutuel: true,  powerPlayMultiplied: false },
      { match: 5, bonusMatch: false, name: "$1,000,000",    amount: 1000000, pariMutuel: false, powerPlayMultiplied: true },
      { match: 4, bonusMatch: true,  name: "$50,000",       amount: 50000,   pariMutuel: false, powerPlayMultiplied: true },
      { match: 4, bonusMatch: false, name: "$100",          amount: 100,     pariMutuel: false, powerPlayMultiplied: true },
      { match: 3, bonusMatch: true,  name: "$100",          amount: 100,     pariMutuel: false, powerPlayMultiplied: true },
      { match: 3, bonusMatch: false, name: "$7",            amount: 7,       pariMutuel: false, powerPlayMultiplied: true },
      { match: 2, bonusMatch: true,  name: "$7",            amount: 7,       pariMutuel: false, powerPlayMultiplied: true },
      { match: 1, bonusMatch: true,  name: "$4",            amount: 4,       pariMutuel: false, powerPlayMultiplied: true },
      { match: 0, bonusMatch: true,  name: "$4",            amount: 4,       pariMutuel: false, powerPlayMultiplied: true },
    ],
  },

  // ── Mega Millions ─────────────────────────────────────────────────────────
  {
    id: "mega-millions",
    name: "Mega Millions",
    shortName: "MM",
    pickCount: 5,
    numberMin: 1,
    numberMax: 70,
    bonusCount: 1,
    bonusMin: 1,
    bonusMax: 25,
    bonusName: "Mega Ball",
    multiplierName: "Megaplier",
    multiplierCost: 1,
    multiplierValues: [2, 3, 4, 5],
    drawDays: ["Tuesday", "Friday"],
    drawTimeEt: "11:00 PM",
    pricePerDraw: 2,
    color: "#1565c0",
    textColor: "#fff",
    resultSource: "megamillions",
    prizeTiers: [
      { match: 5, bonusMatch: true,  name: "Jackpot",    amount: 0,       pariMutuel: true,  powerPlayMultiplied: false },
      { match: 5, bonusMatch: false, name: "$1,000,000", amount: 1000000, pariMutuel: false, powerPlayMultiplied: true },
      { match: 4, bonusMatch: true,  name: "$10,000",    amount: 10000,   pariMutuel: false, powerPlayMultiplied: true },
      { match: 4, bonusMatch: false, name: "$500",       amount: 500,     pariMutuel: false, powerPlayMultiplied: true },
      { match: 3, bonusMatch: true,  name: "$200",       amount: 200,     pariMutuel: false, powerPlayMultiplied: true },
      { match: 3, bonusMatch: false, name: "$10",        amount: 10,      pariMutuel: false, powerPlayMultiplied: true },
      { match: 2, bonusMatch: true,  name: "$10",        amount: 10,      pariMutuel: false, powerPlayMultiplied: true },
      { match: 1, bonusMatch: true,  name: "$4",         amount: 4,       pariMutuel: false, powerPlayMultiplied: true },
      { match: 0, bonusMatch: true,  name: "$2",         amount: 2,       pariMutuel: false, powerPlayMultiplied: true },
    ],
  },

  // ── PA Cash 5 ─────────────────────────────────────────────────────────────
  {
    id: "cash5",
    name: "Cash 5",
    shortName: "C5",
    pickCount: 5,
    numberMin: 1,
    numberMax: 43,
    bonusCount: 0,
    drawDays: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
    drawTimeEt: "7:05 PM",
    pricePerDraw: 1,
    color: "#2e7d32",
    textColor: "#fff",
    resultSource: "palottery",
    paGameCode: "cash-5",
    prizeTiers: [
      { match: 5, bonusMatch: false, name: "Jackpot",  amount: 0,  pariMutuel: true,  powerPlayMultiplied: false },
      { match: 4, bonusMatch: false, name: "$20",      amount: 20, pariMutuel: false, powerPlayMultiplied: false },
      { match: 3, bonusMatch: false, name: "$1",       amount: 1,  pariMutuel: false, powerPlayMultiplied: false },
    ],
  },

  // ── PA Match 6 Lotto ──────────────────────────────────────────────────────
  {
    id: "match6",
    name: "Match 6 Lotto",
    shortName: "M6",
    pickCount: 6,
    numberMin: 1,
    numberMax: 49,
    bonusCount: 0,
    drawDays: ["Monday","Wednesday","Saturday"],
    drawTimeEt: "7:05 PM",
    pricePerDraw: 2,
    color: "#6a1b9a",
    textColor: "#fff",
    resultSource: "palottery",
    paGameCode: "match-6-lotto",
    prizeTiers: [
      { match: 6, bonusMatch: false, name: "Jackpot", amount: 0,    pariMutuel: true,  powerPlayMultiplied: false },
      { match: 5, bonusMatch: false, name: "$500",    amount: 500,  pariMutuel: false, powerPlayMultiplied: false },
      { match: 4, bonusMatch: false, name: "$20",     amount: 20,   pariMutuel: false, powerPlayMultiplied: false },
      { match: 3, bonusMatch: false, name: "$2",      amount: 2,    pariMutuel: false, powerPlayMultiplied: false },
    ],
  },

  // ── Cash4Life ─────────────────────────────────────────────────────────────
  {
    id: "cash4life",
    name: "Cash4Life",
    shortName: "C4L",
    pickCount: 5,
    numberMin: 1,
    numberMax: 60,
    bonusCount: 1,
    bonusMin: 1,
    bonusMax: 4,
    bonusName: "Cash Ball",
    drawDays: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
    drawTimeEt: "9:00 PM",
    pricePerDraw: 2,
    color: "#f9a825",
    textColor: "#000",
    resultSource: "cash4life",
    paGameCode: "cash4life",
    prizeTiers: [
      { match: 5, bonusMatch: true,  name: "$1,000/day for life",  amount: 0,    pariMutuel: false, powerPlayMultiplied: false, lifeAnnuity: true },
      { match: 5, bonusMatch: false, name: "$1,000/wk for life",   amount: 0,    pariMutuel: false, powerPlayMultiplied: false, lifeAnnuity: true },
      { match: 4, bonusMatch: true,  name: "$2,500",               amount: 2500, pariMutuel: false, powerPlayMultiplied: false },
      { match: 4, bonusMatch: false, name: "$500",                 amount: 500,  pariMutuel: false, powerPlayMultiplied: false },
      { match: 3, bonusMatch: true,  name: "$100",                 amount: 100,  pariMutuel: false, powerPlayMultiplied: false },
      { match: 3, bonusMatch: false, name: "$25",                  amount: 25,   pariMutuel: false, powerPlayMultiplied: false },
      { match: 2, bonusMatch: true,  name: "$10",                  amount: 10,   pariMutuel: false, powerPlayMultiplied: false },
      { match: 1, bonusMatch: true,  name: "$4",                   amount: 4,    pariMutuel: false, powerPlayMultiplied: false },
      { match: 0, bonusMatch: true,  name: "$2",                   amount: 2,    pariMutuel: false, powerPlayMultiplied: false },
    ],
  },

  // ── PA Treasure Hunt ──────────────────────────────────────────────────────
  {
    id: "treasure-hunt",
    name: "Treasure Hunt",
    shortName: "TH",
    pickCount: 5,
    numberMin: 1,
    numberMax: 30,
    bonusCount: 0,
    drawDays: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
    drawTimeEt: "7:05 PM",
    pricePerDraw: 1,
    color: "#0097a7",
    textColor: "#fff",
    resultSource: "palottery",
    paGameCode: "treasure-hunt",
    prizeTiers: [
      { match: 5, bonusMatch: false, name: "Jackpot", amount: 0,  pariMutuel: true,  powerPlayMultiplied: false },
      { match: 4, bonusMatch: false, name: "$20",     amount: 20, pariMutuel: false, powerPlayMultiplied: false },
      { match: 3, bonusMatch: false, name: "$5",      amount: 5,  pariMutuel: false, powerPlayMultiplied: false },
      { match: 2, bonusMatch: false, name: "$1",      amount: 1,  pariMutuel: false, powerPlayMultiplied: false },
    ],
  },

  // ── PA Pick 2 ─────────────────────────────────────────────────────────────
  {
    id: "pick2",
    name: "Pick 2",
    shortName: "P2",
    pickCount: 2,
    numberMin: 0,
    numberMax: 9,
    bonusCount: 0,
    wildBall: true,
    drawDays: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
    drawTimeEt: "6:59 PM",
    multipleDrawsPerDay: true,
    midnightDrawTimeEt: "1:35 PM",
    pricePerDraw: 1,
    color: "#455a64",
    textColor: "#fff",
    resultSource: "palottery",
    paGameCode: "pick-2",
    prizeTiers: [
      { match: 2, bonusMatch: false, name: "$50 (Straight)",  amount: 50,  pariMutuel: false, powerPlayMultiplied: false },
      { match: 2, bonusMatch: false, name: "$25 (Box)",       amount: 25,  pariMutuel: false, powerPlayMultiplied: false },
    ],
  },

  // ── PA Pick 3 ─────────────────────────────────────────────────────────────
  {
    id: "pick3",
    name: "Pick 3",
    shortName: "P3",
    pickCount: 3,
    numberMin: 0,
    numberMax: 9,
    bonusCount: 0,
    wildBall: true,
    drawDays: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
    drawTimeEt: "6:59 PM",
    multipleDrawsPerDay: true,
    midnightDrawTimeEt: "1:35 PM",
    pricePerDraw: 1,
    color: "#37474f",
    textColor: "#fff",
    resultSource: "palottery",
    paGameCode: "pick-3",
    prizeTiers: [
      { match: 3, bonusMatch: false, name: "$500 (Straight)", amount: 500, pariMutuel: false, powerPlayMultiplied: false },
      { match: 3, bonusMatch: false, name: "$80 (Box 3-way)", amount: 80,  pariMutuel: false, powerPlayMultiplied: false },
      { match: 3, bonusMatch: false, name: "$40 (Box 6-way)", amount: 40,  pariMutuel: false, powerPlayMultiplied: false },
    ],
  },

  // ── PA Pick 4 ─────────────────────────────────────────────────────────────
  {
    id: "pick4",
    name: "Pick 4",
    shortName: "P4",
    pickCount: 4,
    numberMin: 0,
    numberMax: 9,
    bonusCount: 0,
    wildBall: true,
    drawDays: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
    drawTimeEt: "6:59 PM",
    multipleDrawsPerDay: true,
    midnightDrawTimeEt: "1:35 PM",
    pricePerDraw: 1,
    color: "#263238",
    textColor: "#fff",
    resultSource: "palottery",
    paGameCode: "pick-4",
    prizeTiers: [
      { match: 4, bonusMatch: false, name: "$5,000 (Straight)", amount: 5000, pariMutuel: false, powerPlayMultiplied: false },
      { match: 4, bonusMatch: false, name: "$200 (Box 4-way)",  amount: 200,  pariMutuel: false, powerPlayMultiplied: false },
      { match: 4, bonusMatch: false, name: "$100 (Box 6-way)",  amount: 100,  pariMutuel: false, powerPlayMultiplied: false },
      { match: 4, bonusMatch: false, name: "$50 (Box 12-way)",  amount: 50,   pariMutuel: false, powerPlayMultiplied: false },
      { match: 4, bonusMatch: false, name: "$25 (Box 24-way)",  amount: 25,   pariMutuel: false, powerPlayMultiplied: false },
    ],
  },

  // ── PA Pick 5 ─────────────────────────────────────────────────────────────
  {
    id: "pick5",
    name: "Pick 5",
    shortName: "P5",
    pickCount: 5,
    numberMin: 0,
    numberMax: 9,
    bonusCount: 0,
    wildBall: true,
    drawDays: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
    drawTimeEt: "6:59 PM",
    pricePerDraw: 1,
    color: "#1a237e",
    textColor: "#fff",
    resultSource: "palottery",
    paGameCode: "pick-5",
    prizeTiers: [
      { match: 5, bonusMatch: false, name: "$50,000 (Straight)",  amount: 50000, pariMutuel: false, powerPlayMultiplied: false },
      { match: 5, bonusMatch: false, name: "$1,000 (Box 5-way)",  amount: 1000,  pariMutuel: false, powerPlayMultiplied: false },
      { match: 5, bonusMatch: false, name: "$500 (Box 10-way)",   amount: 500,   pariMutuel: false, powerPlayMultiplied: false },
      { match: 5, bonusMatch: false, name: "$100 (Box 20-way)",   amount: 100,   pariMutuel: false, powerPlayMultiplied: false },
    ],
  },

  // ── Powerball Xs & Os ─────────────────────────────────────────────────────
  // Pick 8 NFL team abbreviations. Win if 4+ match the drawn 8 teams.
  {
    id: "powerball-xo",
    name: "Powerball Xs & Os",
    shortName: "XO",
    pickCount: 8,
    numberMin: 0,
    numberMax: 31,   // 32 NFL teams (0-indexed position in NFL_TEAMS array)
    bonusCount: 0,
    xsAndOs: true,
    xsAndOsTeamCount: 8,
    drawDays: ["Monday", "Wednesday", "Saturday"],
    drawTimeEt: "10:59 PM",
    pricePerDraw: 2,
    color: "#b71c1c",
    textColor: "#fff",
    resultSource: "powerball",
    prizeTiers: [
      { match: 8, bonusMatch: false, name: "Jackpot", amount: 0,      pariMutuel: true,  powerPlayMultiplied: false },
      { match: 7, bonusMatch: false, name: "$20,000", amount: 20000,  pariMutuel: false, powerPlayMultiplied: false },
      { match: 6, bonusMatch: false, name: "$500",    amount: 500,    pariMutuel: false, powerPlayMultiplied: false },
      { match: 5, bonusMatch: false, name: "$40",     amount: 40,     pariMutuel: false, powerPlayMultiplied: false },
      { match: 4, bonusMatch: false, name: "$7",      amount: 7,      pariMutuel: false, powerPlayMultiplied: false },
    ],
  },
];

export const GAME_MAP = new Map<string, LotteryGame>(
  LOTTERY_GAMES.map((g) => [g.id, g])
);

export function getGame(id: string): LotteryGame | undefined {
  return GAME_MAP.get(id);
}
