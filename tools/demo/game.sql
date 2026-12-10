-- The demo's game history, made fresh relative to today (setup.sh runs it after data.sql), so streaks and
-- this week's league always look alive: XP over the past days, finished lesson parts, a league, achievements
-- and cucumbers. Names are looked up, so it survives a new data.sql.
do $$
declare
  emma uuid := (select id from public.profiles where display_name = 'Emma Brown');
  ken uuid := (select id from public.profiles where display_name = 'Ken Miller');
  leo uuid := (select id from public.profiles where display_name = 'Leo Garcia');
  sofia uuid := (select id from public.profiles where display_name = 'Sofia Rossi');
  mia uuid := (select id from public.profiles where display_name = 'Mia Wilson');
  s3 uuid := (select id from public.sets where code = 'S003');
  s1 uuid := (select id from public.sets where code = 'S001');
  s4 uuid := (select id from public.sets where code = 'S004');
  s5 uuid := (select id from public.sets where code = 'S005');
  today date;
  who uuid;
  d integer;
begin
  delete from public.xp_events;
  delete from public.coin_events;
  delete from public.streak_freezes_used;
  delete from public.lesson_runs;
  delete from public.league_members;
  delete from public.league_groups;
  delete from public.student_achievements;
  update public.students set daily_goal = 20, league_tier = 0, streak_freezes = 0, xp_boost_until = null;

  -- Emma: a 6-day streak, unit 1's first lesson done and the second started (part 1).
  today := public.local_day(emma);
  for d in 1..6 loop
    insert into public.xp_events (student_id, amount, kind, day, created_at)
    values (emma, 15 + (d % 3) * 5, 'lesson', today - d, now() - make_interval(days => d));
  end loop;
  insert into public.lesson_runs (student_id, set_id, part, started_at, finished_at, total, correct, xp)
  select emma, s3, p, now() - make_interval(days => 5 - p), now() - make_interval(days => 5 - p), 9, 8, 10 from generate_series(1, 3) p;
  insert into public.lesson_runs (student_id, set_id, part, started_at, finished_at, total, correct, xp)
  values (emma, s1, 1, now() - interval '1 day', now() - interval '1 day', 9, 9, 15);
  update public.students set streak_freezes = 1, league_tier = 1 where id = emma;

  -- Leo: all of unit 1 done, the talk with the mascot is open; a long streak.
  today := public.local_day(leo);
  for d in 1..12 loop
    insert into public.xp_events (student_id, amount, kind, day, created_at)
    values (leo, 20 + (d % 4) * 5, 'lesson', today - d, now() - make_interval(days => d));
  end loop;
  insert into public.lesson_runs (student_id, set_id, part, started_at, finished_at, total, correct, xp)
  select leo, s, p, now() - make_interval(days => 10 - p), now() - make_interval(days => 10 - p), 9, 8, 10
  from unnest(array[s3, s1, s4, s5]) s, generate_series(1, 3) p;
  update public.students set league_tier = 1 where id = leo;

  -- Sofia: XP this week; Ken: new, nothing yet; Mia (N5): a few days.
  today := public.local_day(sofia);
  for d in 1..3 loop
    insert into public.xp_events (student_id, amount, kind, day, created_at)
    values (sofia, 30, 'lesson', today - d, now() - make_interval(days => d));
  end loop;
  update public.students set league_tier = 1 where id = sofia;
  today := public.local_day(mia);
  for d in 2..4 loop
    insert into public.xp_events (student_id, amount, kind, day, created_at)
    values (mia, 25, 'review', today - d, now() - make_interval(days => d));
  end loop;

  -- This week's league for everyone with XP this week (same tier together).
  foreach who in array array[emma, leo, sofia, mia] loop
    if exists (select 1 from public.xp_events where student_id = who and created_at >= public.league_week()::timestamp at time zone 'UTC') then
      perform public.join_league(who);
    end if;
    perform public.check_achievements(who);
  end loop;

  insert into public.coin_events (student_id, amount, reason) values (emma, 120, 'demo'), (leo, 260, 'demo'), (sofia, 40, 'demo'), (ken, 20, 'demo');
end $$;
