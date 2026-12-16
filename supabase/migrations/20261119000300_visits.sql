-- The World Word — unique visitors per day for the homepage stats.
-- Stores only a salted hash of the IP, one row per visitor per day.

create table public.daily_visits (
  day          date not null default current_date,
  visitor_hash text not null,
  primary key (day, visitor_hash)
);

alter table public.daily_visits enable row level security;
-- No policies: the public roles can read or write nothing.

grant select, insert, delete on table public.daily_visits to service_role;
revoke all on table public.daily_visits from anon, authenticated;
