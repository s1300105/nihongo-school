-- Row level security: who can see and change what.
begin;
select plan(41);

-- Every table in public has RLS turned on.
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0, 'every public table has row level security enabled');

-- People
create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated, anon;
insert into ids values
  ('admin',   tests.create_user('admin',   '{admin}')),
  ('t1',      tests.create_user('t1',      '{teacher}')),
  ('t2',      tests.create_user('t2',      '{teacher}')),
  ('lead',    tests.create_user('lead',    '{teacher,lead_teacher}')),
  ('creator', tests.create_user('creator', '{content_creator}')),
  ('a',       tests.create_user('a')),
  ('b',       tests.create_user('b')),
  ('c',       tests.create_user('c'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

select ok(exists (select 1 from public.students where id = pg_temp.id('a')), 'sign-up creates a students row');
select ok(exists (select 1 from public.user_roles where user_id = pg_temp.id('a') and role = 'student'),
          'sign-up grants the student role');
select is((select display_name from public.profiles where id = pg_temp.id('a')), 'a', 'profile gets display name');

-- Content: one published set, one draft.
insert into public.sets (id, code, material_type, level, title, status) values
  ('00000000-0000-0000-0000-000000000001', 'S001', 'dialogue', 'beginner', 'Ryokan check-in', 'published'),
  ('00000000-0000-0000-0000-000000000002', 'S002', 'news', 'beginner', 'Draft news', 'draft');
insert into public.set_expressions (set_id, position, expression, reading, meaning_en, example_ja, example_en) values
  ('00000000-0000-0000-0000-000000000001', 1, '予約している', 'よやくしている', 'have a reservation', '予約しています。', 'I have a reservation.'),
  ('00000000-0000-0000-0000-000000000002', 1, '発表', 'はっぴょう', 'announcement', '発表しました。', 'announced');

-- Group G1 (teacher t1) with students a and b; c is in no group.
insert into public.groups (id, name, level, teacher_id, weekday, start_time, timezone, status)
values ('00000000-0000-0000-0000-0000000000a1', 'G1', 'beginner', pg_temp.id('t1'), 3, '20:00', 'Asia/Tokyo', 'active');
insert into public.group_members (group_id, student_id) values
  ('00000000-0000-0000-0000-0000000000a1', pg_temp.id('a')),
  ('00000000-0000-0000-0000-0000000000a1', pg_temp.id('b'));
insert into public.lessons (id, group_id, set_id, starts_at, teacher_id, status) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1',
   '00000000-0000-0000-0000-000000000001', now() - interval '1 day', pg_temp.id('t1'), 'awaiting_approval');

-- Practice session and lesson mistakes for student a.
insert into public.practice_sessions (id, student_id, set_id) values
  ('00000000-0000-0000-0000-0000000000c1', pg_temp.id('a'), '00000000-0000-0000-0000-000000000001');
insert into public.practice_messages (session_id, role, content) values
  ('00000000-0000-0000-0000-0000000000c1', 'user', '予約しています');
insert into public.mistakes (id, student_id, source, source_id, said, correct, type, note_en, status) values
  ('00000000-0000-0000-0000-0000000000d1', pg_temp.id('a'), 'lesson', '00000000-0000-0000-0000-0000000000b1',
   '予約するです', '予約しています', 'conjugation', 'Use ている for a current state.', 'pending'),
  ('00000000-0000-0000-0000-0000000000d2', pg_temp.id('a'), 'lesson', '00000000-0000-0000-0000-0000000000b1',
   '大浴場がどこ', '大浴場はどこですか', 'particle', 'Use は for the topic of a question.', 'pending');
insert into public.cards (id, student_id, kind, set_id, expression_position, front, back) values
  ('00000000-0000-0000-0000-0000000000e1', pg_temp.id('a'), 'expression',
   '00000000-0000-0000-0000-000000000001', 1, 'have a reservation', '予約している');

------------------------------------------------------------------------------
-- Student a
------------------------------------------------------------------------------
select tests.login(pg_temp.id('a'));

select is((select count(*)::int from public.profiles), 1, 'student sees only their own profile');
select is((select count(*)::int from public.group_roster('00000000-0000-0000-0000-0000000000a1')), 2,
          'student sees the names of their classmates through group_roster');
select is((select count(*)::int from public.sets), 1, 'student sees published sets only');
select is((select count(*)::int from public.set_expressions), 1, 'student sees expressions of published sets only');
select is((select count(*)::int from public.lessons), 1, 'student sees their group''s lessons');
select is((select count(*)::int from public.practice_messages), 1, 'student sees their own practice messages');
select is((select count(*)::int from public.mistakes), 0, 'student does not see pending mistakes');
select is((select count(*)::int from public.jobs), 0, 'student does not see jobs');
select throws_ok(
  $$ update public.students set level = 'intermediate' where id = auth.uid() $$,
  'P0001', 'only support or admin can change level or status', 'student cannot change their own level');
select lives_ok(
  $$ update public.students set goal = 'Travel in Japan' where id = auth.uid() $$,
  'student can change their goal');
select lives_ok(
  $$ update public.cards set due_at = now() + interval '1 day' where id = '00000000-0000-0000-0000-0000000000e1' $$,
  'student can reschedule their own card');
select throws_ok(
  $$ update public.cards set front = 'x' where id = '00000000-0000-0000-0000-0000000000e1' $$,
  '42501', null, 'student cannot rewrite a card''s text');
select throws_ok(
  $$ select public.enqueue('x', '{}', null) $$,
  '42501', null, 'student cannot enqueue jobs');
select tests.logout();

------------------------------------------------------------------------------
-- Student c (not in the group)
------------------------------------------------------------------------------
select tests.login(pg_temp.id('c'));
select is((select count(*)::int from public.lessons), 0, 'outsider sees no lessons');
select is((select count(*)::int from public.group_roster('00000000-0000-0000-0000-0000000000a1')), 0,
          'outsider gets an empty roster');
select is((select count(*)::int from public.practice_messages), 0, 'outsider sees no one else''s practice');
select tests.logout();

------------------------------------------------------------------------------
-- Teacher t1 (teaches G1)
------------------------------------------------------------------------------
select tests.login(pg_temp.id('t1'));
select is((select count(*)::int from public.profiles where id in (pg_temp.id('a'), pg_temp.id('b'))), 2,
          'teacher sees their students'' profiles');
select is((select count(*)::int from public.profiles where id = pg_temp.id('c')), 0,
          'teacher does not see other students');
select is((select count(*)::int from public.practice_sessions), 0, 'teacher does not see AI practice sessions');
select is((select count(*)::int from public.practice_messages), 0, 'teacher does not see AI practice messages');
select is((select count(*)::int from public.mistakes), 2, 'teacher sees their lesson''s pending mistakes');
select throws_ok(
  $$ select public.finish_lesson_approval('00000000-0000-0000-0000-0000000000b1') $$,
  'P0001', '2 mistakes are still pending', 'cannot finish approval with pending mistakes');
select lives_ok(
  $$ update public.mistakes set status = 'approved', note_en = 'Use ている for a state.'
     where id = '00000000-0000-0000-0000-0000000000d1' $$,
  'teacher approves and edits a mistake');
select lives_ok(
  $$ update public.mistakes set status = 'rejected' where id = '00000000-0000-0000-0000-0000000000d2' $$,
  'teacher rejects a mistake');
select throws_ok(
  $$ update public.mistakes set said = 'x' where id = '00000000-0000-0000-0000-0000000000d1' $$,
  '42501', null, 'teacher cannot rewrite what the student said');
select lives_ok(
  $$ select public.finish_lesson_approval('00000000-0000-0000-0000-0000000000b1') $$,
  'teacher finishes approval');
select throws_ok(
  $$ update public.lessons set starts_at = now() where id = '00000000-0000-0000-0000-0000000000b1' $$,
  'P0001', 'only staff can reschedule or reassign a lesson', 'teacher cannot reschedule a lesson');
select throws_ok(
  $$ update public.teachers set rate_group_jpy = 9999 where id = auth.uid() $$,
  'P0001', 'only admin can change teacher status, rates or contract', 'teacher cannot raise their own rate');
select tests.logout();

select is((select approved_by from public.mistakes where id = '00000000-0000-0000-0000-0000000000d1'),
          pg_temp.id('t1'), 'approval records the teacher');
select ok(exists (select 1 from public.jobs where dedupe_key = 'lesson.cards:00000000-0000-0000-0000-0000000000b1'),
          'finishing approval enqueues lesson.cards');

------------------------------------------------------------------------------
-- Teacher t2 (does not teach G1)
------------------------------------------------------------------------------
select tests.login(pg_temp.id('t2'));
select is((select count(*)::int from public.mistakes), 0, 'other teacher sees no mistakes');
select throws_ok(
  $$ select public.finish_lesson_approval('00000000-0000-0000-0000-0000000000b1') $$,
  '42501', 'not your lesson', 'other teacher cannot finish approval');
select tests.logout();

-- Student a now sees only the approved mistake.
select tests.login(pg_temp.id('a'));
select is((select count(*)::int from public.mistakes), 1, 'student sees approved mistakes only');
select tests.logout();

------------------------------------------------------------------------------
-- Content creator and anon
------------------------------------------------------------------------------
select tests.login(pg_temp.id('creator'));
select is((select count(*)::int from public.sets), 2, 'content creator sees drafts');
select lives_ok(
  $$ update public.sets set status = 'review' where code = 'S002' $$,
  'content creator can send a draft to review');
select throws_ok(
  $$ update public.sets set status = 'published' where code = 'S002' $$,
  'P0001', 'only lead teacher or admin can approve, publish or archive a set',
  'content creator cannot publish');
select tests.logout();

select tests.login_anon();
select throws_ok($$ select count(*) from public.sets $$, '42501', null, 'anonymous visitors cannot read sets');
select tests.logout();

select * from finish();
rollback;
