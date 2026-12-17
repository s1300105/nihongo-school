-- Meetings on the road: open once a place's third lesson is done, saved only through the function, a bigger reward the first time.
begin;
select plan(10);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values ('a', tests.create_user('a')), ('b', tests.create_user('b'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

insert into public.syllabus_towns (id, rank, number, name_en, name_ja)
values ('00000000-0000-0000-0000-000000000901', 'n5', 2, 'Market', '市場町');
insert into public.syllabus_places (id, town_id, rank, number, seq, scene_en, scene_ja, can_do_en)
values ('00000000-0000-0000-0000-000000000913', '00000000-0000-0000-0000-000000000901', 'n5', 3, 12, 'Stall', '店', 'Ask'),
       ('00000000-0000-0000-0000-000000000914', '00000000-0000-0000-0000-000000000901', 'n5', 4, 13, 'Shop', '店', 'Say');
insert into public.syllabus_content (place_id, content)
values ('00000000-0000-0000-0000-000000000913', '{"meet": {"from": "tanuki", "lines": []}}'),
       ('00000000-0000-0000-0000-000000000914', '{"words": []}');
insert into public.place_runs (student_id, place_id, lesson, finished_at, total, correct)
values (pg_temp.id('a'), '00000000-0000-0000-0000-000000000913', 3, now(), 10, 10),
       (pg_temp.id('b'), '00000000-0000-0000-0000-000000000913', 2, now(), 10, 10);

select tests.login(pg_temp.id('a'));
select throws_ok($$ insert into public.meet_runs (student_id, place_id, said, total, day) values (auth.uid(), '00000000-0000-0000-0000-000000000913', 3, 3, current_date) $$,
  '42501', null, 'a student cannot write meetings directly');
select throws_ok($$ select public.finish_meet('00000000-0000-0000-0000-000000000914', 3, 3) $$, '42501', null, 'a place without a meeting has none to finish');
select throws_ok($$ select public.finish_meet('00000000-0000-0000-0000-000000000913', 4, 3) $$, '22023', null, 'a bad result is refused');
select is((public.finish_meet('00000000-0000-0000-0000-000000000913', 4, 4)->>'xp')::int, 20, 'the first meeting: 15 XP, +5 with every turn right');
select is((select sum(amount)::int from public.coin_events where reason = 'meet'), 10, 'and 10 cucumbers');
select is((public.finish_meet('00000000-0000-0000-0000-000000000913', 1, 4)->>'xp')::int, 5, 'again: 5 XP');
select is((public.finish_meet('00000000-0000-0000-0000-000000000913', 4, 4)->>'xp')::int, 5, 'the third meeting of the day still gives XP');
select is((public.finish_meet('00000000-0000-0000-0000-000000000913', 4, 4)->>'xp')::int, 0, 'the fourth does not');

select tests.login(pg_temp.id('b'));
select throws_ok($$ select public.finish_meet('00000000-0000-0000-0000-000000000913', 3, 3) $$, '42501', null, 'not before the place is done');
select is((select count(*)::int from public.meet_runs), 0, 'another student sees no one else''s meetings');

select * from finish();
rollback;
