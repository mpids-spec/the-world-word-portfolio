-- The World Word — all-time visitor counter.
-- daily_visits keeps hashed visitors for 30 days only (Privacy Policy), so the
-- all-time figure is a plain number: +1 for each new (day, visitor) pair, i.e.
-- the sum of daily unique visitors. It holds no personal data.

create table public.site_counters (
  name  text   primary key,
  value bigint not null default 0
);

alter table public.site_counters enable row level security;
grant select, insert, update on table public.site_counters to service_role;
revoke all on table public.site_counters from anon, authenticated;

-- Start from the daily uniques recorded so far.
insert into public.site_counters (name, value)
select 'visitors', count(*) from public.daily_visits
on conflict (name) do nothing;

-- Records today's visit for a hashed visitor; returns the all-time total.
create or replace function public.record_visit(p_visitor_hash text)
returns bigint
language plpgsql
set search_path = public
as $$
declare
  v_total bigint;
begin
  insert into daily_visits (day, visitor_hash)
  values ((now() at time zone 'utc')::date, p_visitor_hash)
  on conflict (day, visitor_hash) do nothing;

  if found then
    update site_counters set value = value + 1 where name = 'visitors' returning value into v_total;
  else
    select value into v_total from site_counters where name = 'visitors';
  end if;

  return coalesce(v_total, 0);
end;
$$;

revoke all on function public.record_visit(text) from public, anon, authenticated;
grant execute on function public.record_visit(text) to service_role;
