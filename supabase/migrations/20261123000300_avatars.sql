-- The World Word — buyer avatars (logo or photo).
--
-- Files live in the Storage bucket "avatars": pending/<application id>.webp
-- while a purchase is in progress, issues/<issue id>.webp once published.
-- Only the server (service role) writes; the site serves them through its own
-- /avatar/[issueId] route, so the bucket is never read directly by browsers.

alter table public.issues
  add column avatar_path       text,
  add column avatar_source     text check (avatar_source in ('upload', 'auto')),
  add column avatar_updated_at timestamptz;

alter table public.applications
  add column avatar_upload_path text,
  add column avatar_uploaded_at timestamptz;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/webp'])
on conflict (id) do nothing;

-- Ranking: include the avatar so cards can show it.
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
  is_current boolean,
  avatar_updated_at timestamptz
)
language sql
stable
set search_path = public
as $$
  with timeline as (
    select
      i.id, i.word, i.signature, i.published_at, i.hidden,
      case when i.link_hidden then null else i.link end as link,
      case when i.avatar_path is null then null else coalesce(i.avatar_updated_at, i.published_at) end as avatar_updated_at,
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
      t.replaced_at is null as is_current,
      t.avatar_updated_at
    from timeline t
    left join like_counts l on l.issue_id = t.id
    left join comment_counts m on m.issue_id = t.id
    left join view_counts v on v.issue_id = t.id
    where not t.hidden
  )
  select r.id, r.word, r.signature, r.link, r.published_at, r.replaced_at, r.seconds_on_top, r.likes, r.comments, r.views,
         r.is_current, r.avatar_updated_at
  from ranked r
  order by (r.seconds_on_top / 3600) desc, r.likes desc, r.seconds_on_top desc, r.id asc
  limit greatest(1, least(p_limit, 200));
$$;
revoke all on function public.issue_leaderboard(text, integer) from public, anon, authenticated;
grant execute on function public.issue_leaderboard(text, integer) to service_role;
