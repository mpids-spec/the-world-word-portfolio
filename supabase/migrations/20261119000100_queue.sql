-- The World Word — queue and payment (Phase 4)
--
-- One "slot" exists at a time. It is held either by
--   * an application with status 'paying' (has a Stripe Checkout, 3 minutes), or
--   * the head of the queue whose turn came (status 'queued' with
--     turn_expires_at set, 30 seconds to press Pay).
-- Every function that changes the slot takes the same advisory lock.

alter table public.applications
  add column turn_expires_at   timestamptz,                       -- set when it's this waiter's turn
  add column last_seen_at      timestamptz not null default now(), -- updated by status polling
  add column checkout_url      text,
  add column session_closed_at timestamptz;                       -- Stripe session expired by us

create index applications_unclosed_sessions_idx
  on public.applications (created_at)
  where status in ('expired', 'cancelled') and stripe_session_id is not null and session_closed_at is null;

-- ---------------------------------------------------------------------------
-- Internal: expire stale holders and hand the slot to the next waiter.
-- Caller must hold the queue lock.
-- ---------------------------------------------------------------------------
create or replace function public.tww_advance_locked(p_turn interval, p_stale interval)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_head uuid;
begin
  -- Payers whose 3 minutes ran out.
  update applications
     set status = 'expired'
   where status = 'paying'
     and expires_at < now();

  -- Waiters who missed their 30-second turn, or closed the page (stopped polling).
  update applications
     set status = 'expired'
   where status = 'queued'
     and (turn_expires_at < now() or last_seen_at < now() - p_stale);

  if exists (select 1 from applications where status = 'paying')
     or exists (select 1 from applications where status = 'queued' and turn_expires_at is not null) then
    return;
  end if;

  select a.id into v_head
    from applications a
   where a.status = 'queued'
   order by a.created_at, a.id
   limit 1;

  if v_head is not null then
    update applications set turn_expires_at = now() + p_turn where id = v_head;
  end if;
end;
$$;

create or replace function public.tww_lock_queue()
returns void
language sql
as $$ select pg_advisory_xact_lock(hashtext('the-world-word:queue')) $$;

-- ---------------------------------------------------------------------------
-- advance_queue(): run by status polling and the cleanup cron.
-- ---------------------------------------------------------------------------
create or replace function public.advance_queue(
  p_turn  interval default interval '30 seconds',
  p_stale interval default interval '20 seconds'
)
returns void
language plpgsql
set search_path = public
as $$
begin
  perform tww_lock_queue();
  perform tww_advance_locked(p_turn, p_stale);
end;
$$;

-- ---------------------------------------------------------------------------
-- enqueue_application(): insert a queued application, at most p_max_active
-- queued/paying applications per IP. Raises 'ip_limit' when over.
-- ---------------------------------------------------------------------------
create or replace function public.enqueue_application(
  p_word       text,
  p_signature  text,
  p_link       text,
  p_currency   text,
  p_country    text,
  p_ip_hash    text,
  p_max_active integer default 3
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('the-world-word:ip:' || p_ip_hash));

  if (select count(*) from applications
       where ip_hash = p_ip_hash and status in ('queued', 'paying')) >= p_max_active then
    raise exception 'ip_limit' using errcode = 'P0001';
  end if;

  insert into applications (word, signature, link, currency, country, ip_hash)
  values (p_word, p_signature, p_link, p_currency, p_country, p_ip_hash)
  returning id into v_id;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- claim_next_issue(): the turn holder presses Pay. Marks it 'paying', locks
-- issue number and price (#N = N), expires_at = now() + ttl.
-- Returns (issue_number, amount), or no rows if it is not this one's turn.
-- Replaces the Phase 2 version.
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
  perform tww_lock_queue();
  perform tww_advance_locked(interval '30 seconds', interval '20 seconds');

  if not exists (
    select 1 from applications a
     where a.id = p_application_id
       and a.status = 'queued'
       and a.turn_expires_at > now()
  ) then
    return;
  end if;

  select coalesce(max(i.id), 0) + 1 into v_next from issues i;

  return query
  update applications a
     set status          = 'paying',
         issue_number    = v_next,
         amount          = v_next,
         expires_at      = now() + p_ttl,
         turn_expires_at = null
   where a.id = p_application_id
  returning a.issue_number, a.amount;
end;
$$;

-- ---------------------------------------------------------------------------
-- complete_application(): called by the Stripe webhook after payment.
-- Returns:
--   'published'  issue inserted, application paid
--   'late'       issue already taken or someone else holds it → refund
--   'already'    already paid or refunded (webhook retry)
--   'mismatch'   session id does not belong to this application
--   'not_found'
-- ---------------------------------------------------------------------------
create or replace function public.complete_application(
  p_application_id uuid,
  p_session_id     text
)
returns text
language plpgsql
set search_path = public
as $$
declare
  a      applications%rowtype;
  v_next integer;
begin
  perform tww_lock_queue();

  select * into a from applications where id = p_application_id for update;
  if not found then
    return 'not_found';
  end if;
  if a.status in ('paid', 'refunded') then
    return 'already';
  end if;
  if a.stripe_session_id is distinct from p_session_id then
    return 'mismatch';
  end if;

  select coalesce(max(i.id), 0) + 1 into v_next from issues i;

  -- Publish if this is still the next issue and nobody else is paying for it.
  -- Covers payments that land a few seconds after our 3-minute timer.
  if a.issue_number = v_next
     and (a.status = 'paying'
          or not exists (select 1 from applications o where o.status = 'paying' and o.id <> a.id)) then
    insert into issues (id, word, signature, link, currency, amount, country)
    values (a.issue_number, a.word, a.signature, a.link, a.currency, a.amount, a.country);

    update applications set status = 'paid', expires_at = null where id = a.id;
    return 'published';
  end if;

  return 'late';
end;
$$;

-- Restrict every function to the service role.
revoke all on function public.tww_advance_locked(interval, interval) from public, anon, authenticated;
revoke all on function public.tww_lock_queue() from public, anon, authenticated;
revoke all on function public.advance_queue(interval, interval) from public, anon, authenticated;
revoke all on function public.enqueue_application(text, text, text, text, text, text, integer) from public, anon, authenticated;
revoke all on function public.claim_next_issue(uuid, interval) from public, anon, authenticated;
revoke all on function public.complete_application(uuid, text) from public, anon, authenticated;

grant execute on function public.tww_advance_locked(interval, interval) to service_role;
grant execute on function public.tww_lock_queue() to service_role;
grant execute on function public.advance_queue(interval, interval) to service_role;
grant execute on function public.enqueue_application(text, text, text, text, text, text, integer) to service_role;
grant execute on function public.claim_next_issue(uuid, interval) to service_role;
grant execute on function public.complete_application(uuid, text) to service_role;
