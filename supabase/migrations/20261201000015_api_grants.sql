-- Table privileges for the API roles, stated explicitly.
-- Earlier migrations assumed Supabase's old default ("grant all on new tables to anon, authenticated,
-- service_role"). Newer projects no longer grant this, so the app (signed-in users and the server's
-- service role) could not read or write any table. Row level security, enabled on every table,
-- still decides which rows each user can see and change; these grants only open the tables to it.

grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Tables created by later migrations get the same.
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;

-- Narrower access set by earlier migrations (the table-wide grant above would undo it).
revoke update on public.cards from authenticated;
grant update (fsrs, due_at) on public.cards to authenticated;
revoke update on public.drills from authenticated;
grant update (score, completed_at) on public.drills to authenticated;
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke update on public.mistakes from authenticated;
grant update (status, correct, note_en, type, approved_by, approved_at, student_selected) on public.mistakes to authenticated;
revoke update on public.substitutions from authenticated;
revoke all on public.login_links from authenticated;

-- Visitors who are not signed in never read tables directly.
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all tables in schema public from anon;
  end if;
end $$;
