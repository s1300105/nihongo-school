-- Lives: one lesson with a teacher at the end of each unit, booked by the student.
-- Teachers open times (a lesson with no group). A student who has done every lesson of a unit books one
-- and picks the unit; others on the same unit may join until it is full. The path does not wait for it:
-- a student can go on with up to two Lives still to do.

alter table public.lessons alter column group_id drop not null;
alter table public.lessons
  add column unit_id uuid references public.units (id) on delete set null,
  add column capacity smallint not null default 4 check (capacity between 1 and 8),
  add column meeting_url text check (meeting_url is null or meeting_url ~ '^https://');
create index lessons_unit_idx on public.lessons (unit_id) where unit_id is not null;
create unique index lessons_slot_unique on public.lessons (teacher_id, starts_at) where group_id is null;
alter table public.lessons add constraint lessons_group_or_teacher check (group_id is not null or teacher_id is not null);

alter table public.drills add column lesson_id uuid references public.lessons (id) on delete set null;

create table public.lesson_bookings (
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  unit_id uuid not null references public.units (id) on delete cascade,
  booked_at timestamptz not null default now(),
  primary key (lesson_id, student_id)
);
create index lesson_bookings_student_idx on public.lesson_bookings (student_id);
alter table public.lesson_bookings enable row level security;

create or replace function public.booked_lesson(lid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.lesson_bookings where lesson_id = lid and student_id = auth.uid());
$$;

-- Teachers see their students: group members and those who booked one of their lessons.
create or replace function public.teaches_student(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.group_members gm
    where gm.student_id = sid
      and (gm.left_on is null or gm.left_on >= current_date - 30)
      and public.teaches_group(gm.group_id)
  ) or exists (
    select 1 from public.lesson_bookings b join public.lessons l on l.id = b.lesson_id
    where b.student_id = sid and l.teacher_id = auth.uid() and l.starts_at > now() - interval '60 days'
  );
$$;

drop policy lessons_read on public.lessons;
create policy lessons_read on public.lessons for select to authenticated using (
  public.is_group_member(group_id) or public.booked_lesson(id) or public.teaches_lesson(id)
  or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[])
);

drop policy feedback_own on public.lesson_feedback;
create policy feedback_own on public.lesson_feedback for all to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid()
              and exists (select 1 from public.lessons l where l.id = lesson_id
                          and (public.is_group_member(l.group_id) or public.booked_lesson(l.id))));

create policy bookings_read on public.lesson_bookings for select to authenticated using (
  student_id = auth.uid() or public.teaches_lesson(lesson_id)
  or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[])
);
grant select on public.lesson_bookings to authenticated;

-- Who is in a Live, for its teacher and staff (teachers cannot read students' profiles directly).
create or replace function public.live_roster(p_lesson uuid)
returns table (student_id uuid, display_name text)
language sql stable security definer set search_path = public as $$
  select b.student_id, p.display_name
  from public.lesson_bookings b join public.profiles p on p.id = b.student_id
  where b.lesson_id = p_lesson
    and (public.teaches_lesson(p_lesson) or public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[]))
  order by b.booked_at, b.student_id;
$$;

-- Has the student done every lesson of the unit (prepared and practised each set)?
create or replace function public.unit_lessons_done(p_student uuid, p_unit uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select u.lessons > 0 and (
    select count(*) from public.sets st
    where st.unit_id = u.id and st.status = 'published' and st.unit_lesson between 1 and u.lessons
      and exists (select 1 from public.prep_progress pp where pp.student_id = p_student and pp.set_id = st.id and pp.completed_at is not null)
      and exists (select 1 from public.practice_sessions ps where ps.student_id = p_student and ps.set_id = st.id and ps.status <> 'active')
  ) >= u.lessons
  from public.units u where u.id = p_unit;
$$;

-- Times the caller can book for a unit: open, in the next three weeks, not full, empty or on that unit.
create or replace function public.open_lives(p_unit uuid)
returns table (lesson_id uuid, starts_at timestamptz, teacher_id uuid, teacher_name text, capacity smallint, booked integer, same_unit boolean)
language sql stable security definer set search_path = public as $$
  select l.id, l.starts_at, l.teacher_id, p.display_name, l.capacity,
         (select count(*)::int from public.lesson_bookings b where b.lesson_id = l.id),
         l.unit_id is not null
  from public.lessons l
  join public.profiles p on p.id = l.teacher_id
  where l.group_id is null and l.status = 'scheduled'
    and l.starts_at > now() + interval '1 hour' and l.starts_at < now() + interval '21 days'
    and (l.unit_id is null or l.unit_id = p_unit)
    and (select count(*) from public.lesson_bookings b where b.lesson_id = l.id) < l.capacity
    and not exists (select 1 from public.lesson_bookings b where b.lesson_id = l.id and b.student_id = auth.uid())
    and exists (select 1 from public.students s join public.units u on u.id = p_unit
                where s.id = auth.uid() and s.level = u.rank)
  order by l.starts_at;
$$;

-- The caller's Lives: booked ones (upcoming or waiting for the teacher) and attended ones, per unit.
create or replace function public.my_lives()
returns table (lesson_id uuid, unit_id uuid, starts_at timestamptz, status public.lesson_status, teacher_name text, meeting_url text, attended boolean)
language sql stable security definer set search_path = public as $$
  select l.id, coalesce(l.unit_id, b.unit_id), l.starts_at, l.status, p.display_name, l.meeting_url,
         coalesce(a.attended, false)
  from public.lessons l
  left join public.lesson_bookings b on b.lesson_id = l.id and b.student_id = auth.uid()
  left join public.lesson_attendance a on a.lesson_id = l.id and a.student_id = auth.uid()
  left join public.profiles p on p.id = l.teacher_id
  where (b.student_id is not null or (a.attended and l.unit_id is not null))
    and l.status <> 'cancelled'
  order by l.starts_at;
$$;

create or replace function public.book_live(p_lesson uuid, p_unit uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  l public.lessons;
  v_rank public.level;
  v_taken integer;
begin
  select s.level into v_rank from public.students s where s.id = auth.uid();
  if v_rank is null or not exists (select 1 from public.units u where u.id = p_unit and u.rank = v_rank) then
    raise exception 'that unit is not at your rank' using errcode = '42501';
  end if;
  if not public.unit_lessons_done(auth.uid(), p_unit) then
    raise exception 'finish the unit''s lessons first' using errcode = '42501';
  end if;
  if exists (select 1 from public.lesson_attendance a join public.lessons x on x.id = a.lesson_id
             where a.student_id = auth.uid() and a.attended and x.unit_id = p_unit) then
    raise exception 'you have done this unit''s Live';
  end if;
  if exists (select 1 from public.lesson_bookings b join public.lessons x on x.id = b.lesson_id
             where b.student_id = auth.uid() and b.unit_id = p_unit and x.status <> 'cancelled'
               and x.starts_at > now() - interval '3 hours') then
    raise exception 'you have already booked a Live for this unit';
  end if;
  select * into l from public.lessons where id = p_lesson for update;
  if l.id is null or l.group_id is not null or l.status <> 'scheduled' or l.starts_at <= now() + interval '1 hour' then
    raise exception 'that time cannot be booked';
  end if;
  if l.unit_id is not null and l.unit_id <> p_unit then
    raise exception 'that time is for another unit';
  end if;
  select count(*) into v_taken from public.lesson_bookings where lesson_id = p_lesson;
  if v_taken >= l.capacity then
    raise exception 'that time is full';
  end if;
  update public.lessons set unit_id = p_unit, updated_at = now() where id = p_lesson and unit_id is null;
  insert into public.lesson_bookings (lesson_id, student_id, unit_id) values (p_lesson, auth.uid(), p_unit);
  perform public.notify_user(l.teacher_id, 'live_booked', jsonb_build_object('lesson_id', p_lesson, 'unit_id', p_unit));
end;
$$;

-- Cancel one's own booking, up to three hours before. An empty time is open to any unit again.
create or replace function public.cancel_live(p_lesson uuid)
returns void language plpgsql security definer set search_path = public as $$
declare l public.lessons;
begin
  select * into l from public.lessons where id = p_lesson for update;
  if l.id is null or not exists (select 1 from public.lesson_bookings where lesson_id = p_lesson and student_id = auth.uid()) then
    raise exception 'no such booking' using errcode = '42501';
  end if;
  if l.starts_at <= now() + interval '3 hours' then
    raise exception 'too late to cancel';
  end if;
  delete from public.lesson_bookings where lesson_id = p_lesson and student_id = auth.uid();
  if not exists (select 1 from public.lesson_bookings where lesson_id = p_lesson) then
    update public.lessons set unit_id = null, updated_at = now() where id = p_lesson;
  end if;
end;
$$;

-- Teachers open times for Lives (their own), and take back ones nobody booked.
create or replace function public.add_live_times(p_starts timestamptz[], p_capacity smallint default 4)
returns integer language plpgsql security definer set search_path = public as $$
declare t timestamptz; n integer := 0; k integer;
begin
  if not exists (select 1 from public.teachers where id = auth.uid()) then
    raise exception 'only teachers can open times' using errcode = '42501';
  end if;
  foreach t in array coalesce(p_starts, '{}') loop
    if t > now() + interval '1 hour' and t < now() + interval '60 days' then
      insert into public.lessons (group_id, teacher_id, starts_at, capacity)
      values (null, auth.uid(), t, greatest(1, least(8, coalesce(p_capacity, 4))))
      on conflict (teacher_id, starts_at) where group_id is null do nothing;
      get diagnostics k = row_count;
      n := n + k;
    end if;
  end loop;
  return n;
end;
$$;

create or replace function public.remove_live_time(p_lesson uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.lessons where id = p_lesson and group_id is null and teacher_id = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.lesson_bookings where lesson_id = p_lesson) then
    raise exception 'someone has booked this time';
  end if;
  delete from public.lessons where id = p_lesson;
end;
$$;

-- Teachers may pick review for students who booked their Live, and pick from any set of its unit.
drop function public.pick_for_review(uuid, uuid[], int[], text, text, text);
create or replace function public.pick_for_review(
  p_lesson uuid, p_students uuid[], p_positions int[] default '{}', p_front text default null, p_back text default null,
  p_note text default null, p_set uuid default null
) returns integer
language plpgsql security definer set search_path = public as $$
declare
  l public.lessons;
  v_set uuid;
  sid uuid;
  e record;
  n integer := 0;
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.can_pick_for(p_lesson) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into l from public.lessons where id = p_lesson;
  v_set := coalesce(p_set, l.set_id);
  if p_set is not null and p_set is distinct from l.set_id
     and not exists (select 1 from public.sets where id = p_set and unit_id = l.unit_id) then
    raise exception 'that set is not part of this lesson';
  end if;
  if v_set is null and cardinality(coalesce(p_positions, '{}')) > 0 then
    raise exception 'the lesson has no set';
  end if;
  if (nullif(btrim(coalesce(p_front, '')), '') is null) <> (nullif(btrim(coalesce(p_back, '')), '') is null) then
    raise exception 'a written card needs both sides';
  end if;
  foreach sid in array coalesce(p_students, '{}') loop
    if not exists (select 1 from public.group_members where group_id = l.group_id and student_id = sid)
       and not exists (select 1 from public.lesson_bookings where lesson_id = p_lesson and student_id = sid) then
      raise exception 'student % is not in this lesson', sid using errcode = '42501';
    end if;
    for e in
      select * from public.set_expressions where set_id = v_set and position = any (coalesce(p_positions, '{}'))
    loop
      insert into public.cards (student_id, kind, set_id, expression_position, front, back, due_at, picked_by, picked_at, pick_note, lesson_id)
      values (sid, 'expression', v_set, e.position, e.meaning_en, e.expression || '（' || e.reading || '）' || chr(10) || e.example_ja,
              now(), auth.uid(), now(), note, p_lesson)
      on conflict (student_id, set_id, expression_position) where kind = 'expression'
      do update set picked_by = excluded.picked_by, picked_at = now(), pick_note = excluded.pick_note,
                    lesson_id = excluded.lesson_id, due_at = least(public.cards.due_at, now());
      n := n + 1;
    end loop;
    if nullif(btrim(coalesce(p_front, '')), '') is not null then
      insert into public.cards (student_id, kind, set_id, front, back, due_at, picked_by, picked_at, pick_note, lesson_id)
      values (sid, 'note', v_set, left(btrim(p_front), 300), left(btrim(p_back), 500), now(), auth.uid(), now(), note, p_lesson);
      n := n + 1;
    end if;
    perform public.notify_user(sid, 'review_picked', jsonb_build_object('lesson_id', p_lesson));
  end loop;
  return n;
end;
$$;

-- A set is done when it is prepared, practised and every expression card has been reviewed once.
-- (Lessons now come once per unit, so they no longer count per set.)
create or replace function public.rank_progress(p_student uuid default null)
returns table (
  rank public.level, next_rank public.level, since timestamptz,
  weeks smallint, min_weeks smallint,
  sets_done integer, min_sets smallint,
  acquired integer, min_acquired smallint,
  teacher_ok boolean, needs_teacher_ok boolean,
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
     and not (public.teaches_student(v_student) or public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[])) then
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
      exists (select 1 from public.rank_endorsements e where e.student_id = v_student and e.rank = v_rank) as ok,
      (select id from test) as tid,
      (select id from last where submitted_at is null) as open_a,
      (select score from last where submitted_at is not null) as last_s,
      (select submitted_at + make_interval(days => req.retake_days) from last where submitted_at is not null and not passed) as retake
    from req, since, done, learned
  )
  select v_rank, public.next_rank(v_rank), calc.since_at,
    calc.w, calc.min_weeks, calc.d, calc.min_sets, calc.l, calc.min_acquired,
    calc.ok, calc.needs_teacher_ok, calc.pass_score, calc.retake_days,
    calc.tid, calc.open_a, calc.last_s, calc.retake,
    (calc.w >= calc.min_weeks and calc.d >= calc.min_sets and calc.l >= calc.min_acquired
     and (calc.ok or not calc.needs_teacher_ok) and calc.tid is not null
     and (calc.retake is null or calc.retake <= now()))
  from calc;
end;
$$;
comment on column public.rank_requirements.min_sets is 'sets at this rank prepared, practised and reviewed';

do $$
declare f text;
begin
  foreach f in array array['booked_lesson(uuid)', 'teaches_student(uuid)', 'live_roster(uuid)', 'unit_lessons_done(uuid, uuid)', 'open_lives(uuid)',
                           'my_lives()', 'book_live(uuid, uuid)', 'cancel_live(uuid)', 'add_live_times(timestamptz[], smallint)',
                           'remove_live_time(uuid)', 'pick_for_review(uuid, uuid[], int[], text, text, text, uuid)',
                           'rank_progress(uuid)'] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function public.%s from anon', f);
      execute format('grant execute on function public.%s to authenticated, service_role', f);
    end if;
  end loop;
end $$;
