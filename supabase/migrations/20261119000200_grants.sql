-- The World Word — table privileges for the Data API roles.
-- New Supabase projects no longer grant tables created in SQL to the API
-- roles automatically, so grant them explicitly. RLS still applies to
-- anon/authenticated; service_role bypasses RLS.

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on table public.issues       to service_role;
grant select, insert, update, delete on table public.applications to service_role;

-- Public can read issues; the RLS policy limits it to hidden = false.
grant select on table public.issues to anon, authenticated;

-- applications stay closed to the public.
revoke all on table public.applications from anon, authenticated;
