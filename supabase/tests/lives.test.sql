-- Lives: teachers open times, students who finished a unit book one and choose the unit.
begin;
select plan(18);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('a', tests.create_user('a')),
  ('b', tests.create_user('b')),
  ('c', tests.create_user('c')),
  ('t1', tests.create_user('t1', '{teacher}')),
  ('t2', tests.create_user('t2', '{teacher}'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;
update public.students set level = 'n5' where id in (pg_temp.id('a'), pg_temp.id('b'), pg_temp.id('c'));

insert into public.units (id, rank, position, title, goal, lessons) values
  ('00000000-0000-0000-0000-0000000008a1', 'n5', 91, 'Live one', 'Say hello.', 2),
  ('00000000-0000-0000-0000-0000000008a2', 'n5', 92, 'Live two', 'Say goodbye.', 1),
  ('00000000-0000-0000-0000-0000000008a3', 'n4', 91, 'Other rank', 'Something.', 1);
insert into public.sets (id, code, material_type, level, title, status, unit_id, unit_lesson) values
  ('00000000-0000-0000-0000-000000000801', 'S801', 'dialogue', 'n5', 'One', 'published', '00000000-0000-0000-0000-0000000008a1', 1),
  ('00000000-0000-0000-0000-000000000802', 'S802', 'dialogue', 'n5', 'Two', 'published', '00000000-0000-0000-0000-0000000008a1', 2),
  ('00000000-0000-0000-0000-000000000803', 'S803', 'dialogue', 'n5', 'Three', 'published', '00000000-0000-0000-0000-0000000008a2', 1);
insert into public.set_expressions (set_id, position, expression, reading, meaning_en, example_ja, example_en) values
  ('00000000-0000-0000-0000-000000000802', 1, 'じゃあね', 'じゃあね', 'see you', 'じゃあね。', 'See you.');
-- a and b have prepared and practised both sets of unit 1; c only the first.
insert into public.prep_progress (student_id, set_id, completed_at)
select s.id, x.set_id, now() from public.students s,
  (values ('00000000-0000-0000-0000-000000000801'::uuid), ('00000000-0000-0000-0000-000000000802'::uuid)) x(set_id)
where s.id in (pg_temp.id('a'), pg_temp.id('b'), pg_temp.id('c'));
insert into public.practice_sessions (student_id, set_id, mode, status)
select s.id, x.set_id, 'text', 'finished' from public.students s,
  (values ('00000000-0000-0000-0000-000000000801'::uuid), ('00000000-0000-0000-0000-000000000802'::uuid)) x(set_id)
where s.id in (pg_temp.id('a'), pg_temp.id('b'));
insert into public.practice_sessions (student_id, set_id, mode, status)
values (pg_temp.id('c'), '00000000-0000-0000-0000-000000000801', 'text', 'finished');

select tests.login(pg_temp.id('t1'));
select is(public.add_live_times(array[now() + interval '2 days', now() + interval '3 days', now() - interval '1 day'], 2::smallint), 2,
          'a teacher opens two times (not one in the past)');
select is(public.add_live_times(array[(select min(starts_at) from public.lessons where teacher_id = auth.uid())]), 0, 'no duplicate times');
select tests.logout();
create temp table slot as select id, starts_at from public.lessons where teacher_id = pg_temp.id('t1') and group_id is null order by starts_at;
grant select on slot to authenticated;

select tests.login(pg_temp.id('a'));
select is((select count(*)::int from public.open_lives('00000000-0000-0000-0000-0000000008a1')), 2, 'the student sees both times');
select is((select count(*)::int from public.open_lives('00000000-0000-0000-0000-0000000008a3')), 0, 'none for a unit at another rank');
select throws_ok($$ select public.book_live((select id from slot order by starts_at limit 1), '00000000-0000-0000-0000-0000000008a2') $$,
                 '42501', null, 'a unit not finished cannot be booked');
select lives_ok($$ select public.book_live((select id from slot order by starts_at limit 1), '00000000-0000-0000-0000-0000000008a1') $$,
                'a finished unit is booked');
select throws_like($$ select public.book_live((select id from slot order by starts_at desc limit 1), '00000000-0000-0000-0000-0000000008a1') $$,
                   '%already booked%', 'one booking per unit');
select is((select count(*)::int from public.my_lives()), 1, 'the student sees the booking');
select ok((select unit_id = '00000000-0000-0000-0000-0000000008a1' and teacher_name = 't1' from public.my_lives()), 'with the unit and the teacher');
select tests.logout();

select tests.login(pg_temp.id('c'));
select throws_ok($$ select public.book_live((select id from slot order by starts_at limit 1), '00000000-0000-0000-0000-0000000008a1') $$,
                 '42501', null, 'a student who has not finished the unit cannot book');
select tests.logout();

select tests.login(pg_temp.id('b'));
select ok((select same_unit from public.open_lives('00000000-0000-0000-0000-0000000008a1') where lesson_id = (select id from slot order by starts_at limit 1)),
          'another student on the same unit sees the booked time');
select lives_ok($$ select public.book_live((select id from slot order by starts_at limit 1), '00000000-0000-0000-0000-0000000008a1') $$, 'and joins it');
select is((select count(*)::int from public.open_lives('00000000-0000-0000-0000-0000000008a1')), 1, 'a full time is no longer offered');
select tests.logout();

select tests.login(pg_temp.id('t1'));
select is(public.pick_for_review((select id from slot order by starts_at limit 1), array[pg_temp.id('a')], '{1}', null, null, null,
                                 '00000000-0000-0000-0000-000000000802'), 1, 'the teacher picks review from a set of the unit');
select throws_like($$ select public.remove_live_time((select id from slot order by starts_at limit 1)) $$, '%booked%', 'a booked time stays');
select is((select count(*)::int from public.live_roster((select id from slot order by starts_at limit 1))), 2, 'the teacher sees who booked');
select tests.logout();

select tests.login(pg_temp.id('a'));
select public.cancel_live((select id from slot order by starts_at limit 1));
select tests.logout();
select tests.login(pg_temp.id('b'));
select public.cancel_live((select id from slot order by starts_at limit 1));
select tests.logout();
select is((select unit_id from public.lessons where id = (select id from slot order by starts_at limit 1)), null, 'an empty time is open to any unit again');

select tests.login(pg_temp.id('t2'));
select throws_ok($$ select public.remove_live_time((select id from slot order by starts_at limit 1)) $$, '42501', null, 'another teacher cannot remove it');
select tests.logout();

select * from finish();
rollback;
