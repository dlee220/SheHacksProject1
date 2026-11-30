-- Run once in Supabase (SQL Editor -> New query -> Run) before deploying the Optaway UI.
-- Safe to re-run.

-- What the user wants to do with each account, and whether to watch it on the Radar.
alter table public.accounts
  add column if not exists decision text not null default 'keep'
    check (decision in ('keep', 'later', 'delete')),
  add column if not exists monitored boolean not null default true;

-- Radar alerts the user has marked as reviewed. Alerts themselves are computed, not stored;
-- alert_key identifies one (e.g. "breach:sephora.com.au:Sephora").
create table if not exists public.alert_reviews (
  user_id     uuid not null references auth.users(id) on delete cascade,
  alert_key   text not null check (length(alert_key) between 3 and 300),
  reviewed_at timestamptz not null default now(),
  primary key (user_id, alert_key)
);
alter table public.alert_reviews enable row level security;
drop policy if exists "own reviews" on public.alert_reviews;
create policy "own reviews" on public.alert_reviews for select using (auth.uid() = user_id);
revoke all on public.alert_reviews from anon, authenticated;
grant select on public.alert_reviews to authenticated;
grant all on public.alert_reviews to service_role;
