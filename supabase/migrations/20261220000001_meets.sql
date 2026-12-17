-- Yokai met on the road (docs/ゲームと学び方.md): once a place is done, the next walk on the town's map may stop halfway
-- when one of the town's yokai steps out and talks to you (content.meet in syllabus_content). Each finished meeting is
-- saved here for its reward, and so the map knows it has happened.

create table public.meet_runs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  place_id uuid not null references public.syllabus_places (id) on delete cascade,
  said integer not null check (said >= 0),
  total integer not null check (total > 0 and said <= total),
  xp integer not null default 0 check (xp >= 0),
  coins integer not null default 0 check (coins >= 0),
  day date not null,
  created_at timestamptz not null default now()
);
create index meet_runs_student_idx on public.meet_runs (student_id, place_id);

alter table public.meet_runs enable row level security;
create policy meet_runs_own on public.meet_runs for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('admin'));
grant select on public.meet_runs to authenticated;
grant all on public.meet_runs to service_role;
-- Written only by the function below.
revoke insert, update, delete, truncate on public.meet_runs from authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.meet_runs from anon;
  end if;
end $$;

-- Finish a meeting: p_said of the p_total turns were said (or tapped) right. A place's meeting opens once its third
-- lesson is done. The first time: 15 XP (+5 with every turn right) and 10 cucumbers. Again later (from Practice):
-- 5 XP, for the first three meetings of a day.
create function public.finish_meet(p_place uuid, p_said integer, p_total integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_run uuid;
  v_today date;
  v_first boolean;
  v_today_meets integer;
  v_xp integer := 0;
  v_coins integer := 0;
  v_streak integer;
  v_new jsonb;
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
  v_today := public.local_day(auth.uid());
  v_first := not exists (select 1 from public.meet_runs where student_id = auth.uid() and place_id = p_place);
  select count(*) into v_today_meets from public.meet_runs where student_id = auth.uid() and day = v_today;
  insert into public.meet_runs (student_id, place_id, said, total, day)
  values (auth.uid(), p_place, p_said, p_total, v_today) returning id into v_run;
  if v_first then
    v_xp := public.grant_xp(auth.uid(), 15 + case when p_said = p_total then 5 else 0 end, 'chat', v_run);
    v_coins := 10;
    insert into public.coin_events (student_id, amount, reason, ref) values (auth.uid(), v_coins, 'meet', v_run::text);
  elsif v_today_meets < 3 then
    v_xp := public.grant_xp(auth.uid(), 5, 'chat', v_run);
  end if;
  update public.meet_runs set xp = v_xp, coins = v_coins where id = v_run;
  select coalesce(jsonb_agg(to_jsonb(a)), '[]') into v_new from public.check_achievements(auth.uid()) a;
  return public.reward_summary(auth.uid(), v_xp, v_coins, v_streak) || jsonb_build_object('achievements', v_new);
end;
$$;

revoke all on function public.finish_meet(uuid, integer, integer) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.finish_meet(uuid, integer, integer) from anon;
    grant execute on function public.finish_meet(uuid, integer, integer) to authenticated, service_role;
  end if;
end $$;

-- Starts a student over: as before, and their meetings too.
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
