-- The World Word — views per word, people online now, single ranking.
--
-- word_views: one row per (issue, visitor) — a visitor who saw the homepage
--   while that word was on top. visitor = salted hash of the IP (never the IP).
-- presence: one row per open browser (salted hash of a random per-device id),
--   refreshed every ~30 s; "online now" = seen within the last 70 s.
-- issue_leaderboard v3: one ranking — whole hours on top first, then likes,
--   then exact time. The current word is ranked like any other.

create table public.word_views (
  issue_id   integer     not null references public.issues (id) on delete cascade,
  visitor    text        not null,
  created_at timestamptz not null default now(),
  primary key (issue_id, visitor)
);
alter table public.word_views enable row level security;
grant select, insert, delete on table public.word_views to service_role;
revoke all on table public.word_views from anon, authenticated;

create table public.presence (
  visitor   text        primary key,
  last_seen timestamptz not null default now()
);
create index presence_last_seen_idx on public.presence (last_seen);
alter table public.presence enable row level security;
grant select, insert, update, delete on table public.presence to service_role;
revoke all on table public.presence from anon, authenticated;

-- Count a view of the current word; returns that word's total views.
create function public.record_view(p_issue_id integer, p_visitor text)
returns integer
language plpgsql
set search_path = public
as $$
declare total integer;
begin
  insert into word_views (issue_id, visitor) values (p_issue_id, p_visitor)
  on conflict do nothing;
  select count(*)::int into total from word_views where issue_id = p_issue_id;
  return total;
end;
$$;
revoke all on function public.record_view(integer, text) from public, anon, authenticated;
grant execute on function public.record_view(integer, text) to service_role;

-- Heartbeat: mark this browser online, drop stale rows, return how many are online.
create function public.touch_presence(p_visitor text)
returns integer
language plpgsql
set search_path = public
as $$
declare online integer;
begin
  insert into presence (visitor, last_seen) values (p_visitor, now())
  on conflict (visitor) do update set last_seen = excluded.last_seen;
  delete from presence where last_seen < now() - interval '10 minutes';
  select count(*)::int into online from presence where last_seen > now() - interval '70 seconds';
  return online;
end;
$$;
revoke all on function public.touch_presence(text) from public, anon, authenticated;
grant execute on function public.touch_presence(text) to service_role;

drop function if exists public.issue_leaderboard(text, integer);

create function public.issue_leaderboard(p_by text default 'rank', p_limit integer default 50)
returns table (
  id integer,
  word text,
  signature text,
  link text,
  published_at timestamptz,
  replaced_at timestamptz,
  seconds_on_top bigint,
  likes integer,
  comments integer,
  views integer,
  is_current boolean
)
language sql
stable
set search_path = public
as $$
  with timeline as (
    select
      i.id, i.word, i.signature, i.published_at, i.hidden,
      case when i.link_hidden then null else i.link end as link,
      lead(i.published_at) over (order by i.id) as replaced_at
    from issues i
  ),
  like_counts as (select w.issue_id, count(*)::int as n from word_likes w group by w.issue_id),
  comment_counts as (select m.issue_id, count(*)::int as n from comments m where not m.hidden group by m.issue_id),
  view_counts as (select v.issue_id, count(*)::int as n from word_views v group by v.issue_id),
  ranked as (
    select
      t.id, t.word, t.signature, t.link, t.published_at, t.replaced_at,
      greatest(0, extract(epoch from coalesce(t.replaced_at, now()) - t.published_at))::bigint as seconds_on_top,
      coalesce(l.n, 0) as likes,
      coalesce(m.n, 0) as comments,
      coalesce(v.n, 0) as views,
      t.replaced_at is null as is_current
    from timeline t
    left join like_counts l on l.issue_id = t.id
    left join comment_counts m on m.issue_id = t.id
    left join view_counts v on v.issue_id = t.id
    where not t.hidden
  )
  select r.id, r.word, r.signature, r.link, r.published_at, r.replaced_at, r.seconds_on_top, r.likes, r.comments, r.views, r.is_current
  from ranked r
  order by (r.seconds_on_top / 3600) desc, r.likes desc, r.seconds_on_top desc, r.id asc
  limit greatest(1, least(p_limit, 200));
$$;
revoke all on function public.issue_leaderboard(text, integer) from public, anon, authenticated;
grant execute on function public.issue_leaderboard(text, integer) to service_role;
