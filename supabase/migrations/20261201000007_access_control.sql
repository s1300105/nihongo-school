-- Access control: helper functions, guard triggers and row level security policies.
-- Server code (Next.js server routes, worker) uses the service role and bypasses RLS.

------------------------------------------------------------------------------
-- Helper functions (security definer so they can read role/membership tables
-- without recursing into those tables' own policies).
------------------------------------------------------------------------------

create or replace function public.has_app_role(r public.app_role)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = auth.uid() and role = r
  );
$$;

create or replace function public.has_any_app_role(rs public.app_role[])
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = auth.uid() and role = any (rs)
  );
$$;

create or replace function public.is_group_member(gid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and student_id = auth.uid()
      and (left_on is null or left_on >= current_date)
  );
$$;

create or replace function public.teaches_group(gid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.groups where id = gid and teacher_id = auth.uid())
      or exists (
        select 1 from public.lessons
        where group_id = gid and teacher_id = auth.uid()
          and starts_at > now() - interval '30 days'
      );
$$;

create or replace function public.teaches_lesson(lid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.lessons l
    where l.id = lid
      and (l.teacher_id = auth.uid()
           or exists (select 1 from public.groups g where g.id = l.group_id and g.teacher_id = auth.uid()))
  );
$$;

create or replace function public.teaches_student(sid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.group_members gm
    where gm.student_id = sid
      and (gm.left_on is null or gm.left_on >= current_date - 30)
      and public.teaches_group(gm.group_id)
  );
$$;

create or replace function public.owns_practice_session(sid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.practice_sessions where id = sid and student_id = auth.uid());
$$;

create or replace function public.owns_card(cid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.cards where id = cid and student_id = auth.uid());
$$;

create or replace function public.is_set_editor()
returns boolean
language sql stable
as $$
  select public.has_any_app_role(array['content_creator', 'lead_teacher', 'admin']::public.app_role[]);
$$;

-- Names of the members of a group, for classmates and the group's teacher.
create or replace function public.group_roster(gid uuid)
returns table (student_id uuid, display_name text)
language sql stable security definer set search_path = public
as $$
  select gm.student_id, p.display_name
  from public.group_members gm
  join public.profiles p on p.id = gm.student_id
  where gm.group_id = gid
    and (gm.left_on is null or gm.left_on >= current_date)
    and (public.is_group_member(gid) or public.teaches_group(gid)
         or public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[]));
$$;

------------------------------------------------------------------------------
-- Guard triggers for columns that only some roles may change.
-- auth.uid() is null for the service role, which is always allowed.
------------------------------------------------------------------------------

create or replace function public.guard_students()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null
     and not public.has_any_app_role(array['support', 'admin']::public.app_role[])
     and (new.level is distinct from old.level or new.status is distinct from old.status) then
    raise exception 'only support or admin can change level or status';
  end if;
  return new;
end;
$$;
create trigger students_guard before update on public.students
  for each row execute function public.guard_students();

create or replace function public.guard_teachers()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not public.has_app_role('admin')
     and (new.status is distinct from old.status
          or new.rate_group_jpy is distinct from old.rate_group_jpy
          or new.rate_private_jpy is distinct from old.rate_private_jpy
          or new.contract_signed_at is distinct from old.contract_signed_at) then
    raise exception 'only admin can change teacher status, rates or contract';
  end if;
  return new;
end;
$$;
create trigger teachers_guard before update on public.teachers
  for each row execute function public.guard_teachers();

-- Content creators may only move a set between draft and review.
create or replace function public.guard_set_status()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null
     and not public.has_any_app_role(array['lead_teacher', 'admin']::public.app_role[])
     and new.status not in ('draft', 'review') then
    raise exception 'only lead teacher or admin can approve, publish or archive a set';
  end if;
  if new.status = 'approved' and old.status is distinct from 'approved' then
    new.approved_by := coalesce(auth.uid(), new.approved_by);
  end if;
  return new;
end;
$$;
create trigger sets_guard before insert or update on public.sets
  for each row execute function public.guard_set_status();

-- Teachers may only change a lesson's status and notes; scheduling is for staff.
create or replace function public.guard_lessons()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null
     and not public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[])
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
create trigger lessons_guard before update on public.lessons
  for each row execute function public.guard_lessons();

-- Teachers may only change the review fields of lesson mistakes.
create or replace function public.guard_mistakes()
returns trigger language plpgsql as $$
begin
  if auth.uid() is null or public.has_app_role('admin') then
    return new;
  end if;
  if new.student_id is distinct from old.student_id
     or new.source is distinct from old.source
     or new.source_id is distinct from old.source_id then
    raise exception 'mistake ownership cannot be changed';
  end if;
  if new.status in ('approved', 'rejected') and old.status is distinct from new.status then
    new.approved_by := auth.uid();
    new.approved_at := now();
  end if;
  return new;
end;
$$;
create trigger mistakes_guard before update on public.mistakes
  for each row execute function public.guard_mistakes();

------------------------------------------------------------------------------
-- Enable RLS on every table.
------------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'user_roles', 'students', 'teachers', 'teacher_availability', 'placement_tests',
    'material_types', 'sets', 'vocab', 'grammar', 'set_contents', 'set_expressions', 'set_grammar',
    'set_audio', 'set_schedule',
    'groups', 'group_members', 'lessons', 'lesson_attendance', 'substitutions', 'recordings',
    'transcripts', 'lesson_briefs', 'lesson_quality', 'lesson_feedback',
    'prep_progress', 'practice_sessions', 'practice_messages', 'mistakes', 'cards', 'card_reviews',
    'drills', 'diary_entries', 'student_items', 'mistake_patterns', 'weekly_reports',
    'subscriptions', 'billing_events', 'jobs', 'ai_calls', 'notifications', 'teacher_payouts',
    'data_requests', 'audit_log'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    -- Admin can do everything on every table.
    execute format(
      'create policy admin_all on public.%I for all to authenticated using (public.has_app_role(''admin'')) with check (public.has_app_role(''admin''))',
      t);
  end loop;
end;
$$;

------------------------------------------------------------------------------
-- People
------------------------------------------------------------------------------

create policy profiles_select on public.profiles for select to authenticated using (
  id = auth.uid()
  or public.teaches_student(id)
  or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[])
);
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy user_roles_select_own on public.user_roles for select to authenticated
  using (user_id = auth.uid());

create policy students_select on public.students for select to authenticated using (
  id = auth.uid()
  or public.teaches_student(id)
  or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[])
);
create policy students_update on public.students for update to authenticated
  using (id = auth.uid() or public.has_app_role('support'))
  with check (id = auth.uid() or public.has_app_role('support'));

create policy teachers_select on public.teachers for select to authenticated using (
  id = auth.uid() or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[])
);
create policy teachers_update_own on public.teachers for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy availability_own on public.teacher_availability for all to authenticated
  using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
create policy availability_staff_read on public.teacher_availability for select to authenticated
  using (public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[]));

create policy placement_own on public.placement_tests for all to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy placement_support_read on public.placement_tests for select to authenticated
  using (public.has_app_role('support'));

------------------------------------------------------------------------------
-- Dictionary and sets
------------------------------------------------------------------------------

create policy material_types_read on public.material_types for select to authenticated using (true);

create policy vocab_read on public.vocab for select to authenticated using (true);
create policy vocab_write on public.vocab for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());

create policy grammar_read on public.grammar for select to authenticated using (true);
create policy grammar_write on public.grammar for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());

create policy sets_read on public.sets for select to authenticated
  using (status = 'published' or public.is_set_editor());
create policy sets_write on public.sets for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());

-- Child tables follow the visibility of their set (RLS on sets applies inside the subquery).
create policy set_contents_read on public.set_contents for select to authenticated
  using (exists (select 1 from public.sets s where s.id = set_id));
create policy set_contents_write on public.set_contents for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());
create policy set_expressions_read on public.set_expressions for select to authenticated
  using (exists (select 1 from public.sets s where s.id = set_id));
create policy set_expressions_write on public.set_expressions for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());
create policy set_grammar_read on public.set_grammar for select to authenticated
  using (exists (select 1 from public.sets s where s.id = set_id));
create policy set_grammar_write on public.set_grammar for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());
create policy set_audio_read on public.set_audio for select to authenticated
  using (exists (select 1 from public.sets s where s.id = set_id));
create policy set_audio_write on public.set_audio for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());

create policy set_schedule_read on public.set_schedule for select to authenticated using (true);
create policy set_schedule_write on public.set_schedule for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());

------------------------------------------------------------------------------
-- Groups and lessons
------------------------------------------------------------------------------

create policy groups_read on public.groups for select to authenticated using (
  public.is_group_member(id) or public.teaches_group(id)
  or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[])
);
create policy groups_support_write on public.groups for all to authenticated
  using (public.has_app_role('support')) with check (public.has_app_role('support'));

create policy group_members_read on public.group_members for select to authenticated using (
  student_id = auth.uid() or public.teaches_group(group_id)
  or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[])
);
create policy group_members_support_write on public.group_members for all to authenticated
  using (public.has_app_role('support')) with check (public.has_app_role('support'));

create policy lessons_read on public.lessons for select to authenticated using (
  public.is_group_member(group_id) or public.teaches_lesson(id)
  or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[])
);
create policy lessons_teacher_update on public.lessons for update to authenticated
  using (public.teaches_lesson(id)) with check (public.teaches_lesson(id));
create policy lessons_support_write on public.lessons for all to authenticated
  using (public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[]))
  with check (public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[]));

create policy attendance_read on public.lesson_attendance for select to authenticated using (
  student_id = auth.uid() or public.teaches_lesson(lesson_id) or public.has_app_role('lead_teacher')
);
create policy attendance_teacher_write on public.lesson_attendance for all to authenticated
  using (public.teaches_lesson(lesson_id)) with check (public.teaches_lesson(lesson_id));

create policy substitutions_teacher_read on public.substitutions for select to authenticated
  using (public.has_any_app_role(array['teacher', 'lead_teacher', 'support']::public.app_role[]));
create policy substitutions_request on public.substitutions for insert to authenticated
  with check (requested_by = auth.uid() and public.teaches_lesson(lesson_id));
create policy substitutions_accept on public.substitutions for update to authenticated
  using (public.has_app_role('teacher') and status = 'open')
  with check (accepted_by = auth.uid() or requested_by = auth.uid());

create policy recordings_teacher on public.recordings for select to authenticated
  using (public.teaches_lesson(lesson_id) or public.has_app_role('lead_teacher'));
create policy recordings_teacher_insert on public.recordings for insert to authenticated
  with check (public.teaches_lesson(lesson_id));
create policy recordings_teacher_update on public.recordings for update to authenticated
  using (public.teaches_lesson(lesson_id)) with check (public.teaches_lesson(lesson_id));

create policy transcripts_read on public.transcripts for select to authenticated using (
  exists (select 1 from public.recordings r where r.id = recording_id
          and (public.teaches_lesson(r.lesson_id) or public.has_app_role('lead_teacher')))
);

create policy briefs_read on public.lesson_briefs for select to authenticated
  using (public.teaches_lesson(lesson_id) or public.has_app_role('lead_teacher'));

create policy quality_read on public.lesson_quality for select to authenticated
  using (public.teaches_lesson(lesson_id) or public.has_app_role('lead_teacher'));

create policy feedback_own on public.lesson_feedback for all to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid()
              and exists (select 1 from public.lessons l where l.id = lesson_id
                          and public.is_group_member(l.group_id)));
create policy feedback_staff_read on public.lesson_feedback for select to authenticated
  using (public.teaches_lesson(lesson_id) or public.has_app_role('lead_teacher'));

------------------------------------------------------------------------------
-- Learning records
------------------------------------------------------------------------------

create policy prep_own on public.prep_progress for all to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy prep_staff_read on public.prep_progress for select to authenticated
  using (public.teaches_student(student_id) or public.has_app_role('lead_teacher'));

-- Teachers never read practice sessions or messages directly (they see the brief).
create policy practice_own_read on public.practice_sessions for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('lead_teacher'));

create policy practice_messages_own_read on public.practice_messages for select to authenticated
  using (public.owns_practice_session(session_id) or public.has_app_role('lead_teacher'));

create policy mistakes_student_read on public.mistakes for select to authenticated
  using (student_id = auth.uid() and status in ('approved', 'auto'));
create policy mistakes_teacher_read on public.mistakes for select to authenticated using (
  public.has_app_role('lead_teacher')
  or (source = 'lesson' and public.teaches_lesson(source_id))
);
create policy mistakes_teacher_review on public.mistakes for update to authenticated
  using (source = 'lesson' and public.teaches_lesson(source_id))
  with check (source = 'lesson' and public.teaches_lesson(source_id));
create policy mistakes_teacher_add on public.mistakes for insert to authenticated
  with check (source = 'lesson' and public.teaches_lesson(source_id)
              and added_by_teacher and public.teaches_student(student_id));

create policy cards_own on public.cards for select to authenticated using (student_id = auth.uid());
create policy cards_own_update on public.cards for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());

create policy card_reviews_own on public.card_reviews for all to authenticated
  using (public.owns_card(card_id)) with check (public.owns_card(card_id));

create policy drills_own_read on public.drills for select to authenticated using (student_id = auth.uid());
create policy drills_own_update on public.drills for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());

create policy diary_own on public.diary_entries for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('lead_teacher'));
create policy diary_own_insert on public.diary_entries for insert to authenticated
  with check (student_id = auth.uid() and correction is null);

create policy student_items_read on public.student_items for select to authenticated using (
  student_id = auth.uid() or public.teaches_student(student_id) or public.has_app_role('lead_teacher')
);
create policy mistake_patterns_read on public.mistake_patterns for select to authenticated using (
  student_id = auth.uid() or public.teaches_student(student_id) or public.has_app_role('lead_teacher')
);
create policy weekly_reports_read on public.weekly_reports for select to authenticated using (
  student_id = auth.uid() or public.teaches_student(student_id) or public.has_app_role('lead_teacher')
);

------------------------------------------------------------------------------
-- Billing and operations
------------------------------------------------------------------------------

create policy subscriptions_read on public.subscriptions for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('support'));

create policy notifications_own on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy payouts_read on public.teacher_payouts for select to authenticated
  using (teacher_id = auth.uid() or public.has_app_role('lead_teacher'));

create policy data_requests_own on public.data_requests for select to authenticated
  using (user_id = auth.uid());
create policy data_requests_create on public.data_requests for insert to authenticated
  with check (user_id = auth.uid() and status = 'requested');

-- billing_events, jobs, ai_calls, audit_log: admin only (admin_all above).

------------------------------------------------------------------------------
-- Column-level grants: students may only edit these columns of their own rows.
------------------------------------------------------------------------------

revoke update on public.cards from authenticated;
grant update (fsrs, due_at) on public.cards to authenticated;
revoke update on public.drills from authenticated;
grant update (score, completed_at) on public.drills to authenticated;
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke update on public.mistakes from authenticated;
grant update (status, correct, note_en, type, approved_by, approved_at, student_selected) on public.mistakes to authenticated;
