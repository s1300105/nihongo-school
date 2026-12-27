-- The game: lessons, cucumbers, the days studied, the streak and its freezes.
begin;
select plan(21);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values ('a', tests.create_user('Anna Berg')), ('b', tests.create_user('Ben'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;
update public.profiles set timezone = 'Asia/Tokyo' where id in (pg_temp.id('a'), pg_temp.id('b'));
update public.students set level = 'n5' where id in (pg_temp.id('a'), pg_temp.id('b'));

insert into public.syllabus_towns (id, rank, number, name_en, name_ja)
values ('00000000-0000-0000-0000-000000000901', 'n5', 1, 'Pond', 'かっぱ淵');
insert into public.syllabus_places (id, town_id, rank, number, seq, scene_en, scene_ja, can_do_en)
values ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-000000000901', 'n5', 1, 1, 'Hut', '小屋', 'Greet'),
       ('00000000-0000-0000-0000-000000000912', '00000000-0000-0000-0000-000000000901', 'n5', 2, 2, 'Falls', '滝', 'Ask');
insert into public.syllabus_content (place_id, content) values ('00000000-0000-0000-0000-000000000911', '{"sentences": []}');

------------------------------------------------------------------------------
-- A lesson
------------------------------------------------------------------------------
select tests.login(pg_temp.id('a'));
select throws_ok($$ select public.start_place_lesson('00000000-0000-0000-0000-000000000912', 1::smallint) $$, '42501', null, 'a place with no lessons cannot be played');
create temp table run as select public.start_place_lesson('00000000-0000-0000-0000-000000000911', 1::smallint) as id;
grant select on run to authenticated;
select throws_ok($$ select public.finish_place_lesson((select id from run), 11, 10, '{}') $$, '22023', null, 'a result cannot be better than perfect');
create temp table r1 as select public.finish_place_lesson((select id from run), 10, 10, '{}') as j;
grant select on r1 to authenticated;
select is(((select j from r1) ->> 'coins')::int, 10, 'a lesson without a slip gives 10 cucumbers');
select is(((select j from r1) ->> 'streak')::int, 1, 'the first day starts a streak');
select is(((select j from r1) ->> 'streak_before')::int, 0, 'from nothing');
select throws_ok($$ select public.finish_place_lesson((select id from run), 10, 10, '{}') $$, 'P0001', null, 'a run counts once');
select is((select coins from public.my_game()), 10, 'the lesson''s cucumbers and no others');
select ok((select practiced_today from public.my_game()), 'today is studied');
select is((select array_agg(studied order by day) from public.my_week()), '{f,f,f,f,f,f,t}'::boolean[], 'the last day of the week');
select is((select count(*)::int from public.xp_events), 0, 'nothing earns XP');
select is((select count(*)::int from public.student_achievements), 0, 'nor an achievement');
select is((select count(*)::int from public.league_members), 0, 'nor joins a league');
select is((select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace
  and proname in ('buy', 'grant_xp', 'join_league', 'my_league', 'my_last_league', 'close_league_week', 'league_week', 'league_moves', 'my_week_xp', 'my_achievements', 'check_achievements', 'achievement_metric')),
  0, 'and nothing is left that gives XP, runs a league or keeps the shop');
select is((select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace and prosrc ~ 'league_week|grant_xp|check_achievements|join_league'), 0, 'nor calls it');
select throws_ok($$ insert into public.study_days (student_id, day) values (auth.uid(), current_date - 1) $$,
                 '42501', null, 'students cannot write the days they studied');
select throws_ok($$ select public.mark_studied(auth.uid()) $$, '42501', null, 'nor mark one');
select tests.logout();
select tests.login(pg_temp.id('b'));
select is((select count(*)::int from public.study_days), 0, 'nor see another''s');
select tests.logout();

------------------------------------------------------------------------------
-- The streak and freezes (dates moved back by hand)
------------------------------------------------------------------------------
-- Anna studied three and two days ago and missed yesterday; a freeze she still holds covers it when she comes back.
update public.study_days set day = day - 2 where student_id = pg_temp.id('a');
insert into public.study_days (student_id, day) values (pg_temp.id('a'), public.local_day(pg_temp.id('a')) - 3);
update public.students set streak_freezes = 1 where id = pg_temp.id('a');
select is(public.streak_of(pg_temp.id('a')), 0, 'a missed day breaks the streak for now');
select public.mark_studied(pg_temp.id('a'));
select is(public.streak_of(pg_temp.id('a')), 4, 'the freeze covers yesterday: 4 days in a row');
select is((select streak_freezes from public.students where id = pg_temp.id('a')), 0::smallint, 'and is used up');

-- Without one, the streak starts again.
insert into public.study_days (student_id, day) values (pg_temp.id('b'), public.local_day(pg_temp.id('b')) - 2);
select public.mark_studied(pg_temp.id('b'));
select public.mark_studied(pg_temp.id('b'));
select is(public.streak_of(pg_temp.id('b')), 1, 'a missed day without a freeze starts it again, and a day counts once');

select * from finish();
rollback;
