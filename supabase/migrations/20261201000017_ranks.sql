-- Ranks N5–N1: what a student must do at a rank before taking its final test, the tests themselves
-- (answers kept apart from the questions), attempts, teacher recommendations and promotions.
-- A rank is meant to take months: time at the rank, finished sets, learned items at that JLPT level,
-- a teacher's recommendation and a final test all count, so a rank stays close to real ability.

create or replace function public.rank_jlpt(r public.level) returns smallint
language sql immutable set search_path = public as $$
  select case r when 'n5' then 5 when 'n4' then 4 when 'n3' then 3 when 'n2' then 2 else 1 end::smallint;
$$;
create or replace function public.next_rank(r public.level) returns public.level
language sql immutable set search_path = public as $$
  select case r when 'n5' then 'n4' when 'n4' then 'n3' when 'n3' then 'n2' when 'n2' then 'n1' else null end::public.level;
$$;

-- Tunable by admins. Defaults are deliberately long (about 2h15m of study a week).
create table public.rank_requirements (
  rank public.level primary key,
  min_weeks smallint not null,         -- weeks at the rank before the final test opens
  min_sets smallint not null,          -- sets at this rank with all four steps done
  min_acquired smallint not null,      -- learned words and grammar of this JLPT level
  needs_teacher_ok boolean not null default true,
  pass_score smallint not null default 80 check (pass_score between 1 and 100),
  retake_days smallint not null default 14,
  updated_at timestamptz not null default now()
);
insert into public.rank_requirements (rank, min_weeks, min_sets, min_acquired) values
  ('n5', 24, 20, 120), ('n4', 36, 30, 180), ('n3', 48, 40, 240), ('n2', 72, 60, 320), ('n1', 96, 80, 400);

create table public.rank_tests (
  id uuid primary key default gen_random_uuid(),
  rank public.level not null,
  title text not null,
  -- [{ "id": "q1", "section": "vocabulary"|"grammar"|"reading"|"listening", "prompt": "...", "passage": "...", "choices": ["..", ".."] }]
  questions jsonb not null default '[]',
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index rank_tests_one_published on public.rank_tests (rank) where status = 'published';

-- The answer key: { "q1": 2, ... } (index of the right choice). Staff only; grading happens in submit_rank_test.
create table public.rank_test_keys (
  test_id uuid primary key references public.rank_tests (id) on delete cascade,
  answers jsonb not null default '{}'
);

create table public.rank_test_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  test_id uuid not null references public.rank_tests (id),
  rank public.level not null,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  answers jsonb,
  score smallint,
  passed boolean
);
create index rank_test_attempts_student_idx on public.rank_test_attempts (student_id, started_at desc);

-- A teacher (or lead) says the student is ready for the final test of their rank.
create table public.rank_endorsements (
  student_id uuid not null references public.students (id) on delete cascade,
  rank public.level not null,
  endorsed_by uuid not null references public.profiles (id),
  note text,
  created_at timestamptz not null default now(),
  primary key (student_id, rank)
);

create table public.rank_history (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  from_rank public.level,
  to_rank public.level not null,
  attempt_id uuid references public.rank_test_attempts (id),
  reason text not null default 'test' check (reason in ('placement', 'test', 'staff')),
  created_at timestamptz not null default now()
);
create index rank_history_student_idx on public.rank_history (student_id, created_at desc);

-- When the student reached their current rank: the last promotion, or when they joined.
create or replace function public.rank_since(p_student uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select h.created_at from public.rank_history h join public.students s on s.id = h.student_id
     where h.student_id = p_student and h.to_rank = s.level order by h.created_at desc limit 1),
    (select created_at from public.students where id = p_student));
$$;

-- Progress towards the current rank's final test. Callable for oneself, or by staff for a student they may see.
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
      and exists (select 1 from public.lesson_attendance la join public.lessons l on l.id = la.lesson_id
                  where la.student_id = v_student and la.attended and l.set_id = st.id)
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

-- Start (or resume) the final test of one's own rank. Returns the attempt; the questions come from rank_tests.
create or replace function public.start_rank_test() returns uuid
language plpgsql security definer set search_path = public as $$
declare
  p record;
  v_id uuid;
begin
  select * into p from public.rank_progress(auth.uid());
  if p.open_attempt is not null then return p.open_attempt; end if;
  if p.rank is null or not p.eligible then
    raise exception 'the final test is not open yet' using errcode = '42501';
  end if;
  insert into public.rank_test_attempts (student_id, test_id, rank) values (auth.uid(), p.test_id, p.rank) returning id into v_id;
  return v_id;
end;
$$;

-- Grade an attempt against the key; on a pass, move the student up one rank.
create or replace function public.submit_rank_test(p_attempt uuid, p_answers jsonb)
returns table (score smallint, passed boolean, new_rank public.level)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  a public.rank_test_attempts;
  v_key jsonb;
  v_total int;
  v_right int;
  v_score smallint;
  v_pass boolean;
  v_next public.level;
begin
  select * into a from public.rank_test_attempts where id = p_attempt for update;
  if not found or a.student_id <> auth.uid() then raise exception 'not your attempt' using errcode = '42501'; end if;
  if a.submitted_at is not null then raise exception 'already submitted'; end if;
  select answers into v_key from public.rank_test_keys where test_id = a.test_id;
  select count(*) into v_total from jsonb_object_keys(coalesce(v_key, '{}'));
  if v_total = 0 then raise exception 'the test has no answer key'; end if;
  select count(*) into v_right from jsonb_each(v_key) k where p_answers -> k.key = k.value;
  v_score := round(100.0 * v_right / v_total);
  v_pass := v_score >= (select pass_score from public.rank_requirements where rank = a.rank);
  update public.rank_test_attempts set submitted_at = now(), answers = p_answers, score = v_score, passed = v_pass where id = a.id;
  if v_pass then
    v_next := public.next_rank(a.rank);
    if v_next is not null then
      perform set_config('app.rank_promotion', a.student_id::text, true);
      update public.students set level = v_next where id = a.student_id;
      perform set_config('app.rank_promotion', '', true);
      insert into public.rank_history (student_id, from_rank, to_rank, attempt_id) values (a.student_id, a.rank, v_next, a.id);
      perform public.notify_user(r.user_id, 'rank_promoted', jsonb_build_object('student_id', a.student_id, 'to', v_next))
      from public.user_roles r where r.role in ('support', 'lead_teacher');
    end if;
    perform public.notify_user(a.student_id, 'rank_test_passed', jsonb_build_object('rank', a.rank, 'score', v_score));
  end if;
  return query select v_score, v_pass, v_next;
end;
$$;

-- Students may not change their own rank; promotion goes through submit_rank_test, which marks the one
-- student it moves. Other changes (placement, staff) are recorded in rank_history.
create or replace function public.guard_students()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null
     and not public.has_any_app_role(array['support', 'admin']::public.app_role[])
     and coalesce(current_setting('app.rank_promotion', true), '') <> new.id::text
     and (new.level is distinct from old.level or new.status is distinct from old.status) then
    raise exception 'only support or admin can change level or status';
  end if;
  return new;
end;
$$;

create or replace function public.record_rank_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.level is distinct from old.level and new.level is not null
     and coalesce(current_setting('app.rank_promotion', true), '') <> new.id::text then
    insert into public.rank_history (student_id, from_rank, to_rank, reason)
    values (new.id, old.level, new.level, case when old.level is null then 'placement' else 'staff' end);
  end if;
  return new;
end;
$$;
revoke all on function public.record_rank_change() from public;
create trigger students_rank_history after update of level on public.students
  for each row execute function public.record_rank_change();

-- RLS
alter table public.rank_requirements enable row level security;
alter table public.rank_tests enable row level security;
alter table public.rank_test_keys enable row level security;
alter table public.rank_test_attempts enable row level security;
alter table public.rank_endorsements enable row level security;
alter table public.rank_history enable row level security;

create policy rank_requirements_read on public.rank_requirements for select to authenticated using (true);
create policy rank_requirements_admin on public.rank_requirements for all to authenticated
  using (public.has_app_role('admin')) with check (public.has_app_role('admin'));

create policy rank_tests_read on public.rank_tests for select to authenticated
  using (status = 'published' or public.is_set_editor());
create policy rank_tests_write on public.rank_tests for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());
create policy rank_test_keys_staff on public.rank_test_keys for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());

create policy rank_attempts_read on public.rank_test_attempts for select to authenticated
  using (student_id = auth.uid() or public.teaches_student(student_id)
         or public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[]));

create policy rank_endorsements_read on public.rank_endorsements for select to authenticated
  using (student_id = auth.uid() or public.teaches_student(student_id)
         or public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[]));
create policy rank_endorsements_write on public.rank_endorsements for insert to authenticated
  with check (endorsed_by = auth.uid()
              and (public.teaches_student(student_id) or public.has_any_app_role(array['lead_teacher', 'admin']::public.app_role[]))
              and rank = (select level from public.students where id = student_id));
create policy rank_endorsements_withdraw on public.rank_endorsements for delete to authenticated
  using (endorsed_by = auth.uid() or public.has_any_app_role(array['lead_teacher', 'admin']::public.app_role[]));

create policy rank_history_read on public.rank_history for select to authenticated
  using (student_id = auth.uid() or public.teaches_student(student_id)
         or public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[]));

-- Attempts and promotions change only through the functions above.
revoke insert, update, delete on public.rank_test_attempts, public.rank_history from authenticated;

do $$
declare f text;
begin
  foreach f in array array['rank_progress(uuid)', 'start_rank_test()', 'submit_rank_test(uuid, jsonb)', 'rank_since(uuid)'] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function public.%s from anon', f);
      execute format('grant execute on function public.%s to authenticated, service_role', f);
    end if;
  end loop;
end $$;
