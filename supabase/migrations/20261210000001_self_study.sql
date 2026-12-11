-- Self-study only: the service no longer has teachers. Classes, Lives and every lesson with a teacher go,
-- with what hung on them: recordings and their analysis, briefs, lesson quality and feedback, substitutions,
-- teacher availability and pay, teacher recommendations for the final test, teacher review picks and the
-- weekly report (built on lessons). Mistakes now come only from AI practice (and diaries).
-- lead_teacher stays as the role that approves sets.

------------------------------------------------------------------------------
-- Policies on tables that stay: the same rules without the teacher part.
------------------------------------------------------------------------------

drop policy mistake_patterns_read on public.mistake_patterns;
create policy mistake_patterns_read on public.mistake_patterns for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('lead_teacher'));

drop policy mistakes_teacher_add on public.mistakes;
drop policy mistakes_teacher_review on public.mistakes;
drop policy mistakes_teacher_read on public.mistakes;
create policy mistakes_staff_read on public.mistakes for select to authenticated
  using (public.has_app_role('lead_teacher'));

drop policy prep_staff_read on public.prep_progress;
create policy prep_staff_read on public.prep_progress for select to authenticated
  using (public.has_app_role('lead_teacher'));

drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (
  id = auth.uid() or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[])
);

drop policy students_select on public.students;
create policy students_select on public.students for select to authenticated using (
  id = auth.uid() or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[])
);

drop policy student_items_read on public.student_items;
create policy student_items_read on public.student_items for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('lead_teacher'));

drop policy rank_history_read on public.rank_history;
create policy rank_history_read on public.rank_history for select to authenticated
  using (student_id = auth.uid() or public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[]));

drop policy rank_attempts_read on public.rank_test_attempts;
create policy rank_attempts_read on public.rank_test_attempts for select to authenticated
  using (student_id = auth.uid() or public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[]));

------------------------------------------------------------------------------
-- Data that only made sense with teachers.
------------------------------------------------------------------------------

-- Cards a teacher wrote, and mistakes from lessons (their cards go with them).
delete from public.cards where kind = 'note';
delete from public.mistakes where source = 'lesson';
alter table public.cards
  drop column picked_by,
  drop column picked_at,
  drop column pick_note,
  drop column lesson_id;
alter table public.drills drop column lesson_id;
alter table public.mistakes drop column added_by_teacher;
alter table public.set_contents drop column lesson_guide;
delete from public.user_roles where role = 'teacher';
delete from public.notifications
where kind in ('brief_ready', 'approval_needed', 'substitution_requested', 'substitution_accepted',
               'substitution_assigned', 'live_booked', 'review_picked', 'weekly_report');

------------------------------------------------------------------------------
-- Tables.
------------------------------------------------------------------------------

drop table public.lesson_feedback;
drop table public.lesson_quality;
drop table public.lesson_briefs;
drop table public.transcripts;
drop table public.recordings;
drop table public.substitutions;
drop table public.lesson_attendance;
drop table public.lesson_bookings;
drop table public.lessons;
drop table public.group_members;
drop table public.groups;
drop table public.teacher_payouts;
drop table public.teacher_availability;
drop table public.teachers;
drop table public.rank_endorsements;
drop table public.weekly_reports;

alter table public.rank_requirements drop column needs_teacher_ok;

------------------------------------------------------------------------------
-- Functions (every overload of each name).
------------------------------------------------------------------------------

do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = any (array[
      'accept_substitution', 'add_live_times', 'book_live', 'booked_lesson', 'can_pick_for', 'cancel_live',
      'cancel_substitution', 'cron_create_lessons', 'cron_enqueue_briefs', 'cron_monthly', 'cron_weekly_reports',
      'finish_lesson_approval', 'group_roster', 'guard_lessons', 'guard_teachers', 'is_group_member',
      'lesson_review_picks', 'live_roster', 'my_lives', 'open_lives', 'open_substitutions', 'pick_for_review',
      'remove_live_time', 'substitution_requested', 'teaches_group', 'teaches_lesson', 'teaches_student',
      'trg_recording_uploaded', 'unit_lessons_done', 'unpick_review', 'rank_progress', 'review_card_details'
    ])
  loop
    execute 'drop function ' || r.sig;
  end loop;
end $$;

drop type public.lesson_status;
drop type public.teacher_status;
drop type public.group_status;
drop type public.recording_status;

-- What a mistake card needs beyond its two sides: the mistake (what was said, the correction, the type, the
-- note) and when it was made. Only one's own cards.
create function public.review_card_details(p_cards uuid[])
returns table (
  card_id uuid,
  source public.mistake_source,
  said text,
  correct text,
  type public.mistake_type,
  note_en text,
  made_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select c.id, m.source, m.said, m.correct, m.type, m.note_en, m.created_at
  from public.cards c
  join public.mistakes m on m.id = c.mistake_id
  where c.id = any (p_cards) and c.student_id = auth.uid() and m.status in ('approved', 'auto');
$$;

-- Progress towards the current rank's final test: time at the rank, sets done, words and grammar learned.
-- A set is done when it is prepared, practised and every expression card has been reviewed once.
create function public.rank_progress(p_student uuid default null)
returns table (
  rank public.level, next_rank public.level, since timestamptz,
  weeks smallint, min_weeks smallint,
  sets_done integer, min_sets smallint,
  acquired integer, min_acquired smallint,
  pass_score smallint, retake_days smallint,
  test_id uuid, open_attempt uuid, last_score smallint, retake_from timestamptz,
  eligible boolean
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_student uuid := coalesce(p_student, auth.uid());
  v_rank public.level;
begin
  if v_student is distinct from auth.uid()
     and not public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select s.level into v_rank from public.students s where s.id = v_student;
  if v_rank is null then return; end if;
  return query
  with req as (select * from public.rank_requirements where rank_requirements.rank = v_rank),
  since as (select public.rank_since(v_student) as at),
  done as (
    select count(*)::int as n from public.sets st
    where st.level = v_rank
      and exists (select 1 from public.prep_progress pp where pp.student_id = v_student and pp.set_id = st.id and pp.completed_at is not null)
      and exists (select 1 from public.practice_sessions ps where ps.student_id = v_student and ps.set_id = st.id and ps.status <> 'active')
      and exists (select 1 from public.cards c where c.student_id = v_student and c.set_id = st.id and c.kind = 'expression')
      and not exists (select 1 from public.cards c where c.student_id = v_student and c.set_id = st.id and c.kind = 'expression'
                      and not exists (select 1 from public.card_reviews r where r.card_id = c.id))
  ),
  learned as (
    select count(*)::int as n from public.student_items si
    left join public.vocab v on si.item_type = 'vocab' and v.id = si.item_id
    left join public.grammar g on si.item_type = 'grammar' and g.id = si.item_id
    where si.student_id = v_student and si.status = 'acquired'
      and coalesce(v.jlpt, g.jlpt) = public.rank_jlpt(v_rank)
  ),
  test as (select t.id from public.rank_tests t where t.rank = v_rank and t.status = 'published'),
  last as (
    select a.id, a.submitted_at, a.score, a.passed from public.rank_test_attempts a
    where a.student_id = v_student and a.rank = v_rank order by a.started_at desc limit 1
  ),
  calc as (
    select req.*, since.at as since_at,
      (floor(extract(epoch from now() - since.at) / 604800))::smallint as w,
      done.n as d, learned.n as l,
      (select id from test) as tid,
      (select id from last where submitted_at is null) as open_a,
      (select score from last where submitted_at is not null) as last_s,
      (select submitted_at + make_interval(days => req.retake_days) from last where submitted_at is not null and not passed) as retake
    from req, since, done, learned
  )
  select v_rank, public.next_rank(v_rank), calc.since_at,
    calc.w, calc.min_weeks, calc.d, calc.min_sets, calc.l, calc.min_acquired,
    calc.pass_score, calc.retake_days,
    calc.tid, calc.open_a, calc.last_s, calc.retake,
    (calc.w >= calc.min_weeks and calc.d >= calc.min_sets and calc.l >= calc.min_acquired
     and calc.tid is not null and (calc.retake is null or calc.retake <= now()))
  from calc;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['review_card_details(uuid[])', 'rank_progress(uuid)'] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function public.%s from anon', f);
      execute format('grant execute on function public.%s to authenticated, service_role', f);
    end if;
  end loop;
end $$;

------------------------------------------------------------------------------
-- Schedules: no briefs, lesson creation, weekly reports or payouts.
------------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobname) from cron.job where jobname in ('briefs', 'weekly-lessons', 'monthly');
    perform cron.unschedule(jobname) from cron.job where jobname = 'hourly';
    perform cron.schedule('hourly', '5 * * * *', 'select public.cron_hourly()');
  end if;
end $$;

-- Queued work of the removed kinds would only fail.
delete from public.jobs
where type in ('brief.generate', 'lesson.analyze', 'lesson.cards', 'recording.process', 'report.weekly',
               'payouts.calculate')
  and status in ('queued', 'failed');
