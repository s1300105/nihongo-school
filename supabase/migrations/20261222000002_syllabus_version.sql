-- The app's servers keep the syllabus they have read (apps/web/src/lib/server/syllabus.ts). This one row tells them
-- whether it is still the current one: every write to the syllabus, however it is made (a SQL script, the REST API,
-- an admin), gives it a new version in the same transaction, and a server that sees another version reads again.
create table public.syllabus_version (
  only_row boolean primary key default true check (only_row),
  version uuid not null default gen_random_uuid()
);
insert into public.syllabus_version default values;

alter table public.syllabus_version enable row level security;
create policy syllabus_version_read on public.syllabus_version for select to authenticated using (true);
revoke all on public.syllabus_version from anon, authenticated;
grant select on public.syllabus_version to authenticated, service_role;

-- Runs as its owner: whoever may write the syllabus moves the version, and nobody writes it directly.
create function public.syllabus_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.syllabus_version (only_row, version) values (true, gen_random_uuid())
  on conflict (only_row) do update set version = excluded.version;
  return null;
end $$;
revoke execute on function public.syllabus_changed() from public, anon, authenticated;

create trigger syllabus_towns_changed after insert or update or delete or truncate on public.syllabus_towns
  for each statement execute function public.syllabus_changed();
create trigger syllabus_places_changed after insert or update or delete or truncate on public.syllabus_places
  for each statement execute function public.syllabus_changed();
create trigger syllabus_items_changed after insert or update or delete or truncate on public.syllabus_items
  for each statement execute function public.syllabus_changed();
create trigger syllabus_content_changed after insert or update or delete or truncate on public.syllabus_content
  for each statement execute function public.syllabus_changed();
