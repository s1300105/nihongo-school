-- Teacher picks: the lesson's teacher chooses what students review; the cards come first, with a note.
begin;
select plan(11);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('a', tests.create_user('a')),
  ('b', tests.create_user('b')),
  ('outsider', tests.create_user('outsider')),
  ('t1', tests.create_user('t1', '{teacher}')),
  ('t2', tests.create_user('t2', '{teacher}'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

insert into public.sets (id, code, material_type, level, title, status)
values ('00000000-0000-0000-0000-000000000701', 'S701', 'dialogue', 'n5', 'Picks', 'published');
insert into public.set_expressions (set_id, position, expression, reading, meaning_en, example_ja, example_en) values
  ('00000000-0000-0000-0000-000000000701', 1, '予約', 'よやく', 'reservation', '予約があります。', 'I have a reservation.'),
  ('00000000-0000-0000-0000-000000000701', 2, '大丈夫', 'だいじょうぶ', 'all right', '大丈夫です。', 'It''s fine.');
insert into public.groups (id, name, level, teacher_id, weekday, start_time, timezone, status)
values ('00000000-0000-0000-0000-0000000007a1', 'G7', 'n5', pg_temp.id('t1'), 3, '20:00', 'Asia/Tokyo', 'active');
insert into public.group_members (group_id, student_id) values
  ('00000000-0000-0000-0000-0000000007a1', pg_temp.id('a')),
  ('00000000-0000-0000-0000-0000000007a1', pg_temp.id('b'));
insert into public.lessons (id, group_id, set_id, starts_at, teacher_id, status)
values ('00000000-0000-0000-0000-0000000007b1', '00000000-0000-0000-0000-0000000007a1', '00000000-0000-0000-0000-000000000701', now(), pg_temp.id('t1'), 'scheduled');
-- a already has a card for expression 1, due in a week.
insert into public.cards (student_id, kind, set_id, expression_position, front, back, due_at)
values (pg_temp.id('a'), 'expression', '00000000-0000-0000-0000-000000000701', 1, 'reservation', '予約', now() + interval '7 days');

select tests.login(pg_temp.id('t1'));
select is(
  public.pick_for_review('00000000-0000-0000-0000-0000000007b1', array[pg_temp.id('a'), pg_temp.id('b')], '{1,2}', 'How do you say "check-out"?', 'チェックアウト', 'Use it next class'),
  6, 'the teacher picks two expressions and a written card for two students');
select is((select count(*)::int from public.lesson_review_picks('00000000-0000-0000-0000-0000000007b1')), 6, 'and sees what was picked');
select throws_ok(
  format($$ select public.pick_for_review('00000000-0000-0000-0000-0000000007b1', array[%L::uuid], '{1}') $$, pg_temp.id('outsider')),
  '42501', null, 'only students of the lesson''s group');
select throws_like(
  $$ select public.pick_for_review('00000000-0000-0000-0000-0000000007b1', array[(select id from ids where name = 'a')], '{}', 'front only') $$,
  '%both sides%', 'a written card needs both sides');
select tests.logout();

select tests.login(pg_temp.id('a'));
select ok((select due_at <= now() and picked_by is not null from public.cards where expression_position = 1), 'an existing card is brought forward and marked');
select is((select pick_note from public.cards where kind = 'note'), 'Use it next class', 'the note reaches the student');
select is((select count(*)::int from public.cards), 3, 'one card per pick, no duplicates');
select throws_ok($$ select public.pick_for_review('00000000-0000-0000-0000-0000000007b1', array[auth.uid()], '{1}') $$, '42501', null, 'students cannot pick');
select tests.logout();

select tests.login(pg_temp.id('t2'));
select throws_ok(
  format($$ select public.unpick_review(%L) $$, (select id from public.cards where kind = 'note' and student_id = pg_temp.id('a'))),
  '42501', null, 'another teacher cannot take a pick back');
select tests.logout();

select tests.login(pg_temp.id('t1'));
select public.unpick_review((select card_id from public.lesson_review_picks('00000000-0000-0000-0000-0000000007b1') where kind = 'note' and student_id = pg_temp.id('a')));
select public.unpick_review((select card_id from public.lesson_review_picks('00000000-0000-0000-0000-0000000007b1') where expression_position = 1 and student_id = pg_temp.id('a')));
select is((select count(*)::int from public.lesson_review_picks('00000000-0000-0000-0000-0000000007b1') where student_id = pg_temp.id('a')), 1, 'the teacher takes picks back');
select tests.logout();
select is((select count(*)::int from public.cards where student_id = pg_temp.id('a')), 2, 'a written card is deleted, an expression card stays');

select * from finish();
rollback;
