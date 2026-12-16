-- The World Word — leaderboard: words ranked by likes or by time on top.
-- Hidden (moderated) issues are left out. Time on top runs until the next
-- issue was published, or until now for the current one.

create or replace function public.issue_leaderboard(p_by text, p_limit integer default 50)
returns table (
  id integer,
  word text,
  signature text,
  published_at timestamptz,
  replaced_at timestamptz,
  seconds_on_top bigint,
  likes integer,
  is_current boolean
)
language sql
stable
set search_path = public
as $$
  with timeline as (
    select
      i.id, i.word, i.signature, i.published_at, i.hidden,
      lead(i.published_at) over (order by i.id) as replaced_at
    from issues i
  ),
  like_counts as (
    select w.issue_id, count(*)::int as likes
    from word_likes w
    group by w.issue_id
  ),
  ranked as (
    select
      t.id, t.word, t.signature, t.published_at, t.replaced_at,
      greatest(0, extract(epoch from coalesce(t.replaced_at, now()) - t.published_at))::bigint as seconds_on_top,
      coalesce(l.likes, 0) as likes,
      t.replaced_at is null as is_current
    from timeline t
    left join like_counts l on l.issue_id = t.id
    where not t.hidden
  )
  select r.id, r.word, r.signature, r.published_at, r.replaced_at, r.seconds_on_top, r.likes, r.is_current
  from ranked r
  where p_by <> 'likes' or r.likes > 0
  order by
    case when p_by = 'likes' then r.likes end desc nulls last,
    r.seconds_on_top desc,
    r.id asc
  limit greatest(1, least(p_limit, 200));
$$;

revoke all on function public.issue_leaderboard(text, integer) from public, anon, authenticated;
grant execute on function public.issue_leaderboard(text, integer) to service_role;
