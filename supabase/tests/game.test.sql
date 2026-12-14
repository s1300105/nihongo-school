-- The game: lessons, XP, the streak and freezes, the daily goal, cucumbers and the shop, achievements, leagues.
begin;
select plan(30);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values ('a', tests.create_user('Anna Berg')), ('b', tests.create_user('Ben')), ('c', tests.create_user('Cleo'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;
update public.profiles set timezone = 'Asia/Tokyo' where id in (pg_temp.id('a'), pg_temp.id('b'), pg_temp.id('c'));
update public.students set level = 'n5' where id in (pg_temp.id('a'), pg_temp.id('b'), pg_temp.id('c'));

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
select is(((select j from r1) ->> 'xp')::int, 15, 'a lesson without a slip gives 15 XP');
select is(((select j from r1) ->> 'coins')::int, 10, 'and 10 cucumbers');
select is(((select j from r1) ->> 'streak')::int, 1, 'the first day starts a streak');
select is(((select j from r1) ->> 'streak_before')::int, 0, 'from nothing');
select ok((select j from r1) -> 'achievements' @> '[{"key": "explorer", "level": 1}]', 'the first lesson unlocks an achievement');
select throws_ok($$ select public.finish_place_lesson((select id from run), 10, 10, '{}') $$, 'P0001', null, 'a run gives XP once');
select is((select today_xp from public.my_game()), 15, 'today''s XP');
select is((select coins from public.my_game()), 30, 'cucumbers: 10 for the lesson, 20 for two first achievement levels');
select throws_ok($$ insert into public.xp_events (student_id, amount, kind, day) values (auth.uid(), 999, 'bonus', current_date) $$,
                 '42501', null, 'students cannot write XP');
select throws_ok($$ update public.students set league_tier = 5 where id = auth.uid() $$,
                 '42501', null, 'nor move up a league');
select lives_ok($$ update public.students set daily_goal = 30 where id = auth.uid() $$, 'but can change their daily goal');
select throws_ok($$ select public.grant_xp(auth.uid(), 100, 'bonus', null) $$, '42501', null, 'grant_xp is not callable from the app');

-- The shop.
select throws_ok($$ select public.buy('streak_freeze') $$, 'P0001', 'not enough cucumbers', 'nothing on credit');
select tests.logout();
insert into public.coin_events (student_id, amount, reason) values (pg_temp.id('a'), 40, 'bonus');
select tests.login(pg_temp.id('a'));
select is(public.buy('streak_freeze'), 20, 'a streak freeze costs 50');
select throws_ok($$ select public.buy('xp_boost') $$, 'P0001', 'not enough cucumbers', 'a boost costs 40');
select tests.logout();

------------------------------------------------------------------------------
-- The streak and freezes (dates moved back by hand)
------------------------------------------------------------------------------
-- Anna was active three and two days ago, missed yesterday; her freeze covers it when she comes back today.
update public.xp_events set day = public.local_day(pg_temp.id('a')) - 2, created_at = now() - interval '2 days' where student_id = pg_temp.id('a');
insert into public.xp_events (student_id, amount, kind, day) values (pg_temp.id('a'), 5, 'bonus', public.local_day(pg_temp.id('a')) - 3);
select is(public.streak_of(pg_temp.id('a')), 0, 'a missed day breaks the streak for now');
select is(public.grant_xp(pg_temp.id('a'), 10, 'bonus', null), 10, 'XP today');
select is(public.streak_of(pg_temp.id('a')), 4, 'the freeze covers yesterday: 4 days in a row');
select is((select streak_freezes from public.students where id = pg_temp.id('a')), 0::smallint, 'and is used up');

-- A boost doubles XP.
update public.students set xp_boost_until = now() + interval '10 minutes' where id = pg_temp.id('b');
select is(public.grant_xp(pg_temp.id('b'), 10, 'bonus', null), 20, 'a boost doubles XP');

------------------------------------------------------------------------------
-- Leagues
------------------------------------------------------------------------------
select is((select count(distinct group_id)::int from public.league_members where week_start = public.league_week()), 1,
          'learners of the same tier share a league');
select public.grant_xp(pg_temp.id('c'), 5, 'bonus', null);
select tests.login(pg_temp.id('a'));
select is((select count(*)::int from public.my_league()), 3, 'the league shows everyone in it');
select is((select name from public.my_league() where is_me), 'Anna B.', 'by first name and initial');
select tests.logout();

-- Move this week back and close it: the leader climbs and gets cucumbers.
-- (XP dated "two days ago" above falls in last week on a Monday or Tuesday: count all of it in this week first)
update public.xp_events set created_at = public.league_week()::timestamp at time zone 'UTC'
  where created_at < public.league_week()::timestamp at time zone 'UTC';
update public.league_groups set week_start = week_start - 7;
update public.league_members set week_start = week_start - 7;
update public.xp_events set created_at = created_at - interval '7 days';
select is(public.close_league_week(public.league_week() - 7), 1, 'closing the week');
select is((select league_tier from public.students where id = pg_temp.id('a')), 1::smallint, 'first place moves up a tier');
select is((select sum(amount)::int from public.coin_events where student_id = pg_temp.id('a') and reason = 'league'), 50, 'and gets 50 cucumbers');
select is((select league_tier from public.students where id = pg_temp.id('b')), 0::smallint, 'second place stays');
select is(public.close_league_week(public.league_week() - 7), 0, 'closing again does nothing');

select * from finish();
rollback;
