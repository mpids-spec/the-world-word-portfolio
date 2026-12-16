-- The World Word — discussion under each issue.

create table public.comments (
  id         uuid        primary key default gen_random_uuid(),
  issue_id   integer     not null references public.issues (id) on delete cascade,
  name       text        not null check (char_length(name) between 1 and 24),
  body       text        not null check (char_length(body) between 1 and 500),
  ip_hash    text,                              -- salted hash, for abuse handling only
  hidden     boolean     not null default false, -- removed by a moderator
  created_at timestamptz not null default now()
);

create index comments_issue_created_idx on public.comments (issue_id, created_at);
create index comments_created_idx on public.comments (created_at desc);

alter table public.comments enable row level security;
-- No policies: everything goes through the server with the service role.
grant select, insert, update, delete on table public.comments to service_role;
revoke all on table public.comments from anon, authenticated;
