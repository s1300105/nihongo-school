-- XP, the daily goal, leagues, the shop and achievements are gone (app-149, decided 2026-12-25): cucumbers and the streak
-- stay. A day of the streak is now a day studied, not a day with XP. Nothing earns XP, joins a league or reaches an
-- achievement any more; the old tables and their rows are kept. The functions only the old pages call go in a later
-- migration, once the app without those pages is live.

-- The days a student studied: a lesson, review, quiz, call, meeting or gate test finished.
create table public.study_days (
  student_id uuid not null references public.students (id) on delete cascade,
  day date not null,                              -- the student's day
  last_at timestamptz not null default now(),     -- the last thing finished that day
  primary key (student_id, day)
);
alter table public.study_days enable row level security;
create policy study_days_own on public.study_days for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('admin'));
grant select on public.study_days to authenticated;
grant all on public.study_days to service_role;
revoke insert, update, delete, truncate on public.study_days from authenticated;

-- Until now those were the days with XP: every streak goes on.
insert into public.study_days (student_id, day, last_at)
select student_id, day, max(created_at) from public.xp_events group by student_id, day;

-- Marks today as studied. A missed day before it is covered by the streak freezes a student still holds, when there
-- are enough of them for the whole gap.
create function public.mark_studied(p_student uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_today date := public.local_day(p_student);
  v_last date;
  v_gap integer;
  v_freezes smallint;
begin
  select streak_freezes into v_freezes from public.students where id = p_student for update;
  if v_freezes > 0 and not exists (select 1 from public.study_days where student_id = p_student and day = v_today) then
    select max(day) into v_last from (
      select day from public.study_days where student_id = p_student and day < v_today
      union all select day from public.streak_freezes_used where student_id = p_student and day < v_today
    ) d;
    v_gap := v_today - v_last - 1;
    if v_gap between 1 and v_freezes then
      insert into public.streak_freezes_used (student_id, day)
      select p_student, d::date from generate_series(v_last + 1, v_today - 1, interval '1 day') d
      on conflict do nothing;
      update public.students set streak_freezes = streak_freezes - v_gap where id = p_student;
    end if;
  end if;
  insert into public.study_days (student_id, day) values (p_student, v_today)
  on conflict (student_id, day) do update set last_at = now();
end;
$$;

-- What a finished activity gives back to the app, for the reward screen. (The last line is for a page opened before
-- the new app, which still looks for them.)
create function public.reward_summary(p_student uuid, p_coins integer, p_streak_before integer) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'coins', p_coins,
    'streak', public.streak_of(p_student),
    'streak_before', p_streak_before,
    'xp', 0, 'today_xp', 0, 'daily_goal', 1, 'achievements', '[]'::jsonb
  );
$$;

-- The last 7 days (the student's days), oldest first, and which of them were studied.
create function public.my_week() returns table (day date, studied boolean)
language sql stable security definer set search_path = public as $$
  select d::date, exists (select 1 from public.study_days s where s.student_id = auth.uid() and s.day = d::date)
  from generate_series(public.local_day(auth.uid()) - 6, public.local_day(auth.uid()), interval '1 day') d
  order by 1;
$$;

revoke all on function public.mark_studied(uuid) from public;
revoke all on function public.reward_summary(uuid, integer, integer) from public;
revoke all on function public.my_week() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.study_days from anon;
    revoke all on function public.mark_studied(uuid) from anon, authenticated;
    revoke all on function public.reward_summary(uuid, integer, integer) from anon, authenticated;
    revoke all on function public.my_week() from anon;
    grant execute on function public.mark_studied(uuid) to service_role;
    grant execute on function public.my_week() to authenticated, service_role;
  end if;
  -- (no league week to close on Mondays any more)
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'leagues';
  end if;
end $$;

-- The shop is closed: a page opened before the new app can no longer spend cucumbers on something that does nothing.
create or replace function public.buy(p_item text) returns integer
language plpgsql security definer set search_path = public as $$
begin
  raise exception 'the shop is closed' using errcode = 'P0001';
end;
$$;

-- Finish a place lesson: 5 cucumbers (10 without a slip), a day studied, and one more meeting for each
-- syllabus item the lesson showed (p_items: codes, repeated as often as they came up; unknown codes are ignored).
create or replace function public.finish_place_lesson(p_run uuid, p_correct integer, p_total integer, p_items text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_run public.place_runs;
  v_rank public.level;
  v_coins integer;
  v_streak integer := public.streak_of(auth.uid());
begin
  select * into v_run from public.place_runs where id = p_run and student_id = auth.uid() for update;
  if v_run.id is null then raise exception 'no such lesson run' using errcode = '42501'; end if;
  if v_run.finished_at is not null then raise exception 'already finished' using errcode = 'P0001'; end if;
  if p_total not between 1 and 60 or p_correct not between 0 and p_total then
    raise exception 'bad result' using errcode = '22023';
  end if;
  if coalesce(array_length(p_items, 1), 0) > 500 then
    raise exception 'too many items' using errcode = '22023';
  end if;
  select rank into v_rank from public.syllabus_places where id = v_run.place_id;
  v_coins := 5 + case when p_correct = p_total then 5 else 0 end;
  update public.place_runs set finished_at = now(), total = p_total, correct = p_correct where id = p_run;
  insert into public.coin_events (student_id, amount, reason, ref) values (auth.uid(), v_coins, 'lesson', p_run::text);
  insert into public.item_exposures (student_id, rank, code, seen, last_seen_at)
  select auth.uid(), v_rank, c.code, count(*), now()
  from unnest(coalesce(p_items, '{}')) c(code)
  where exists (select 1 from public.syllabus_items i where i.rank = v_rank and i.code = c.code)
  group by c.code
  on conflict (student_id, rank, code) do update
    set seen = public.item_exposures.seen + excluded.seen, last_seen_at = excluded.last_seen_at;
  perform public.mark_studied(auth.uid());
  return public.reward_summary(auth.uid(), v_coins, v_streak);
end;
$$;

-- Finish a memory review: a day studied, and 5 cucumbers when every homework mistake was fixed (the first three
-- reviews of a day). The memory itself is written by the server.
create or replace function public.finish_memory_review(p_rank public.level, p_correct integer, p_total integer,
                                            p_homework_fixed integer, p_homework_total integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_review uuid;
  v_today date;
  v_before integer;
  v_coins integer := 0;
  v_streak integer;
begin
  if auth.uid() is null or not exists (select 1 from public.students where id = auth.uid()) then
    raise exception 'only students play' using errcode = '42501';
  end if;
  if p_total not between 1 and 60 or p_correct not between 0 and p_total
     or p_homework_total not between 0 and 5 or p_homework_fixed not between 0 and p_homework_total then
    raise exception 'bad result' using errcode = '22023';
  end if;
  v_streak := public.streak_of(auth.uid());
  v_today := public.local_day(auth.uid());
  select count(*) into v_before from public.memory_reviews where student_id = auth.uid() and day = v_today;
  insert into public.memory_reviews (student_id, rank, correct, total, homework_total, homework_fixed, day)
  values (auth.uid(), p_rank, p_correct, p_total, p_homework_total, p_homework_fixed, v_today) returning id into v_review;
  if v_before < 3 then
    if p_homework_total > 0 and p_homework_fixed = p_homework_total then
      v_coins := 5;
      insert into public.coin_events (student_id, amount, reason, ref) values (auth.uid(), v_coins, 'homework', v_review::text);
    end if;
    update public.memory_reviews set coins = v_coins where id = v_review;
  end if;
  perform public.mark_studied(auth.uid());
  return public.reward_summary(auth.uid(), v_coins, v_streak);
end;
$$;

-- Finish a word quiz: a day studied, and its words met. (No cucumbers.)
create or replace function public.finish_word_quiz(p_rank public.level, p_correct integer, p_total integer, p_items text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_streak integer;
begin
  if auth.uid() is null or not exists (select 1 from public.students where id = auth.uid()) then
    raise exception 'only students play' using errcode = '42501';
  end if;
  if p_total not between 1 and 50 or p_correct not between 0 and p_total then
    raise exception 'bad result' using errcode = '22023';
  end if;
  if coalesce(array_length(p_items, 1), 0) > 100 then
    raise exception 'too many items' using errcode = '22023';
  end if;
  v_streak := public.streak_of(auth.uid());
  insert into public.speed_rounds (student_id, rank, correct, total, day, kind)
  values (auth.uid(), p_rank, p_correct, p_total, public.local_day(auth.uid()), 'quiz');
  -- Words of the syllabus count as met; words from the level lists are not syllabus items and are skipped.
  insert into public.item_exposures (student_id, rank, code, seen, last_seen_at)
  select auth.uid(), p_rank, c.code, count(*), now()
  from unnest(coalesce(p_items, '{}')) c(code)
  where exists (select 1 from public.syllabus_items i where i.rank = p_rank and i.code = c.code)
  group by c.code
  on conflict (student_id, rank, code) do update
    set seen = public.item_exposures.seen + excluded.seen, last_seen_at = excluded.last_seen_at;
  perform public.mark_studied(auth.uid());
  return public.reward_summary(auth.uid(), 0, v_streak);
end;
$$;

-- Finish a call: p_said of the p_total turns were said (or tapped) right. A place's call opens once its third lesson is
-- done. The first time gives 10 cucumbers; every time is a day studied.
create or replace function public.finish_call(p_place uuid, p_said integer, p_total integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_run uuid;
  v_first boolean;
  v_coins integer := 0;
  v_streak integer;
begin
  if auth.uid() is null or not exists (select 1 from public.students where id = auth.uid()) then
    raise exception 'only students play' using errcode = '42501';
  end if;
  if not exists (select 1 from public.syllabus_content where place_id = p_place and content ? 'call') then
    raise exception 'no such call' using errcode = '42501';
  end if;
  if not exists (select 1 from public.place_runs where student_id = auth.uid() and place_id = p_place and lesson = 3 and finished_at is not null) then
    raise exception 'the place is not done yet' using errcode = '42501';
  end if;
  if p_total not between 1 and 10 or p_said not between 0 and p_total then
    raise exception 'bad result' using errcode = '22023';
  end if;
  v_streak := public.streak_of(auth.uid());
  v_first := not exists (select 1 from public.call_runs where student_id = auth.uid() and place_id = p_place);
  insert into public.call_runs (student_id, place_id, said, total, day)
  values (auth.uid(), p_place, p_said, p_total, public.local_day(auth.uid())) returning id into v_run;
  if v_first then
    v_coins := 10;
    insert into public.coin_events (student_id, amount, reason, ref) values (auth.uid(), v_coins, 'call', v_run::text);
  end if;
  update public.call_runs set coins = v_coins where id = v_run;
  perform public.mark_studied(auth.uid());
  return public.reward_summary(auth.uid(), v_coins, v_streak);
end;
$$;

-- Finish a meeting: p_said of the p_total turns were said (or tapped) right. A place's meeting opens once its third
-- lesson is done. The first time gives 10 cucumbers; every time is a day studied.
create or replace function public.finish_meet(p_place uuid, p_said integer, p_total integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_run uuid;
  v_first boolean;
  v_coins integer := 0;
  v_streak integer;
begin
  if auth.uid() is null or not exists (select 1 from public.students where id = auth.uid()) then
    raise exception 'only students play' using errcode = '42501';
  end if;
  if not exists (select 1 from public.syllabus_content where place_id = p_place and content ? 'meet') then
    raise exception 'no such meeting' using errcode = '42501';
  end if;
  if not exists (select 1 from public.place_runs where student_id = auth.uid() and place_id = p_place and lesson = 3 and finished_at is not null) then
    raise exception 'the place is not done yet' using errcode = '42501';
  end if;
  if p_total not between 1 and 10 or p_said not between 0 and p_total then
    raise exception 'bad result' using errcode = '22023';
  end if;
  v_streak := public.streak_of(auth.uid());
  v_first := not exists (select 1 from public.meet_runs where student_id = auth.uid() and place_id = p_place);
  insert into public.meet_runs (student_id, place_id, said, total, day)
  values (auth.uid(), p_place, p_said, p_total, public.local_day(auth.uid())) returning id into v_run;
  if v_first then
    v_coins := 10;
    insert into public.coin_events (student_id, amount, reason, ref) values (auth.uid(), v_coins, 'meet', v_run::text);
  end if;
  update public.meet_runs set coins = v_coins where id = v_run;
  perform public.mark_studied(auth.uid());
  return public.reward_summary(auth.uid(), v_coins, v_streak);
end;
$$;

-- Finish a gate's test (called by the server, which scores the answers against the stored test): p_words, p_grammar
-- and p_reading right in each part, p_wrong the questions answered wrong, p_missed their items. 24 or more passes.
-- The first pass: 50 cucumbers, and the student's rank moves up (never down). Every try is a day studied. The
-- student's row is locked first, so two saves at once cannot both be the first pass.
create or replace function public.finish_gate_test(p_student uuid, p_test uuid, p_words integer, p_grammar integer, p_reading integer,
                                        p_wrong integer[] default '{}', p_missed jsonb default '[]') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_test public.gate_tests;
  v_run uuid;
  v_passed boolean;
  v_first boolean;
  v_coins integer := 0;
  v_streak integer;
  v_level public.level;
  v_state text;
begin
  perform 1 from public.students where id = p_student for update;
  if not found then
    raise exception 'only students play' using errcode = '42501';
  end if;
  select * into v_test from public.gate_tests where id = p_test and student_id = p_student for update;
  if not found or v_test.finished_at is not null then
    raise exception 'no such test' using errcode = '42501';
  end if;
  if p_words not between 0 and (select count(*) from jsonb_array_elements_text(v_test.parts) x where x = 'words')
     or p_grammar not between 0 and (select count(*) from jsonb_array_elements_text(v_test.parts) x where x = 'grammar')
     or p_reading not between 0 and (select count(*) from jsonb_array_elements_text(v_test.parts) x where x = 'reading')
     or jsonb_typeof(coalesce(p_missed, '[]')) <> 'array' or jsonb_array_length(coalesce(p_missed, '[]')) > 60
     or coalesce(array_length(p_wrong, 1), 0) > 40 then
    raise exception 'bad result' using errcode = '22023';
  end if;
  v_state := public.gate_state_of(p_student, v_test.rank);
  if v_state <> 'open' then
    raise exception 'the gate is not open: %', v_state using errcode = '42501';
  end if;
  update public.gate_tests set finished_at = now() where id = p_test;
  v_streak := public.streak_of(p_student);
  v_passed := p_words + p_grammar + p_reading >= 24;
  v_first := v_passed and not exists (select 1 from public.gate_runs where student_id = p_student and rank = v_test.rank and passed);
  insert into public.gate_runs (student_id, rank, test_id, words, grammar, reading, passed, wrong, missed, day)
  values (p_student, v_test.rank, p_test, p_words, p_grammar, p_reading, v_passed, coalesce(p_wrong, '{}'),
          coalesce(p_missed, '[]'), public.local_day(p_student))
  returning id into v_run;
  if v_first then
    v_coins := 50;
    insert into public.coin_events (student_id, amount, reason, ref) values (p_student, v_coins, 'gate', v_run::text);
    update public.gate_runs set coins = v_coins where id = v_run;
    -- Up a rank, never down (a student placed higher keeps their rank).
    select level into v_level from public.students where id = p_student;
    if v_level is null or v_level <= v_test.rank then
      update public.students set level = public.rank_after(v_test.rank) where id = p_student;
    end if;
  end if;
  perform public.mark_studied(p_student);
  return public.reward_summary(p_student, v_coins, v_streak)
    || jsonb_build_object('run', v_run, 'passed', v_passed, 'first', v_first);
end;
$$;

-- Starts a student over: as before, and with p_game the days they studied too.
create or replace function public.admin_reset_progress(p_student uuid, p_game boolean default false)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.require_admin();
  if not exists (select 1 from public.students where id = p_student) then
    raise exception 'no such student';
  end if;
  delete from public.place_runs where student_id = p_student;
  delete from public.item_exposures where student_id = p_student;
  delete from public.item_memory where student_id = p_student;
  delete from public.memory_reviews where student_id = p_student;
  delete from public.speed_rounds where student_id = p_student;
  delete from public.call_runs where student_id = p_student;
  delete from public.meet_runs where student_id = p_student;
  delete from public.gate_runs where student_id = p_student;
  delete from public.gate_tests where student_id = p_student;
  if p_game then
    delete from public.study_days where student_id = p_student;
    delete from public.xp_events where student_id = p_student;
    delete from public.coin_events where student_id = p_student;
    delete from public.streak_freezes_used where student_id = p_student;
    delete from public.student_achievements where student_id = p_student;
    delete from public.league_members where student_id = p_student;
    update public.students set streak_freezes = 0, xp_boost_until = null, league_tier = 0 where id = p_student;
  end if;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'reset_progress', 'student', p_student, jsonb_build_object('game', p_game));
end;
$$;

-- Every account, with where it stands: the admin's student list.
create or replace function public.admin_students()
returns table (
  id uuid, name text, email text, level public.level, status public.student_status, is_admin boolean,
  joined timestamptz, last_active timestamptz, xp_total integer, xp_week integer, streak integer,
  lessons_done integer, places_done integer, items_met integer, items_due integer
)
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.require_admin();
  return query
  select
    p.id, p.display_name, u.email::text, s.level, s.status,
    exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin'),
    p.created_at,
    greatest(
      (select max(d.last_at) from public.study_days d where d.student_id = p.id),
      (select max(pr.started_at) from public.place_runs pr where pr.student_id = p.id)
    ),
    (select coalesce(sum(x.amount), 0) from public.xp_events x where x.student_id = p.id)::int,
    (select coalesce(sum(x.amount), 0) from public.xp_events x
      where x.student_id = p.id and x.day >= date_trunc('week', now() at time zone 'utc')::date)::int,
    public.streak_of(p.id),
    (select count(distinct (pr.place_id, pr.lesson)) from public.place_runs pr
      where pr.student_id = p.id and pr.finished_at is not null)::int,
    (select count(*) from (
      select pr.place_id from public.place_runs pr
      where pr.student_id = p.id and pr.finished_at is not null
      group by pr.place_id having count(distinct pr.lesson) >= 3) d)::int,
    (select count(*) from public.item_exposures e where e.student_id = p.id and e.seen > 0)::int,
    (select count(*) from public.item_memory m where m.student_id = p.id and m.due_at <= now())::int
  from public.profiles p
  left join public.students s on s.id = p.id
  left join auth.users u on u.id = p.id
  order by p.created_at desc;
end;
$$;

-- The streak: days in a row studied (or covered by a freeze), ending today, or yesterday while today
-- has nothing yet.
create or replace function public.streak_of(p_student uuid) returns integer
language plpgsql stable security definer set search_path = public as $$
declare
  v_today date := public.local_day(p_student);
  v_day date;
  v_n integer := 0;
begin
  v_day := v_today;
  if not exists (select 1 from public.study_days where student_id = p_student and day = v_today) then
    v_day := v_today - 1;
  end if;
  loop
    exit when not exists (select 1 from public.study_days where student_id = p_student and day = v_day)
          and not exists (select 1 from public.streak_freezes_used where student_id = p_student and day = v_day);
    v_n := v_n + 1;
    v_day := v_day - 1;
  end loop;
  return v_n;
end;
$$;

-- What the top bar and the home page show: the streak, cucumbers, whether they studied today.
-- (The XP, goal and league columns stay until the app that reads them is gone.)
create or replace function public.my_game()
returns table (
  streak integer, today_xp integer, daily_goal smallint, total_xp integer, coins integer,
  streak_freezes smallint, xp_boost_until timestamptz, league_tier smallint, week_xp integer, practiced_today boolean
)
language sql stable security definer set search_path = public as $$
  select public.streak_of(s.id),
    coalesce((select sum(amount) from public.xp_events x where x.student_id = s.id and x.day = public.local_day(s.id)), 0)::int,
    s.daily_goal,
    coalesce((select sum(amount) from public.xp_events x where x.student_id = s.id), 0)::int,
    public.coins_of(s.id),
    s.streak_freezes,
    s.xp_boost_until,
    s.league_tier,
    coalesce((select sum(amount) from public.xp_events x where x.student_id = s.id
              and x.created_at >= public.league_week()::timestamp at time zone 'UTC'), 0)::int,
    exists (select 1 from public.study_days d where d.student_id = s.id and d.day = public.local_day(s.id))
  from public.students s where s.id = auth.uid();
$$;
