-- Substitute teaching (M5): another teacher accepts a request, or staff assigns one,
-- and the lesson moves to that teacher (so access, the brief and the payout follow it).

-- One open request per lesson.
create unique index substitutions_one_open on public.substitutions (lesson_id) where status = 'open';

-- A request always starts open; accepting and cancelling go through the functions below.
drop policy substitutions_request on public.substitutions;
create policy substitutions_request on public.substitutions for insert to authenticated
  with check (requested_by = auth.uid() and status = 'open' and accepted_by is null
              and public.teaches_lesson(lesson_id));
drop policy substitutions_accept on public.substitutions;
revoke update on public.substitutions from authenticated;

-- Teachers may not reassign lessons themselves, except through accept_substitution,
-- which marks the one lesson it moves.
create or replace function public.guard_lessons()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null
     and not public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[])
     and coalesce(current_setting('app.lesson_reassign', true), '') <> new.id::text
     and (new.group_id is distinct from old.group_id
          or new.set_id is distinct from old.set_id
          or new.starts_at is distinct from old.starts_at
          or new.teacher_id is distinct from old.teacher_id
          or new.is_substitute is distinct from old.is_substitute) then
    raise exception 'only staff can reschedule or reassign a lesson';
  end if;
  return new;
end;
$$;

create or replace function public.notify_user(p_user uuid, p_kind text, p_payload jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, channel, payload)
  values (p_user, p_kind, 'in_app', p_payload), (p_user, p_kind, 'email', p_payload);
$$;
revoke all on function public.notify_user(uuid, text, jsonb) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.notify_user(uuid, text, jsonb) from anon, authenticated;
  end if;
end $$;

-- Open requests with the lesson details a teacher needs to decide (they cannot read other teachers' lessons).
create or replace function public.open_substitutions()
returns table (
  id uuid, lesson_id uuid, starts_at timestamptz, duration_minutes smallint, group_name text,
  level public.level, set_code text, set_title text, requested_by uuid, requested_by_name text, created_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select s.id, l.id, l.starts_at, g.duration_minutes, g.name, g.level, st.code, st.title,
         s.requested_by, p.display_name, s.created_at
  from public.substitutions s
  join public.lessons l on l.id = s.lesson_id
  join public.groups g on g.id = l.group_id
  left join public.sets st on st.id = l.set_id
  left join public.profiles p on p.id = s.requested_by
  where s.status = 'open' and l.status = 'scheduled' and l.starts_at > now()
    and public.has_any_app_role(array['teacher', 'lead_teacher', 'support', 'admin']::public.app_role[])
  order by l.starts_at;
$$;

-- Accept a request yourself (p_teacher null), or, as staff, assign a teacher to it.
create or replace function public.accept_substitution(p_id uuid, p_teacher uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_teacher uuid := coalesce(p_teacher, auth.uid());
  v_by_staff boolean := p_teacher is not null and p_teacher is distinct from auth.uid();
  v_sub public.substitutions;
  v_lesson public.lessons;
  v_minutes smallint;
begin
  if v_by_staff and not public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[]) then
    raise exception 'only staff can assign a substitute' using errcode = '42501';
  end if;
  if not exists (select 1 from public.user_roles where user_id = v_teacher and role = 'teacher')
     or not exists (select 1 from public.teachers where id = v_teacher and status <> 'inactive') then
    raise exception 'only an active teacher can cover a lesson' using errcode = '42501';
  end if;

  select * into v_sub from public.substitutions where id = p_id for update;
  if not found or v_sub.status <> 'open' then
    raise exception 'this request is no longer open';
  end if;
  if v_sub.requested_by = v_teacher then
    raise exception 'the teacher who asked for cover cannot take the lesson';
  end if;
  select * into v_lesson from public.lessons where id = v_sub.lesson_id for update;
  if v_lesson.status <> 'scheduled' or v_lesson.starts_at <= now() then
    raise exception 'the lesson has already started';
  end if;
  select duration_minutes into v_minutes from public.groups where id = v_lesson.group_id;
  if exists (
    select 1 from public.lessons o join public.groups g on g.id = o.group_id
    where o.teacher_id = v_teacher and o.id <> v_lesson.id and o.status <> 'cancelled'
      and o.starts_at < v_lesson.starts_at + make_interval(mins => v_minutes)
      and v_lesson.starts_at < o.starts_at + make_interval(mins => g.duration_minutes)
  ) then
    raise exception 'the teacher already has a lesson at that time';
  end if;

  update public.substitutions set status = 'accepted', accepted_by = v_teacher where id = p_id;
  perform set_config('app.lesson_reassign', v_lesson.id::text, true);
  update public.lessons set teacher_id = v_teacher, is_substitute = true where id = v_lesson.id;
  perform set_config('app.lesson_reassign', '', true);

  perform public.notify_user(v_sub.requested_by, 'substitution_accepted', jsonb_build_object('lesson_id', v_lesson.id));
  if v_by_staff then
    perform public.notify_user(v_teacher, 'substitution_assigned', jsonb_build_object('lesson_id', v_lesson.id));
  end if;
end;
$$;

-- The requesting teacher (or staff) withdraws an open request.
create or replace function public.cancel_substitution(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.substitutions set status = 'cancelled'
  where id = p_id and status = 'open'
    and (requested_by = auth.uid()
         or public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[]));
  if not found then
    raise exception 'no open request to cancel' using errcode = '42501';
  end if;
end;
$$;

-- Tell the other teachers when cover is needed.
create or replace function public.substitution_requested()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_user(t.id, 'substitution_requested', jsonb_build_object('lesson_id', new.lesson_id))
  from public.teachers t
  join public.user_roles r on r.user_id = t.id and r.role = 'teacher'
  where t.status <> 'inactive' and t.id <> new.requested_by;
  return new;
end;
$$;
create trigger substitutions_notify after insert on public.substitutions
  for each row execute function public.substitution_requested();

do $$
declare f text;
begin
  foreach f in array array['open_substitutions()', 'accept_substitution(uuid, uuid)', 'cancel_substitution(uuid)'] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function public.%s from anon', f);
      execute format('grant execute on function public.%s to authenticated, service_role', f);
    end if;
  end loop;
  revoke all on function public.substitution_requested() from public;
end;
$$;
