-- ── Lottery Ticket Tracker — Supabase Schema ──────────────────────────────────
-- Run this in the Supabase SQL Editor (or psql) to set up all tables,
-- indexes, RLS policies, and the private Storage bucket.

-- ── 1. lottery_tickets ────────────────────────────────────────────────────────
create table if not exists public.lottery_tickets (
  id              uuid primary key default gen_random_uuid(),
  game_id         text not null,
  numbers         integer[] not null default '{}',
  bonus_number    integer,
  xs_teams        text[],
  multiplier      boolean not null default false,
  multiplier_value integer,
  quick_pick      boolean not null default false,
  price           numeric(6,2),
  purchase_date   date,
  serial          text,
  photo_url       text,                -- Storage object path (private bucket)
  draw_dates      date[] not null default '{}',
  notes           text,
  created_at      timestamptz not null default now()
);

-- ── 2. lottery_draw_results ───────────────────────────────────────────────────
create table if not exists public.lottery_draw_results (
  id              uuid primary key default gen_random_uuid(),
  game_id         text not null,
  draw_date       date not null,
  numbers         integer[] not null default '{}',
  bonus_number    integer,
  multiplier_value integer,
  jackpot_amount  bigint,
  jackpot_winners integer,
  fetched_at      timestamptz not null default now(),
  source          text,
  unique (game_id, draw_date)
);

-- ── 3. lottery_ticket_checks ──────────────────────────────────────────────────
create table if not exists public.lottery_ticket_checks (
  id                uuid primary key default gen_random_uuid(),
  ticket_id         uuid not null references public.lottery_tickets(id) on delete cascade,
  draw_date         date not null,
  result_id         uuid references public.lottery_draw_results(id),
  matched_numbers   integer[] not null default '{}',
  matched_bonus     boolean not null default false,
  prize_tier        text,
  base_prize        numeric(12,2) not null default 0,
  multiplier_applied integer,
  final_prize       numeric(12,2) not null default 0,
  status            text not null default 'pending'  -- pending | won | not_a_winner
                    check (status in ('pending','won','not_a_winner')),
  checked_at        timestamptz
);

-- Indexes for common queries
create index if not exists idx_ticket_checks_ticket_id on public.lottery_ticket_checks(ticket_id);
create index if not exists idx_ticket_checks_status    on public.lottery_ticket_checks(status);
create index if not exists idx_ticket_checks_draw_date on public.lottery_ticket_checks(draw_date);
create index if not exists idx_draw_results_game_date  on public.lottery_draw_results(game_id, draw_date);
create index if not exists idx_tickets_created_at      on public.lottery_tickets(created_at desc);

-- ── 4. Row Level Security ─────────────────────────────────────────────────────
-- These tables are personal; we lock them down entirely for anon/authenticated
-- roles and rely on the service role key (server-only) for all writes/reads.

alter table public.lottery_tickets         enable row level security;
alter table public.lottery_draw_results    enable row level security;
alter table public.lottery_ticket_checks   enable row level security;

-- Drop default policies if they exist (safe to re-run)
drop policy if exists "deny_anon_tickets"        on public.lottery_tickets;
drop policy if exists "deny_anon_results"        on public.lottery_draw_results;
drop policy if exists "deny_anon_checks"         on public.lottery_ticket_checks;

-- Deny everything for anon + authenticated; service_role bypasses RLS
create policy "deny_anon_tickets"
  on public.lottery_tickets
  for all
  to anon, authenticated
  using (false);

create policy "deny_anon_results"
  on public.lottery_draw_results
  for all
  to anon, authenticated
  using (false);

create policy "deny_anon_checks"
  on public.lottery_ticket_checks
  for all
  to anon, authenticated
  using (false);

-- ── 5. Storage bucket ─────────────────────────────────────────────────────────
-- Run these via the Supabase Storage UI or the management API.
-- The SQL below uses the storage.buckets insert (works in SQL Editor).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lottery-tickets',
  'lottery-tickets',
  false,                          -- private bucket (signed URLs required)
  10485760,                       -- 10 MB per file
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do nothing;

-- Deny all public access to the bucket
drop policy if exists "deny_public_lottery_tickets" on storage.objects;
create policy "deny_public_lottery_tickets"
  on storage.objects
  for all
  to anon, authenticated
  using (bucket_id = 'lottery-tickets' and false);

-- Service role has full access (bypasses RLS) — no extra policy needed.
