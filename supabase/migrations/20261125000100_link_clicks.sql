-- The World Word — outbound click counter for buyer links (/go/N).
--
-- link_clicks: one row per counted click. ip_hash is the same salted SHA-256
--   as elsewhere (never the IP). The same ip_hash counts once per issue per
--   24 h. Kept 12 months (Privacy Policy), pruned by the daily cron.
-- issues.click_count: running total for fast reads.
-- issues.link_checked_at / link_unsafe: Google Web Risk re-check of the link
--   (at most once per 24 h per issue). link_unsafe = true disables the redirect;
--   this is separate from moderation (link_hidden).

create table public.link_clicks (
  id                bigint generated always as identity primary key,
  issue_number      integer     not null references public.issues (id) on delete cascade,
  ip_hash           text        not null,
  user_agent_class  text        not null check (user_agent_class in ('desktop', 'mobile')),
  country_code      text                 check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  created_at        timestamptz not null default now()
);

create index link_clicks_issue_ip_idx on public.link_clicks (issue_number, ip_hash, created_at desc);
create index link_clicks_created_at_idx on public.link_clicks (created_at);

alter table public.link_clicks enable row level security;
-- No policies: the public roles can read or write nothing.
revoke all on table public.link_clicks from anon, authenticated;
grant select, insert, delete on table public.link_clicks to service_role;

alter table public.issues
  add column click_count     integer     not null default 0,
  add column link_checked_at timestamptz,
  add column link_unsafe     boolean     not null default false;

-- Records a click unless this ip_hash already clicked this issue in the last
-- 24 h. Returns true when the click was counted.
create function public.record_link_click(
  p_issue_number integer,
  p_ip_hash text,
  p_user_agent_class text,
  p_country_code text
)
returns boolean
language plpgsql
set search_path = public
as $$
begin
  -- Serialise clicks per (issue, visitor) so two fast clicks can't both count.
  perform pg_advisory_xact_lock(hashtext(p_issue_number::text || ':' || p_ip_hash));
  if exists (
    select 1 from link_clicks
    where issue_number = p_issue_number
      and ip_hash = p_ip_hash
      and created_at > now() - interval '24 hours'
  ) then
    return false;
  end if;
  insert into link_clicks (issue_number, ip_hash, user_agent_class, country_code)
  values (p_issue_number, p_ip_hash, p_user_agent_class, p_country_code);
  update issues set click_count = click_count + 1 where id = p_issue_number;
  return true;
end;
$$;

revoke all on function public.record_link_click(integer, text, text, text) from public, anon, authenticated;
grant execute on function public.record_link_click(integer, text, text, text) to service_role;
