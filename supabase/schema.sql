-- Optaway prototype schema. Run in Supabase: SQL Editor -> New query -> Run.
-- All writes from the server use the service role key (bypasses RLS).
-- Users can only read their own rows.

create extension if not exists pgcrypto;

-- Profile: the name is used to spot "Hi <name>" greetings (name-PII detection).
create table public.profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  full_name  text,
  created_at timestamptz not null default now()
);

-- Every email address a user has proven they own.
--   verified_via: 'signup' (magic-link sign-in), 'google' (Gmail OAuth), 'code' (6-digit code)
--   scan_enabled: true for Gmail mailboxes (scanned once per "Connect Gmail", never stored access)
create table public.mailboxes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  email         text not null,
  verified_via  text check (verified_via in ('signup','google','code')),
  verified_at   timestamptz,
  scan_enabled  boolean not null default false,
  last_scan_at  timestamptz,
  last_breach_check_at timestamptz,
  created_at    timestamptz not null default now(),
  unique (user_id, email)
);

-- Secrets live in their own table with RLS on and NO policies,
-- so only the service role can ever read them. Gmail tokens are NOT stored anywhere:
-- access is one-time (see lib/gmail-access.ts). This only holds email verification codes.
create table public.mailbox_secrets (
  mailbox_id        uuid primary key references public.mailboxes(id) on delete cascade,
  verify_code_hash  text,
  verify_expires_at timestamptz,
  verify_attempts   int not null default 0
);

-- One row per company found in a mailbox.
create table public.accounts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  mailbox_id   uuid not null references public.mailboxes(id) on delete cascade,
  domain       text not null,
  company_name text not null,
  status       text not null check (status in ('confirmed','potential','not_mine')),
  user_confirmed boolean not null default false,
  signals      text[] not null default '{}',
  email_count  int not null default 0,
  first_seen   timestamptz,
  last_seen    timestamptz,
  risk_score   int not null default 0,
  risk_level   text not null default 'low' check (risk_level in ('low','medium','high')),
  decision     text not null default 'keep' check (decision in ('keep','later','delete')),
  monitored    boolean not null default true,   -- show on the Radar
  updated_at   timestamptz not null default now(),
  unique (mailbox_id, domain)
);

-- What personal info each company holds, and how we know.
create table public.pii_findings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  type       text not null check (type in ('name','address','dob','phone','payment')),
  source     text not null check (source in ('email','policy')),
  evidence   text not null,          -- a short label, never the email body
  seen_at    timestamptz,
  unique (account_id, type, source)
);

-- Shared cache of privacy-policy analyses (one per company, reused across users).
create table public.policies (
  domain       text primary key,
  url          text,
  content_hash text,
  analysis     jsonb,
  fetched_at   timestamptz
);

-- Breaches a verified address appeared in (from HIBP).
create table public.mailbox_breaches (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  mailbox_id    uuid not null references public.mailboxes(id) on delete cascade,
  breach_name   text not null,
  title         text not null,
  domain        text,
  breach_date   date,
  data_classes  text[] not null default '{}',
  is_verified   boolean,
  found_at      timestamptz not null default now(),
  unique (mailbox_id, breach_name)
);

create table public.deletion_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  account_id  uuid not null references public.accounts(id) on delete cascade,
  method      text not null check (method in ('self_serve','email','form')),
  status      text not null default 'not_started'
              check (status in ('not_started','requested','confirmed_deleted','no_response')),
  sent_at     timestamptz,
  follow_up_at timestamptz,
  notes       text,
  created_at  timestamptz not null default now()
);

-- Radar alerts the user has marked as reviewed (alerts are computed, not stored).
create table public.alert_reviews (
  user_id     uuid not null references auth.users(id) on delete cascade,
  alert_key   text not null check (length(alert_key) between 3 and 300),
  reviewed_at timestamptz not null default now(),
  primary key (user_id, alert_key)
);

-- Row-level security
alter table public.profiles          enable row level security;
alter table public.mailboxes         enable row level security;
alter table public.mailbox_secrets   enable row level security;  -- no policies on purpose
alter table public.accounts          enable row level security;
alter table public.pii_findings      enable row level security;
alter table public.policies          enable row level security;
alter table public.mailbox_breaches  enable row level security;
alter table public.deletion_requests enable row level security;
alter table public.alert_reviews     enable row level security;

create policy "own profile"   on public.profiles          for select using (auth.uid() = user_id);
create policy "own mailboxes" on public.mailboxes         for select using (auth.uid() = user_id);
create policy "own accounts"  on public.accounts          for select using (auth.uid() = user_id);
create policy "own pii"       on public.pii_findings      for select using (auth.uid() = user_id);
create policy "own breaches"  on public.mailbox_breaches  for select using (auth.uid() = user_id);
create policy "own requests"  on public.deletion_requests for select using (auth.uid() = user_id);
create policy "own reviews"   on public.alert_reviews     for select using (auth.uid() = user_id);
create policy "policies are public" on public.policies   for select to authenticated using (true);

-- Table privileges, set explicitly so this works whether or not the project was created
-- with "Grant API access to new tables automatically". RLS still applies on top.
--  - anon (signed out): nothing.
--  - authenticated (signed in): read only; all writes go through the server.
--  - service_role (server only): full access. mailbox_secrets is reachable ONLY this way.
revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.mailboxes, public.accounts, public.pii_findings,
  public.policies, public.mailbox_breaches, public.deletion_requests, public.alert_reviews to authenticated;
grant all on all tables in schema public to service_role;

-- When someone signs up with a magic link, their sign-in email is already verified:
-- create their profile and register it as their first mailbox.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, full_name)
  values (new.id, new.raw_user_meta_data->>'full_name');

  insert into public.mailboxes (user_id, email, verified_via, verified_at)
  values (new.id, lower(new.email), 'signup', now())
  on conflict (user_id, email) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
