-- The tengu's gate: open once the rank's last place is done, saved only through the function, a pass moves the rank
-- up once with a big reward, a fail closes the gate until a memory review is done.
begin;
select plan(16);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values ('a', tests.create_user('a')), ('b', tests.create_user('b')), ('c', tests.create_user('c'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;
update public.students set level = 'n5' where id in (pg_temp.id('a'), pg_temp.id('b'));
update public.students set level = 'n3' where id = pg_temp.id('c');

insert into public.syllabus_towns (id, rank, number, name_en, name_ja)
values ('00000000-0000-0000-0000-000000000a01', 'n5', 8, 'Pass', '峠');
insert into public.syllabus_places (id, town_id, rank, number, seq, scene_en, scene_ja, can_do_en)
values ('00000000-0000-0000-0000-000000000a08', '00000000-0000-0000-0000-000000000a01', 'n5', 8, 71, 'Shrine', '社', 'Pray'),
       ('00000000-0000-0000-0000-000000000a09', '00000000-0000-0000-0000-000000000a01', 'n5', 9, 72, 'Top', '頂上', 'Go');
insert into public.place_runs (student_id, place_id, lesson, finished_at, total, correct)
values (pg_temp.id('a'), '00000000-0000-0000-0000-000000000a09', 3, now(), 10, 10),
       (pg_temp.id('c'), '00000000-0000-0000-0000-000000000a09', 3, now(), 10, 10),
       (pg_temp.id('b'), '00000000-0000-0000-0000-000000000a08', 3, now(), 10, 10);

select tests.login(pg_temp.id('b'));
select is(public.gate_state('n5'), 'places', 'the gate is shut until the last place is done');
select throws_ok($$ select public.finish_gate_test('n5', 10, 10, 10) $$, '42501', null, 'so the test cannot be finished');

select tests.login(pg_temp.id('a'));
select throws_ok($$ insert into public.gate_runs (student_id, rank, words, grammar, reading, passed, day) values (auth.uid(), 'n5', 10, 10, 10, true, current_date) $$,
  '42501', null, 'a student cannot write gate runs directly');
select throws_ok($$ update public.students set level = 'n4' where id = auth.uid() $$, 'P0001', null, 'nor change their own rank');
select is(public.gate_state('n5'), 'open', 'the last place done: the gate is open');
select throws_ok($$ select public.finish_gate_test('n5', 11, 10, 10) $$, '22023', null, 'a bad result is refused');
select is((public.finish_gate_test('n5', 8, 8, 7, '["V0001"]')->>'passed')::boolean, false, '23 of 30 does not pass');
select is(public.gate_state('n5'), 'review', 'after a fail, a memory review first');
select public.finish_memory_review('n5', 5, 6, 0, 0);
select is(public.gate_state('n5'), 'open', 'a review opens the gate again');
select is((public.finish_gate_test('n5', 8, 8, 8)->>'xp')::int, 50, '24 passes, the first time with 50 XP');
select is((select level::text from public.students where id = auth.uid()), 'n4', 'and the rank moves up to N4');
select is((select sum(amount)::int from public.coin_events where reason = 'gate'), 50, 'and 50 cucumbers');
select is((select level::int from public.student_achievements where key = 'gatekeeper'), 1, 'and the gate''s achievement');
select is((public.finish_gate_test('n5', 10, 10, 10)->>'xp')::int, 0, 'passing again gives no XP');

select tests.login(pg_temp.id('c'));
select public.finish_gate_test('n5', 10, 10, 10);
select is((select level::text from public.students where id = auth.uid()), 'n3', 'a student placed higher keeps their rank');
select is((select count(*)::int from public.gate_runs), 1, 'and sees only their own tries');

select * from finish();
rollback;
