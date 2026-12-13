-- Saved words are each student's own; word quizzes save through the function and give XP three times a day.
begin;
select plan(10);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values ('a', tests.create_user('a')), ('b', tests.create_user('b'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

select tests.login(pg_temp.id('a'));
select lives_ok($$ insert into public.saved_words (student_id, label, reading, meaning, level) values (auth.uid(), '店', 'みせ', 'shop', 'N5') $$,
  'a student saves a word');
select throws_ok($$ insert into public.saved_words (student_id, label, reading) values (pg_temp.id('b'), '店', 'みせ') $$,
  '42501', null, 'but not into another student''s list');
select throws_ok($$ insert into public.saved_words (student_id, label, reading, picture) values (auth.uid(), '水', 'みず', 'https://evil.example/x.png') $$,
  '23514', null, 'a picture must be one of ours');
select is((select count(*)::int from public.saved_words), 1, 'the student sees their word');

select is((public.finish_word_quiz('n5', 8, 10, '{}')->>'xp')::int, 8, 'a quiz gives one XP per right answer');
select is((public.finish_word_quiz('n5', 10, 10, '{}')->>'xp')::int, 10, 'up to 10');
select is((public.finish_word_quiz('n4', 3, 10, '{}')->>'xp')::int, 3, 'the third quiz of the day still gives XP');
select is((public.finish_word_quiz('n4', 9, 10, '{}')->>'xp')::int, 0, 'the fourth does not');

select tests.login(pg_temp.id('b'));
select is((select count(*)::int from public.saved_words), 0, 'another student does not see the list');
delete from public.saved_words;
select tests.login(pg_temp.id('a'));
select is((select count(*)::int from public.saved_words), 1, 'nor remove from it');

select * from finish();
rollback;
