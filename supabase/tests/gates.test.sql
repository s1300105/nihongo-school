-- The tengu's gate: open once every place of the rank is done, scored and saved only by the server against a test
-- it handed out, a pass moves the rank up once with a big reward, a fail closes the gate until a memory review.
begin;
select plan(24);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated, service_role;
insert into ids values ('a', tests.create_user('a')), ('b', tests.create_user('b')), ('c', tests.create_user('c'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;
update public.students set level = 'n5' where id in (pg_temp.id('a'), pg_temp.id('b'));
update public.students set level = 'n3' where id = pg_temp.id('c');

insert into public.syllabus_towns (id, rank, number, name_en, name_ja)
values ('00000000-0000-0000-0000-000000000a01', 'n5', 8, 'Pass', '峠');
insert into public.syllabus_places (id, town_id, rank, number, seq, scene_en, scene_ja, can_do_en)
values ('00000000-0000-0000-0000-000000000a08', '00000000-0000-0000-0000-000000000a01', 'n5', 8, 71, 'Shrine', '社', 'Pray'),
       ('00000000-0000-0000-0000-000000000a09', '00000000-0000-0000-0000-000000000a01', 'n5', 9, 72, 'Top', '頂上', 'Go');
insert into public.syllabus_content (place_id, content)
values ('00000000-0000-0000-0000-000000000a08', '{"words": []}'), ('00000000-0000-0000-0000-000000000a09', '{"words": []}');
-- a and c have done both places; b only the last one
insert into public.place_runs (student_id, place_id, lesson, finished_at, total, correct)
select s, p, 3, now(), 10, 10
from unnest(array[pg_temp.id('a'), pg_temp.id('c')]) s,
     unnest(array['00000000-0000-0000-0000-000000000a08', '00000000-0000-0000-0000-000000000a09']::uuid[]) p;
insert into public.place_runs (student_id, place_id, lesson, finished_at, total, correct)
values (pg_temp.id('b'), '00000000-0000-0000-0000-000000000a09', 3, now(), 10, 10);

-- A test as the server hands it out: 10 questions in each part.
create function pg_temp.test_for(p_student uuid, p_rank public.level default 'n5') returns uuid language sql as $$
  insert into public.gate_tests (student_id, rank, parts, tested, answers)
  select p_student, p_rank, to_jsonb(array_fill('words'::text, array[10]) || array_fill('grammar'::text, array[10]) || array_fill('reading'::text, array[10])), '[]', '[]'
  returning id;
$$;

select tests.login(pg_temp.id('b'));
select is(public.gate_state('n5'), 'places', 'the gate is shut until every place of the rank is done');
select throws_ok($$ select public.finish_gate_test(auth.uid(), gen_random_uuid(), 10, 10, 10) $$, '42501', null, 'a student cannot save a test');
select throws_ok($$ insert into public.gate_tests (student_id, rank, parts, tested, answers) values (auth.uid(), 'n5', '[]', '[]', '[]') $$,
  '42501', null, 'nor hand out a test');

select tests.login(pg_temp.id('a'));
select throws_ok($$ insert into public.gate_runs (student_id, rank, words, grammar, reading, passed, day) values (auth.uid(), 'n5', 10, 10, 10, true, current_date) $$,
  '42501', null, 'nor write gate runs');
select throws_ok($$ update public.students set level = 'n4' where id = auth.uid() $$, 'P0001', null, 'nor change their own rank');
select is(public.gate_state('n5'), 'open', 'every place done: the gate is open');
select throws_ok($$ select answers, keys from public.gate_tests $$, '42501', null, 'nor read the tests handed out (their answers)');

-- The server saves.
select tests.logout();
set local role service_role;
create temp table t on commit drop as select pg_temp.test_for(pg_temp.id('b')) as b, pg_temp.test_for(pg_temp.id('a')) as a1,
  pg_temp.test_for(pg_temp.id('a')) as a2, pg_temp.test_for(pg_temp.id('a')) as a3, pg_temp.test_for(pg_temp.id('c')) as c;
select throws_ok($$ select public.finish_gate_test((select id from ids where name = 'b'), (select b from t), 10, 10, 10) $$,
  '42501', null, 'not before every place is done');
select throws_ok($$ select public.finish_gate_test((select id from ids where name = 'a'), (select b from t), 10, 10, 10) $$,
  '42501', null, 'only the test handed to that student');
select throws_ok($$ select public.finish_gate_test((select id from ids where name = 'a'), (select a1 from t), 11, 10, 10) $$,
  '22023', null, 'no more right than the part has questions');
select is((public.finish_gate_test(pg_temp.id('a'), (select a1 from t), 8, 8, 7, '{1,2}', '["V0001"]')->>'passed')::boolean, false, '23 of 30 does not pass');
select throws_ok($$ select public.finish_gate_test((select id from ids where name = 'a'), (select a1 from t), 10, 10, 10) $$,
  '42501', null, 'a test is finished once');
select is(public.gate_state_of(pg_temp.id('a'), 'n5'), 'review', 'after a fail, a memory review first');
insert into public.memory_reviews (student_id, rank, correct, total, day) values (pg_temp.id('a'), 'n4', 5, 6, current_date);
select is(public.gate_state_of(pg_temp.id('a'), 'n5'), 'review', 'a review of another rank does not count');
insert into public.memory_reviews (student_id, rank, correct, total, day) values (pg_temp.id('a'), 'n5', 5, 6, current_date);
select is((public.finish_gate_test(pg_temp.id('a'), (select a2 from t), 8, 8, 8)->>'coins')::int, 50, 'after a review, 24 passes, the first time with 50 cucumbers');
select is((select level::text from public.students where id = pg_temp.id('a')), 'n4', 'and the rank moves up to N4');
select is((select sum(amount)::int from public.coin_events where reason = 'gate'), 50, 'and 50 cucumbers');
select is((public.finish_gate_test(pg_temp.id('a'), (select a3 from t), 10, 10, 10)->>'coins')::int, 0, 'passing again gives none');
select public.finish_gate_test(pg_temp.id('c'), (select c from t), 10, 10, 10);
select is((select level::text from public.students where id = pg_temp.id('c')), 'n3', 'a student placed higher keeps their rank');

-- N4's Summer Gate: the same, at the end of N4's towns; a pass moves the rank up to N3.
insert into public.syllabus_towns (id, rank, number, name_en, name_ja)
values ('00000000-0000-0000-0000-000000000b01', 'n4', 8, 'Dream Pass', '獏の峠');
insert into public.syllabus_places (id, town_id, rank, number, seq, scene_en, scene_ja, can_do_en)
values ('00000000-0000-0000-0000-000000000b09', '00000000-0000-0000-0000-000000000b01', 'n4', 9, 72, 'Gate', '門', 'Go');
insert into public.syllabus_content (place_id, content) values ('00000000-0000-0000-0000-000000000b09', '{"words": []}');
select is(public.gate_state_of(pg_temp.id('a'), 'n4'), 'places', 'the Summer Gate is shut until every N4 place is done');
insert into public.place_runs (student_id, place_id, lesson, finished_at, total, correct)
values (pg_temp.id('a'), '00000000-0000-0000-0000-000000000b09', 3, now(), 10, 10);
select is(public.gate_state_of(pg_temp.id('a'), 'n4'), 'open', 'every N4 place done: the Summer Gate is open');
create temp table t4 on commit drop as select pg_temp.test_for(pg_temp.id('a'), 'n4') as id;
select is((public.finish_gate_test(pg_temp.id('a'), (select id from t4), 9, 8, 8)->>'coins')::int, 50, 'the first pass of the Summer Gate gives 50 cucumbers');
select is((select level::text from public.students where id = pg_temp.id('a')), 'n3', 'and the rank moves up to N3');

select tests.login(pg_temp.id('c'));
select is((select count(*)::int from public.gate_runs), 1, 'a student sees only their own tries');

select * from finish();
rollback;
