-- Leaderboard v2: adds the buyer's link (unless hidden by a moderator) and the
-- number of visible discussion messages, and a 'popular' order for the
-- homepage top-3 (likes, then time on top; words without likes included).

drop function if exists public.issue_leaderboard(text, integer);

create function public.issue_leaderboard(p_by text, p_limit integer default 50)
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
  like_counts as (
    select w.issue_id, count(*)::int as likes from word_likes w group by w.issue_id
  ),
  comment_counts as (
    select m.issue_id, count(*)::int as comments from comments m where not m.hidden group by m.issue_id
  ),
  ranked as (
    select
      t.id, t.word, t.signature, t.link, t.published_at, t.replaced_at,
      greatest(0, extract(epoch from coalesce(t.replaced_at, now()) - t.published_at))::bigint as seconds_on_top,
      coalesce(l.likes, 0) as likes,
      coalesce(m.comments, 0) as comments,
      t.replaced_at is null as is_current
    from timeline t
    left join like_counts l on l.issue_id = t.id
    left join comment_counts m on m.issue_id = t.id
    where not t.hidden
  )
  select r.id, r.word, r.signature, r.link, r.published_at, r.replaced_at, r.seconds_on_top, r.likes, r.comments, r.is_current
  from ranked r
  where p_by <> 'likes' or r.likes > 0
  order by
    case when p_by in ('likes', 'popular') then r.likes end desc nulls last,
    r.seconds_on_top desc,
    r.id asc
  limit greatest(1, least(p_limit, 200));
$$;

revoke all on function public.issue_leaderboard(text, integer) from public, anon, authenticated;
grant execute on function public.issue_leaderboard(text, integer) to service_role;
