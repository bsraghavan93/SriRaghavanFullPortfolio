// ── Lottery Tracker — shared types ───────────────────────────────────────────

export interface PrizeTier {
  match: number;         // regular numbers matched
  bonusMatch: boolean;   // bonus ball required?
  name: string;          // display label: "Jackpot", "$1,000,000", etc.
  amount: number;        // 0 = pari-mutuel / annuity / jackpot (use `name`)
  pariMutuel: boolean;
  powerPlayMultiplied: boolean;
  lifeAnnuity?: boolean; // Cash4Life top prizes
}

export interface LotteryGame {
  id: string;
  name: string;
  shortName: string;
  // Main draw
  pickCount: number;
  numberMin: number;
  numberMax: number;
  // Bonus ball (Powerball, Mega Ball, Cash Ball…)
  bonusCount: number;
  bonusMin?: number;
  bonusMax?: number;
  bonusName?: string;
  // Optional multiplier (Power Play, Megaplier)
  multiplierName?: string;
  multiplierCost?: number;    // extra $ per draw
  multiplierValues?: number[]; // possible values e.g. [2,3,4,5,10]
  // Powerball Xs & Os — special game using NFL team abbreviations
  xsAndOs?: boolean;
  xsAndOsTeamCount?: number;  // 8 teams picked from full NFL list
  // Wild Ball (Pick 2–5 add-on)
  wildBall?: boolean;
  // Schedule
  drawDays: string[];          // ['Monday','Wednesday','Saturday']
  drawTimeEt: string;          // '10:59 PM'
  multipleDrawsPerDay?: boolean;
  midnightDrawTimeEt?: string;
  // Pricing
  pricePerDraw: number;
  // Prize tiers ordered from best to worst
  prizeTiers: PrizeTier[];
  // Colors for the UI
  color: string;    // primary brand color
  textColor?: string;
  // Result source hint
  resultSource: 'powerball' | 'megamillions' | 'palottery' | 'cash4life';
  paGameCode?: string;  // PA Lottery internal game code / slug for API
}

// ── DB row shapes ─────────────────────────────────────────────────────────────

export type TicketStatus = 'pending_draw' | 'pending_check' | 'won' | 'not_a_winner';

export interface LotteryTicket {
  id: string;
  game_id: string;
  numbers: number[];
  bonus_number: number | null;
  xs_teams: string[] | null;    // Powerball Xs & Os
  multiplier: boolean;
  multiplier_value: number | null;
  quick_pick: boolean;
  price: number | null;
  purchase_date: string | null;
  serial: string | null;
  photo_url: string | null;
  draw_dates: string[];         // ISO date strings
  notes: string | null;
  created_at: string;
  // Joined
  checks?: LotteryTicketCheck[];
}

export interface LotteryDrawResult {
  id: string;
  game_id: string;
  draw_date: string;
  numbers: number[];
  bonus_number: number | null;
  multiplier_value: number | null;
  jackpot_amount: number | null;
  jackpot_winners: number | null;
  fetched_at: string;
  source: string | null;
}

export interface LotteryTicketCheck {
  id: string;
  ticket_id: string;
  draw_date: string;
  result_id: string | null;
  matched_numbers: number[];
  matched_bonus: boolean;
  prize_tier: string | null;
  base_prize: number;
  multiplier_applied: number | null;
  final_prize: number;
  status: TicketStatus | 'pending';
  checked_at: string | null;
}

// ── OCR extraction shape ──────────────────────────────────────────────────────

export interface OcrExtraction {
  game: string | null;
  numbers: number[];
  bonusNumber: number | null;
  xsTeams: string[] | null;
  multiplier: boolean;
  multiplierValue: number | null;
  numDraws: number;
  drawDates: string[];          // ISO dates
  quickPick: boolean;
  price: number | null;
  purchaseDate: string | null;
  serial: string | null;
  confidence: 'high' | 'medium' | 'low';
  notes: string | null;
}
