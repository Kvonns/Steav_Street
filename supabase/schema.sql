-- ============================================================================
-- Steav Street — Supabase Global Leaderboard Setup (v1 + idempotent v2 upgrade)
-- ============================================================================
-- Paste and run this whole script once in your Supabase Dashboard:
--   Project -> SQL Editor -> New Query -> Paste -> Run
--
-- Safe to re-run on an existing v1 leaderboard_scores table!
--
-- Then copy your Project URL and Publishable/anon key from:
--   Project -> Settings -> API
-- into:
--   src/supabase_config.js
-- ============================================================================

create table if not exists public.leaderboard_scores (
  id uuid primary key default gen_random_uuid(),
  player_name text not null,
  score integer not null,
  max_combo integer not null default 0,
  coins integer not null default 0,
  distance_km numeric(6, 1) not null default 0,
  character text not null default 'monk',
  created_at timestamptz not null default now(),

  -- Basic server-side validation / anti-junk guards
  constraint leaderboard_name_len check (char_length(btrim(player_name)) between 1 and 16),
  constraint leaderboard_score_range check (score between 1 and 50000),
  constraint leaderboard_combo_range check (max_combo between 0 and 100),
  constraint leaderboard_coins_range check (coins between 0 and 5000),
  constraint leaderboard_dist_range check (distance_km between 0 and 250),
  constraint leaderboard_char_valid check (character in ('monk', 'stray_dog', 'steav'))
);

-- Fast top-scores index (highest score first, oldest tie wins)
create index if not exists idx_leaderboard_scores_rank
  on public.leaderboard_scores (score desc, created_at asc);

-- Explicitly grant table access to anon & authenticated roles
-- (RLS policies below still strictly limit what each role can do!)
grant usage on schema public to anon, authenticated;
grant select, insert on table public.leaderboard_scores to anon, authenticated;
revoke update, delete on table public.leaderboard_scores from anon, authenticated;

-- Enable Row Level Security (RLS)
alter table public.leaderboard_scores enable row level security;

-- Drop old policies if re-running this script
drop policy if exists "Public can read leaderboard" on public.leaderboard_scores;
drop policy if exists "Public can submit valid scores" on public.leaderboard_scores;

-- Allow anyone to read the leaderboard
create policy "Public can read leaderboard"
  on public.leaderboard_scores
  for select
  to anon, authenticated
  using (true);

-- Allow anyone to insert a new score (validated by the CHECK constraints above)
-- Note: No UPDATE or DELETE policies are created, so scores cannot be edited or wiped publicly.
create policy "Public can submit valid scores"
  on public.leaderboard_scores
  for insert
  to anon, authenticated
  with check (true);

-- ============================================================================
-- Idempotent v2 Migration (safe to run on existing v1 databases)
-- ============================================================================
alter table public.leaderboard_scores
  add column if not exists player_id text;

alter table public.leaderboard_scores
  add column if not exists distance_rows integer not null default 0;

-- Raise score validation ceiling for V4 scoring bonuses (1..50000)
alter table public.leaderboard_scores
  drop constraint if exists leaderboard_score_range;

alter table public.leaderboard_scores
  add constraint leaderboard_score_range check (score between 1 and 50000);

-- Fast per-player best-score lookup index
create index if not exists idx_leaderboard_scores_player_best
  on public.leaderboard_scores (player_id, score desc)
  where player_id is not null;

-- Ask PostgREST to reload the schema cache immediately (Supabase)
notify pgrst, 'reload schema';
