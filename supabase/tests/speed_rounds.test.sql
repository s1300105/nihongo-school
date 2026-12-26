-- Word quiz rounds (kept in speed_rounds): saved only through the function, XP for the first three of a day, words counted.
begin;
select plan(10);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values ('a', tests.create_user('a')), ('b', tests.create_user('b'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

insert into public.syllabus_towns (id, rank, number, name_en, name_ja)
values ('00000000-0000-0000-0000-000000000901', 'n5', 2, 'Market', '市場町');
insert into public.syllabus_places (id, town_id, rank, number, seq, scene_en, scene_ja, can_do_en)
values ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-000000000901', 'n5', 1, 10, 'Gate', '入口', 'Ask');
insert into public.syllabus_items (rank, kind, code, place_id, position, label, reading)
values ('n5', 'word', 'V0669', '00000000-0000-0000-0000-000000000911', 1, 'パン', 'パン');

select hasnt_function('public', 'finish_speed_round', 'the speed review can no longer be saved');

select tests.login(pg_temp.id('a'));
select throws_ok($$ insert into public.speed_rounds (student_id, rank, correct, total, day) values (auth.uid(), 'n5', 5, 5, current_date) $$,
  '42501', null, 'a student cannot write rounds directly');
select throws_ok($$ select public.finish_word_quiz('n5', 6, 5, '{}') $$, '22023', null, 'a bad result is refused');
select is((public.finish_word_quiz('n5', 7, 8, array['V0669', 'V0669', 'NOPE'])->>'xp')::int, 7, 'a round gives its right answers as XP');
select is((public.finish_word_quiz('n5', 40, 40, '{}')->>'xp')::int, 10, 'at most 10 XP a round');
select is((select seen from public.item_exposures where code = 'V0669'), 2, 'its words count as met');
select is((public.finish_word_quiz('n5', 5, 5, '{}')->>'xp')::int, 5, 'the third round of the day still gives XP');
select is((public.finish_word_quiz('n5', 10, 10, '{}')->>'xp')::int, 0, 'the fourth does not');
select is((select count(*)::int from public.speed_rounds), 4, 'the student sees their rounds');

select tests.login(pg_temp.id('b'));
select is((select count(*)::int from public.speed_rounds), 0, 'another student does not');

select * from finish();
rollback;
