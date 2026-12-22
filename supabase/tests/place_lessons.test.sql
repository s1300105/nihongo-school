-- Place lessons: content readable, runs and meetings written only through the functions.
begin;
select plan(20);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values ('a', tests.create_user('a')), ('b', tests.create_user('b'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

insert into public.syllabus_towns (id, rank, number, name_en, name_ja)
values ('00000000-0000-0000-0000-000000000801', 'n5', 2, 'Market', '市場町');
insert into public.syllabus_places (id, town_id, rank, number, seq, scene_en, scene_ja, can_do_en)
values ('00000000-0000-0000-0000-000000000811', '00000000-0000-0000-0000-000000000801', 'n5', 1, 10, 'Gate', '入口', 'Ask'),
       ('00000000-0000-0000-0000-000000000812', '00000000-0000-0000-0000-000000000801', 'n5', 2, 11, 'Stall', '店', 'Price');
insert into public.syllabus_items (rank, kind, code, place_id, position, label, reading)
values ('n5', 'word', 'V0243', '00000000-0000-0000-0000-000000000811', 1, 'これ', 'これ'),
       ('n5', 'word', 'V0669', '00000000-0000-0000-0000-000000000811', 2, 'パン', 'パン');
insert into public.syllabus_content (place_id, content) values ('00000000-0000-0000-0000-000000000811', '{"sentences": []}');

select tests.login(pg_temp.id('a'));
select is((select count(*)::int from public.syllabus_content), 1, 'a student reads place content');
select throws_ok($$ insert into public.place_runs (student_id, place_id, lesson) values (auth.uid(), '00000000-0000-0000-0000-000000000811', 1) $$,
  '42501', null, 'but cannot write runs directly');
select throws_ok($$ select public.start_place_lesson('00000000-0000-0000-0000-000000000812', 1::smallint) $$,
  '42501', null, 'a place without content cannot be played');

create temp table run (id uuid) on commit drop;
grant all on run to authenticated;
insert into run select public.start_place_lesson('00000000-0000-0000-0000-000000000811', 1::smallint);
select ok(public.finish_place_lesson((select id from run), 9, 10, array['V0243', 'V0243', 'V0669', 'NOPE']) is not null,
  'finishing a lesson gives a reward');
select is((select seen from public.item_exposures where code = 'V0243'), 2, 'each item counts as often as it came up');
select is((select count(*)::int from public.item_exposures), 2, 'unknown codes are ignored');
select throws_ok($$ select public.finish_place_lesson((select id from run), 9, 10, '{}') $$,
  'P0001', null, 'a run is finished once');

select is((select count(*)::int from public.place_runs where finished_at is not null), 1, 'the student sees their finished run');

-- Lessons of practice alone: only as many as the place's content has.
select throws_ok($$ select public.start_place_lesson('00000000-0000-0000-0000-000000000811', 4::smallint) $$,
  '22023', null, 'a place without practice has three lessons');
select tests.logout();
update public.syllabus_content set content = '{"sentences": [], "practice": 7}' where place_id = '00000000-0000-0000-0000-000000000811';
select tests.login(pg_temp.id('a'));
select ok(public.start_place_lesson('00000000-0000-0000-0000-000000000811', 10::smallint) is not null, 'seven of practice: up to lesson 10');
select throws_ok($$ select public.start_place_lesson('00000000-0000-0000-0000-000000000811', 11::smallint) $$, '22023', null, 'and no further');
select throws_ok($$ select public.start_place_lesson('00000000-0000-0000-0000-000000000811', 0::smallint) $$, '22023', null, 'nor below the first');

-- A number the app does not take as practice (lib/lesson/order.ts) opens nothing more either.
select tests.logout();
create function pg_temp.practice(v jsonb) returns void language sql security definer as $$
  update public.syllabus_content set content = jsonb_build_object('sentences', '[]'::jsonb, 'practice', v) where place_id = '00000000-0000-0000-0000-000000000811' $$;
select pg_temp.practice('1');
select tests.login(pg_temp.id('a'));
select ok(public.start_place_lesson('00000000-0000-0000-0000-000000000811', 4::smallint) is not null, 'one of practice: up to lesson 4');
select throws_ok($$ select public.start_place_lesson('00000000-0000-0000-0000-000000000811', 5::smallint) $$, '22023', null, 'and no further than that');
select tests.logout();
select pg_temp.practice('2.5');
select tests.login(pg_temp.id('a'));
select throws_ok($$ select public.start_place_lesson('00000000-0000-0000-0000-000000000811', 4::smallint) $$, '22023', null, '2.5 is no practice');
select tests.logout();
select pg_temp.practice('8');
select tests.login(pg_temp.id('a'));
select throws_ok($$ select public.start_place_lesson('00000000-0000-0000-0000-000000000811', 4::smallint) $$, '22023', null, '8 is no practice');
select tests.logout();
select pg_temp.practice('"7"');
select tests.login(pg_temp.id('a'));
select throws_ok($$ select public.start_place_lesson('00000000-0000-0000-0000-000000000811', 4::smallint) $$, '22023', null, 'nor is a text');
select ok(public.start_place_lesson('00000000-0000-0000-0000-000000000811', 3::smallint) is not null, 'the three lessons stay');

select tests.login(pg_temp.id('b'));
select is((select count(*)::int from public.item_exposures), 0, 'another student does not see the meetings');
select is((select count(*)::int from public.place_runs), 0, 'nor the runs');

select * from finish();
rollback;
