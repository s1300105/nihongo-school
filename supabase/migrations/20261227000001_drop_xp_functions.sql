-- What only the pages of XP, leagues, the shop and achievements called is gone (app-150): they left the app with app-149,
-- which is live. The tables and what was kept in them stay (a person's own copy of their data still has them).
drop function public.my_week_xp();
drop function public.my_league();
drop function public.my_last_league();
drop function public.my_achievements();
drop function public.buy(text);
drop function public.close_league_week(date);
drop function public.reward_summary(uuid, integer, integer, integer);
drop function public.grant_xp(uuid, integer, text, uuid);
drop function public.join_league(uuid);
drop function public.check_achievements(uuid);
drop function public.achievement_metric(uuid, text);

-- What a finished activity gives back to the app, for the reward screen.
create or replace function public.reward_summary(p_student uuid, p_coins integer, p_streak_before integer) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('coins', p_coins, 'streak', public.streak_of(p_student), 'streak_before', p_streak_before);
$$;

-- What the top bar and the home page show: the streak, cucumbers, the freezes still held, whether they studied today.
drop function public.my_game();
create function public.my_game()
returns table (streak integer, coins integer, streak_freezes smallint, practiced_today boolean)
language sql stable security definer set search_path = public as $$
  select public.streak_of(s.id), public.coins_of(s.id), s.streak_freezes,
    exists (select 1 from public.study_days d where d.student_id = s.id and d.day = public.local_day(s.id))
  from public.students s where s.id = auth.uid();
$$;

drop function public.league_week(timestamptz);
drop function public.league_moves(integer);

-- Every account, with where it stands: the admin's student list.
drop function public.admin_students();
create function public.admin_students()
returns table (
  id uuid, name text, email text, level public.level, status public.student_status, is_admin boolean,
  joined timestamptz, last_active timestamptz, streak integer,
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

revoke all on function public.my_game() from public;
revoke all on function public.admin_students() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.my_game() from anon;
    revoke all on function public.admin_students() from anon;
    grant execute on function public.my_game() to authenticated, service_role;
    grant execute on function public.admin_students() to authenticated, service_role;
  end if;
end $$;
