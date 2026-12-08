-- Ranks: the final test opens only when every requirement is met; grading and promotion happen in the database.
begin;
select plan(15);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('a', tests.create_user('a')),
  ('b', tests.create_user('b')),
  ('t1', tests.create_user('t1', '{teacher}')),
  ('creator', tests.create_user('creator', '{content_creator}'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

update public.students set level = 'n5', created_at = now() - interval '30 weeks' where id in (pg_temp.id('a'), pg_temp.id('b'));
update public.rank_history set created_at = now() - interval '30 weeks' where student_id in (pg_temp.id('a'), pg_temp.id('b'));
-- Small requirements so the test can meet them.
update public.rank_requirements set min_weeks = 24, min_sets = 1, min_acquired = 1, retake_days = 14 where rank = 'n5';

insert into public.sets (id, code, material_type, level, title, status)
values ('00000000-0000-0000-0000-000000000501', 'S501', 'dialogue', 'n5', 'One', 'published');
insert into public.groups (id, name, level, teacher_id, weekday, start_time, timezone, status)
values ('00000000-0000-0000-0000-0000000005a1', 'G5', 'n5', pg_temp.id('t1'), 3, '20:00', 'Asia/Tokyo', 'active');
insert into public.group_members (group_id, student_id) values ('00000000-0000-0000-0000-0000000005a1', pg_temp.id('a'));
insert into public.lessons (id, group_id, set_id, starts_at, teacher_id, status)
values ('00000000-0000-0000-0000-0000000005b1', '00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-000000000501', now() - interval '3 days', pg_temp.id('t1'), 'approved');
insert into public.lesson_attendance (lesson_id, student_id, attended) values ('00000000-0000-0000-0000-0000000005b1', pg_temp.id('a'), true);
insert into public.prep_progress (student_id, set_id, completed_at) values (pg_temp.id('a'), '00000000-0000-0000-0000-000000000501', now());
insert into public.practice_sessions (student_id, set_id, status) values (pg_temp.id('a'), '00000000-0000-0000-0000-000000000501', 'finished');
insert into public.cards (id, student_id, kind, set_id, expression_position, front, back)
values ('00000000-0000-0000-0000-0000000005c1', pg_temp.id('a'), 'expression', '00000000-0000-0000-0000-000000000501', 1, 'f', 'b');
insert into public.card_reviews (card_id, rating) values ('00000000-0000-0000-0000-0000000005c1', 3);
insert into public.vocab (id, surface, reading, lemma, jlpt, source) values ('00000000-0000-0000-0000-0000000005d1', '食べる', 'たべる', '食べる', 5, 'test');
insert into public.student_items (student_id, item_type, item_id, status) values (pg_temp.id('a'), 'vocab', '00000000-0000-0000-0000-0000000005d1', 'acquired');

insert into public.rank_tests (id, rank, title, questions, status)
values ('00000000-0000-0000-0000-0000000005e1', 'n5', 'N5 final', '[{"id":"q1","prompt":"p","choices":["x","y"]},{"id":"q2","prompt":"p","choices":["x","y"]}]', 'published');
insert into public.rank_test_keys (test_id, answers) values ('00000000-0000-0000-0000-0000000005e1', '{"q1":1,"q2":0}');

select tests.login(pg_temp.id('a'));
select is((select sets_done from public.rank_progress()), 1, 'a finished set counts');
select is((select acquired from public.rank_progress()), 1, 'learned items of the rank''s JLPT level count');
select ok(not (select eligible from public.rank_progress()), 'without a teacher''s recommendation the test is closed');
select throws_ok($$ select public.start_rank_test() $$, '42501', null, 'and cannot be started');
select is((select count(*)::int from public.rank_test_keys), 0, 'students cannot read the answer key');
select throws_ok($$ insert into public.rank_endorsements (student_id, rank, endorsed_by) values (auth.uid(), 'n5', auth.uid()) $$,
                 '42501', null, 'students cannot recommend themselves');
select tests.logout();

select tests.login(pg_temp.id('t1'));
select lives_ok($$ insert into public.rank_endorsements (student_id, rank, endorsed_by) values ((select id from ids where name = 'a'), 'n5', auth.uid()) $$,
                'the student''s teacher recommends them');
select throws_ok($$ insert into public.rank_endorsements (student_id, rank, endorsed_by) values ((select id from ids where name = 'b'), 'n5', auth.uid()) $$,
                 '42501', null, 'but not a student they do not teach');
select tests.logout();

select tests.login(pg_temp.id('a'));
select ok((select eligible from public.rank_progress()), 'now the final test is open');
create temp table att as select public.start_rank_test() as id;
grant select on att to authenticated;
select is((select passed from public.submit_rank_test((select id from att), '{"q1":0,"q2":0}')), false, 'a 50% score fails');
select throws_ok($$ select public.start_rank_test() $$, '42501', null, 'a retake waits for the retake period');
select tests.logout();

update public.rank_test_attempts set submitted_at = now() - interval '15 days' where student_id = pg_temp.id('a');
select tests.login(pg_temp.id('a'));
create temp table att2 as select public.start_rank_test() as id;
grant select on att2 to authenticated;
select is((select new_rank from public.submit_rank_test((select id from att2), '{"q1":1,"q2":0}')), 'n4'::public.level, 'a full score passes and moves up');
select tests.logout();
select is((select level from public.students where id = pg_temp.id('a')), 'n4'::public.level, 'the student is now N4');
select is((select reason from public.rank_history where student_id = pg_temp.id('a') order by created_at desc limit 1), 'test', 'the promotion is recorded');
select is((select count(*)::int from public.notifications where kind = 'rank_test_passed' and user_id = pg_temp.id('a')), 2, 'and is told');

select * from finish();
rollback;
