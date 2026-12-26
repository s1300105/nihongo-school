-- The demo's game history, made fresh relative to today (setup.sh runs it after data.sql), so the streaks always look
-- alive: the days studied, and cucumbers. Names are looked up, so it survives a new data.sql.
do $$
declare
  emma uuid := (select id from public.profiles where display_name = 'Emma Brown');
  ken uuid := (select id from public.profiles where display_name = 'Ken Miller');
  leo uuid := (select id from public.profiles where display_name = 'Leo Garcia');
  sofia uuid := (select id from public.profiles where display_name = 'Sofia Rossi');
  mia uuid := (select id from public.profiles where display_name = 'Mia Wilson');
begin
  delete from public.study_days;
  delete from public.coin_events;
  delete from public.streak_freezes_used;
  update public.students set streak_freezes = 0;

  -- Emma: a 6-day streak (and a freeze); Leo: a long one; Sofia: 3 days; Mia: a few days, now broken; Ken: new.
  insert into public.study_days (student_id, day, last_at)
  select who, public.local_day(who) - d, now() - make_interval(days => d)
  from (values (emma, 1, 6), (leo, 1, 12), (sofia, 1, 3), (mia, 2, 4)) t(who, first, last), generate_series(t.first, t.last) d;
  update public.students set streak_freezes = 1 where id = emma;

  insert into public.coin_events (student_id, amount, reason) values (emma, 120, 'demo'), (leo, 260, 'demo'), (sofia, 40, 'demo'), (ken, 20, 'demo');
end $$;
