-- The World Word — initial schema
-- Issue #N costs N whole dollars (N USD, or N CAD for Canadian visitors).
-- `amount` columns are in major units (dollars), not cents.

-- ---------------------------------------------------------------------------
-- issues: every published word. id = issue number.
-- ---------------------------------------------------------------------------
create table public.issues (
  id            integer primary key check (id >= 1),
  word          text        not null check (word ~ '^[A-Za-z]{2,24}$'),
  signature     text        not null check (char_length(signature) between 1 and 40),
  link          text                 check (link is null or char_length(link) <= 2048),
  currency      text        not null check (currency in ('USD', 'CAD')),
  amount        integer     not null check (amount = id),
  country       text        not null check (country ~ '^[A-Z]{2}$'),
  published_at  timestamptz not null default now(),
  hidden        boolean     not null default false,
  link_hidden   boolean     not null default false
);

create index issues_published_at_idx on public.issues (published_at desc);

-- ---------------------------------------------------------------------------
-- applications: purchase attempts and the payment queue.
-- ---------------------------------------------------------------------------
create table public.applications (
  id                 uuid        primary key default gen_random_uuid(),
  issue_number       integer              check (issue_number >= 1),  -- set when claimed
  word               text        not null check (word ~ '^[A-Za-z]{2,24}$'),
  signature          text        not null check (char_length(signature) between 1 and 40),
  link               text                 check (link is null or char_length(link) <= 2048),
  currency           text        not null check (currency in ('USD', 'CAD')),
  amount             integer              check (amount >= 1),        -- locked when claimed
  country            text        not null check (country ~ '^[A-Z]{2}$'),
  ip_hash            text,                                            -- for the per-IP limit (Phase 4)
  status             text        not null default 'queued'
                       check (status in ('queued', 'paying', 'paid', 'expired', 'cancelled', 'refunded')),
  stripe_session_id  text        unique,
  created_at         timestamptz not null default now(),
  expires_at         timestamptz,
  constraint paying_has_claim check (
    status <> 'paying' or (issue_number is not null and amount is not null and expires_at is not null)
  )
);

-- Only one application may be paying at any moment.
create unique index applications_one_paying_idx
  on public.applications ((true))
  where status = 'paying';

-- Queue order and per-IP lookups.
create index applications_queue_idx on public.applications (created_at) where status = 'queued';
create index applications_ip_active_idx on public.applications (ip_hash) where status in ('queued', 'paying');

-- ---------------------------------------------------------------------------
-- claim_next_issue(application_id, ttl)
-- Atomically hands the payment slot to one queued application:
--   * expires any 'paying' application whose time ran out,
--   * if nobody else is paying, marks this one 'paying', locks the issue
--     number and price (#N = N), and sets expires_at = now() + ttl.
-- Returns one row (issue_number, amount) on success, no rows if the slot is
-- busy or the application is not queued.
-- ---------------------------------------------------------------------------
create or replace function public.claim_next_issue(
  p_application_id uuid,
  p_ttl interval default interval '3 minutes'
)
returns table (issue_number integer, amount integer)
language plpgsql
set search_path = public
as $$
declare
  v_next integer;
begin
  -- Serialize all claims so two callers never get the same slot.
  perform pg_advisory_xact_lock(hashtext('the-world-word:claim_next_issue'));

  update public.applications a
     set status = 'expired'
   where a.status = 'paying'
     and a.expires_at < now();

  if exists (select 1 from public.applications a where a.status = 'paying') then
    return;
  end if;

  select coalesce(max(i.id), 0) + 1 into v_next from public.issues i;

  return query
  update public.applications a
     set status       = 'paying',
         issue_number = v_next,
         amount       = v_next,
         expires_at   = now() + p_ttl
   where a.id = p_application_id
     and a.status = 'queued'
  returning a.issue_number, a.amount;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- The app talks to the database with the service role key, which bypasses
-- RLS. These rules lock down the public anon/authenticated roles.
-- ---------------------------------------------------------------------------
alter table public.issues       enable row level security;
alter table public.applications enable row level security;

create policy "Public can read visible issues"
  on public.issues
  for select
  to anon, authenticated
  using (hidden = false);

-- applications: no policies, so the public roles can read or write nothing.

-- Functions are executable by PUBLIC by default; restrict to the service role.
revoke all on function public.claim_next_issue(uuid, interval) from public, anon, authenticated;
grant execute on function public.claim_next_issue(uuid, interval) to service_role;
