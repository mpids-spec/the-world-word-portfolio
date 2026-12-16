-- The World Word — where visitors and buyers come from (utm_* / ref).
--
-- Labels look like "reddit / sideproject" (source / campaign or medium); they
-- contain no personal data. First touch = the first tagged link a visitor
-- arrived through (kept 30 days in the tww_src cookie); last = the latest one.
--
-- source_visits: one row per visitor per day per tagged landing (salted IP
--   hash, same as daily_visits). Kept 30 days like other visitor records.
-- applications / issues: first and last source at purchase time.

create table public.source_visits (
  day          date        not null default current_date,
  source       text        not null check (char_length(source) between 1 and 120),
  campaign     text                 check (campaign is null or char_length(campaign) <= 60),
  visitor_hash text        not null,
  created_at   timestamptz not null default now(),
  primary key (day, source, visitor_hash)
);

create index source_visits_day_idx on public.source_visits (day);

alter table public.source_visits enable row level security;
-- No policies: the public roles can read or write nothing.
revoke all on table public.source_visits from anon, authenticated;
grant select, insert, delete on table public.source_visits to service_role;

alter table public.applications
  add column source_first    text check (source_first is null or char_length(source_first) <= 120),
  add column source_last     text check (source_last is null or char_length(source_last) <= 120),
  add column source_campaign text check (source_campaign is null or char_length(source_campaign) <= 60);

alter table public.issues
  add column source_first    text check (source_first is null or char_length(source_first) <= 120),
  add column source_last     text check (source_last is null or char_length(source_last) <= 120),
  add column source_campaign text check (source_campaign is null or char_length(source_campaign) <= 60);
