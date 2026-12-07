-- Hardening found by the Supabase security advisor.

-- Pin search_path on functions that did not set it.
alter function public.touch_updated_at() set search_path = public;
alter function public.is_set_editor() set search_path = public;
alter function public.guard_students() set search_path = public;
alter function public.guard_teachers() set search_path = public;
alter function public.guard_set_status() set search_path = public;
alter function public.guard_lessons() set search_path = public;
alter function public.guard_mistakes() set search_path = public;
alter function public.custom_access_token_hook(jsonb) set search_path = public;

-- handle_new_user only runs as the auth.users trigger; nobody calls it directly.
revoke all on function public.handle_new_user() from public;

-- RLS helpers are needed by signed-in users (policies call them) but never by anonymous visitors.
do $$
declare f text;
begin
  foreach f in array array[
    'has_app_role(public.app_role)', 'has_any_app_role(public.app_role[])',
    'is_group_member(uuid)', 'teaches_group(uuid)', 'teaches_lesson(uuid)',
    'teaches_student(uuid)', 'owns_practice_session(uuid)', 'owns_card(uuid)',
    'is_set_editor()', 'group_roster(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function public.%s from anon', f);
    end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('grant execute on function public.%s to authenticated', f);
    end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function public.%s to service_role', f);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on function public.handle_new_user() from anon, authenticated;
  end if;
end;
$$;
