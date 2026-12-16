-- The World Word — record waiter presence with the database clock.
-- App servers and browsers may have skewed clocks; every time comparison in
-- the queue uses now() from Postgres, so presence must be stamped with it too.

create or replace function public.touch_application(p_application_id uuid)
returns timestamptz
language sql
set search_path = public
as $$
  update applications set last_seen_at = now() where id = p_application_id and status = 'queued';
  select now();
$$;

revoke all on function public.touch_application(uuid) from public, anon, authenticated;
grant execute on function public.touch_application(uuid) to service_role;
