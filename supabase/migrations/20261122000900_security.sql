-- The World Word — security hardening.
-- 1. Anonymous roles only need to read visible issues, nothing else.
-- 2. Likes: at most 3 per IP per issue, so clearing cookies can't inflate counts
--    (3, not 1, so people sharing one Wi-Fi can all like).

revoke truncate, references, trigger on table public.issues from anon, authenticated;

alter table public.word_likes add column ip_hash text;
create index word_likes_issue_ip_idx on public.word_likes (issue_id, ip_hash);

drop function public.toggle_like(integer, text);

create function public.toggle_like(p_issue_id integer, p_voter text, p_ip_hash text, p_max_per_ip integer default 3)
returns table (liked boolean, total integer)
language plpgsql
set search_path = public
as $$
begin
  -- Serialise likes from one IP on one issue so parallel requests can't race past the cap.
  perform pg_advisory_xact_lock(hashtext('like:' || p_issue_id || ':' || p_ip_hash));

  delete from word_likes w where w.issue_id = p_issue_id and w.voter = p_voter;
  if found then
    liked := false;
  elsif (select count(*) from word_likes w where w.issue_id = p_issue_id and w.ip_hash = p_ip_hash) >= p_max_per_ip then
    liked := false;
  else
    insert into word_likes (issue_id, voter, ip_hash) values (p_issue_id, p_voter, p_ip_hash);
    liked := true;
  end if;
  select count(*)::int into total from word_likes w where w.issue_id = p_issue_id;
  return next;
end;
$$;

revoke all on function public.toggle_like(integer, text, text, integer) from public, anon, authenticated;
grant execute on function public.toggle_like(integer, text, text, integer) to service_role;
