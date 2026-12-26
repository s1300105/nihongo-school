-- Row level security and the admin functions: who can see and change what. Two roles: student and admin.
begin;
select plan(31);

-- Every table in public has RLS turned on.
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0, 'every public table has row level security enabled');

-- People
create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated, anon;
insert into ids values
  ('admin', tests.create_user('admin', '{admin}')),
  ('a',     tests.create_user('a')),
  ('c',     tests.create_user('c'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

select ok(exists (select 1 from public.students where id = pg_temp.id('a')), 'sign-up creates a students row');
select ok(exists (select 1 from public.user_roles where user_id = pg_temp.id('a') and role = 'student'),
          'sign-up grants the student role');
select is((select display_name from public.profiles where id = pg_temp.id('a')), 'a', 'profile gets display name');
select throws_ok($$ insert into public.user_roles (user_id, role) values ((select id from ids where name = 'a'), 'support') $$,
  '23514', null, 'the old staff roles cannot be given');

-- Student a has studied: a lesson, a meeting, a memory, a day studied and cucumbers.
insert into public.syllabus_towns (id, rank, number, name_en, name_ja) values ('00000000-0000-0000-0000-000000000701', 'n5', 1, 'Pond', 'かっぱ淵');
insert into public.syllabus_places (id, town_id, rank, number, seq, scene_en, scene_ja, can_do_en)
values ('00000000-0000-0000-0000-000000000711', '00000000-0000-0000-0000-000000000701', 'n5', 1, 1, 'Hut', '小屋', 'Greet');
insert into public.place_runs (student_id, place_id, lesson, finished_at, correct, total)
values (pg_temp.id('a'), '00000000-0000-0000-0000-000000000711', 1, now(), 9, 10);
insert into public.item_exposures (student_id, rank, code, seen) values (pg_temp.id('a'), 'n5', 'V0001', 3);
insert into public.item_memory (student_id, rank, code, due_at, stability) values (pg_temp.id('a'), 'n5', 'V0001', now() - interval '1 hour', 3);
insert into public.study_days (student_id, day) values (pg_temp.id('a'), public.local_day(pg_temp.id('a')));
insert into public.coin_events (student_id, amount, reason) values (pg_temp.id('a'), 10, 'lesson');

------------------------------------------------------------------------------
-- Students
------------------------------------------------------------------------------
select tests.login(pg_temp.id('a'));
select is((select count(*)::int from public.profiles), 1, 'a student sees only their own profile');
select is((select count(*)::int from public.place_runs), 1, 'and their own lessons');
select is((select count(*)::int from public.jobs), 0, 'a student does not see jobs');
select throws_ok(
  $$ update public.students set level = 'n3' where id = auth.uid() $$,
  'P0001', 'only an admin can change rank or status', 'a student cannot change their own rank');
select lives_ok($$ update public.students set goal = 'Travel in Japan' where id = auth.uid() $$, 'a student can change their goal');
select throws_ok($$ select public.enqueue('x', '{}', null) $$, '42501', null, 'a student cannot enqueue jobs');
select throws_ok($$ select * from public.admin_students() $$, '42501', null, 'a student cannot list the students');
select throws_ok($$ select public.admin_reset_progress(auth.uid(), true) $$, '42501', null, 'nor reset progress');
select throws_ok($$ select public.admin_set_admin(auth.uid(), true) $$, '42501', null, 'nor make themselves an admin');
select throws_ok($$ select public.admin_set_level(auth.uid(), 'n1') $$, '42501', null, 'nor set their rank');
select tests.logout();

select tests.login(pg_temp.id('c'));
select is((select count(*)::int from public.profiles where id = pg_temp.id('a')), 0, 'a student does not see others');
select is((select count(*)::int from public.item_memory), 0, 'nor their memory');
select tests.logout();

------------------------------------------------------------------------------
-- The admin
------------------------------------------------------------------------------
select tests.login(pg_temp.id('admin'));
select is((select count(*)::int from public.profiles where id in (pg_temp.id('a'), pg_temp.id('c'))), 2, 'an admin sees every profile');
select is((select count(*)::int from public.item_memory where student_id = pg_temp.id('a')), 1, 'and every student''s memory');
create temp table list as select * from public.admin_students();
grant select on list to authenticated;
select is((select count(*)::int from list), 3, 'the student list has every account');
select is((select (lessons_done, items_met, items_due, streak) from list where id = pg_temp.id('a')), (1, 1, 1, 1),
          'with each student''s lessons, meetings, memory due and streak');
select ok((select is_admin from list where id = pg_temp.id('admin')), 'and who is an admin');

select lives_ok($$ select public.admin_set_level((select id from ids where name = 'a'), 'n4') $$, 'an admin sets a rank');
select is((select level::text from public.students where id = pg_temp.id('a')), 'n4', 'which is saved');

select lives_ok($$ select public.admin_reset_progress((select id from ids where name = 'a'), false) $$, 'an admin resets a student''s learning');
select is((select count(*)::int from public.place_runs where student_id = pg_temp.id('a')) + (select count(*)::int from public.item_memory where student_id = pg_temp.id('a')),
          0, 'their lessons and memory are gone');
select is((select count(*)::int from public.study_days where student_id = pg_temp.id('a')), 1, 'the days they studied stay without the game reset');
select lives_ok($$ select public.admin_reset_progress((select id from ids where name = 'a'), true) $$, 'the game reset');
select is((select count(*)::int from public.study_days where student_id = pg_temp.id('a')) + (select count(*)::int from public.coin_events where student_id = pg_temp.id('a')),
          0, 'takes those days and their cucumbers too');

select lives_ok($$ select public.admin_set_admin((select id from ids where name = 'c'), true) $$, 'an admin makes another admin');
select throws_ok($$ select public.admin_set_admin(auth.uid(), false) $$, 'P0001', 'you cannot remove your own admin role', 'but cannot remove their own');
select tests.logout();

select * from finish();
rollback;
