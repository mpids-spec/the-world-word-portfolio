-- The World Word — likes on words. One like per visitor per issue.
-- `voter` is a salted hash of an anonymous random browser id (cookie tww_vid);
-- it identifies no one.

create table public.word_likes (
  issue_id   integer     not null references public.issues (id) on delete cascade,
  voter      text        not null,
  created_at timestamptz not null default now(),
  primary key (issue_id, voter)
);

create index word_likes_issue_idx on public.word_likes (issue_id);

alter table public.word_likes enable row level security;
grant select, insert, delete on table public.word_likes to service_role;
revoke all on table public.word_likes from anon, authenticated;

-- Like if not liked yet, unlike otherwise. Returns the new state and total.
create or replace function public.toggle_like(p_issue_id integer, p_voter text)
returns table (liked boolean, total integer)
language plpgsql
set search_path = public
as $$
begin
  delete from word_likes w where w.issue_id = p_issue_id and w.voter = p_voter;
  if found then
    liked := false;
  else
    insert into word_likes (issue_id, voter) values (p_issue_id, p_voter);
    liked := true;
  end if;
  select count(*)::int into total from word_likes w where w.issue_id = p_issue_id;
  return next;
end;
$$;

revoke all on function public.toggle_like(integer, text) from public, anon, authenticated;
grant execute on function public.toggle_like(integer, text) to service_role;
