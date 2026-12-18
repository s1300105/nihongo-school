-- The gates between regions (docs/ゲームと学び方.md, 関所): at the end of a rank's towns the student takes the tengu's
-- test. 30 questions in three parts (words, grammar, reading and listening); 24 right passes. The first pass moves the
-- student up a rank and gives a big reward. After a fail the gate opens again once a memory review is done. Each
-- try is saved here; written only by finish_gate_test.

create table public.gate_runs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  rank public.level not null,                 -- the rank whose gate it is (n5: the Spring Gate)
  words integer not null check (words between 0 and 10),
  grammar integer not null check (grammar between 0 and 10),
  reading integer not null check (reading between 0 and 10),
  passed boolean not null,
  missed jsonb not null default '[]',         -- the items of the questions answered wrong (codes), for the result
  xp integer not null default 0 check (xp >= 0),
  coins integer not null default 0 check (coins >= 0),
  day date not null,
  created_at timestamptz not null default now()
);
create index gate_runs_student_idx on public.gate_runs (student_id, rank, created_at);

alter table public.gate_runs enable row level security;
create policy gate_runs_own on public.gate_runs for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('admin'));
grant select on public.gate_runs to authenticated;
grant all on public.gate_runs to service_role;
revoke insert, update, delete, truncate on public.gate_runs from authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.gate_runs from anon;
  end if;
end $$;

-- An achievement for each gate passed.
alter table public.achievements drop constraint if exists achievements_metric_check;
alter table public.achievements add constraint achievements_metric_check
  check (metric in ('xp', 'streak', 'lessons', 'perfect', 'chats', 'reviews', 'podium', 'gates'));
insert into public.achievements (key, position, title, description, icon, metric, levels)
values ('gatekeeper', 8, 'Through the gate', 'Pass {n} of the tengu''s gates', 'gate', 'gates', '{1,2,3,4,5}')
on conflict (key) do nothing;

create or replace function public.achievement_metric(p_student uuid, p_metric text)
returns integer
language plpgsql stable security definer set search_path = public
as $$
begin
  return case p_metric
    when 'xp' then (select coalesce(sum(amount), 0) from public.xp_events where student_id = p_student)
    when 'streak' then public.streak_of(p_student)
    when 'lessons' then (select count(*) from public.place_runs where student_id = p_student and finished_at is not null)
    when 'perfect' then (select count(*) from public.place_runs where student_id = p_student and finished_at is not null and correct = total)
    when 'reviews' then (select coalesce(sum(total), 0) from public.memory_reviews where student_id = p_student)
    when 'podium' then (select count(*) from public.league_members where student_id = p_student and place <= 3)
    when 'gates' then (select count(distinct rank) from public.gate_runs where student_id = p_student and passed)
  end;
end;
$$;

-- The rank a gate leads to.
create function public.rank_after(p_rank public.level) returns public.level
language sql immutable set search_path = public as $$
  select case p_rank when 'n5' then 'n4'::public.level when 'n4' then 'n3' when 'n3' then 'n2' when 'n2' then 'n1' end;
$$;

-- Whether the caller may take a gate's test now, and if not, why: 'places' (the rank's last place is not done),
-- 'review' (the last try failed and no memory review has been done since). An admin may always take it.
create function public.gate_state(p_rank public.level) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  v_last_place uuid;
  v_last record;
begin
  if auth.uid() is null then
    return 'places';
  end if;
  select id into v_last_place from public.syllabus_places where rank = p_rank order by seq desc limit 1;
  if not public.has_app_role('admin') and (v_last_place is null or not exists (
    select 1 from public.place_runs
    where student_id = auth.uid() and place_id = v_last_place and lesson = 3 and finished_at is not null)) then
    return 'places';
  end if;
  select passed, created_at into v_last from public.gate_runs
  where student_id = auth.uid() and rank = p_rank order by created_at desc limit 1;
  if found and not v_last.passed and not public.has_app_role('admin') and not exists (
    select 1 from public.memory_reviews where student_id = auth.uid() and created_at >= v_last.created_at) then
    return 'review';
  end if;
  return 'open';
end;
$$;

-- Finish a gate's test: p_words, p_grammar and p_reading of 10 each answered right, p_missed the items of the
-- questions answered wrong. 24 or more passes. The first pass: 50 XP, 50 cucumbers, and the student's rank moves up
-- (never down). Other tries give no XP (the test is not a way to earn it).
create function public.finish_gate_test(p_rank public.level, p_words integer, p_grammar integer, p_reading integer,
                                        p_missed jsonb default '[]') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_run uuid;
  v_state text;
  v_passed boolean;
  v_first boolean;
  v_xp integer := 0;
  v_coins integer := 0;
  v_streak integer;
  v_level public.level;
  v_new jsonb;
begin
  if auth.uid() is null or not exists (select 1 from public.students where id = auth.uid()) then
    raise exception 'only students play' using errcode = '42501';
  end if;
  if public.rank_after(p_rank) is null then
    raise exception 'no such gate' using errcode = '22023';
  end if;
  if p_words not between 0 and 10 or p_grammar not between 0 and 10 or p_reading not between 0 and 10
     or jsonb_typeof(coalesce(p_missed, '[]')) <> 'array' or jsonb_array_length(coalesce(p_missed, '[]')) > 30 then
    raise exception 'bad result' using errcode = '22023';
  end if;
  v_state := public.gate_state(p_rank);
  if v_state <> 'open' then
    raise exception 'the gate is not open: %', v_state using errcode = '42501';
  end if;
  v_streak := public.streak_of(auth.uid());
  v_passed := p_words + p_grammar + p_reading >= 24;
  v_first := v_passed and not exists (select 1 from public.gate_runs where student_id = auth.uid() and rank = p_rank and passed);
  insert into public.gate_runs (student_id, rank, words, grammar, reading, passed, missed, day)
  values (auth.uid(), p_rank, p_words, p_grammar, p_reading, v_passed, coalesce(p_missed, '[]'), public.local_day(auth.uid()))
  returning id into v_run;
  if v_first then
    v_xp := public.grant_xp(auth.uid(), 50, 'rank_test', v_run);
    v_coins := 50;
    insert into public.coin_events (student_id, amount, reason, ref) values (auth.uid(), v_coins, 'gate', v_run::text);
    update public.gate_runs set xp = v_xp, coins = v_coins where id = v_run;
    -- Up a rank, never down (a student placed higher keeps their rank). The rank is otherwise an admin's to change
    -- (guard_students); this one change is the gate's.
    select level into v_level from public.students where id = auth.uid();
    if v_level is null or v_level <= p_rank then
      perform set_config('app.gate_passed', 'on', true);
      update public.students set level = public.rank_after(p_rank) where id = auth.uid();
      perform set_config('app.gate_passed', '', true);
    end if;
  end if;
  select coalesce(jsonb_agg(to_jsonb(a)), '[]') into v_new from public.check_achievements(auth.uid()) a;
  return public.reward_summary(auth.uid(), v_xp, v_coins, v_streak)
    || jsonb_build_object('achievements', v_new, 'run', v_run, 'passed', v_passed, 'first', v_first);
end;
$$;

-- A student's rank and status: only an admin (or the server) changes them, and the gate's function moves a rank up.
create or replace function public.guard_students()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if auth.uid() is not null
     and not public.has_app_role('admin')
     and (new.level is distinct from old.level or new.status is distinct from old.status)
     and not (coalesce(current_setting('app.gate_passed', true), '') = 'on'
              and new.status is not distinct from old.status
              and new.level = public.rank_after(coalesce(old.level, 'n5'))) then
    raise exception 'only an admin can change rank or status';
  end if;
  return new;
end;
$$;

revoke all on function public.finish_gate_test(public.level, integer, integer, integer, jsonb) from public;
revoke all on function public.gate_state(public.level) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.finish_gate_test(public.level, integer, integer, integer, jsonb) from anon;
    revoke all on function public.gate_state(public.level) from anon;
    grant execute on function public.finish_gate_test(public.level, integer, integer, integer, jsonb) to authenticated, service_role;
    grant execute on function public.gate_state(public.level) to authenticated, service_role;
  end if;
end $$;

-- Starts a student over: as before, and their gates too.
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
  if p_game then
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
