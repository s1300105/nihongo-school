-- Syllabus: towns, places and items are read by everyone signed in and changed only by an admin (or the server).
begin;
select plan(4);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('student', tests.create_user('student')),
  ('admin', tests.create_user('admin', '{admin}'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

insert into public.syllabus_towns (id, rank, number, map, name_en, name_ja)
values ('00000000-0000-0000-0000-000000000701', 'n5', 1, 'n5-pond', 'Kappa''s Pond', 'かっぱ淵');
insert into public.syllabus_places (id, town_id, rank, number, seq, scene_en, scene_ja, can_do_en)
values ('00000000-0000-0000-0000-000000000711', '00000000-0000-0000-0000-000000000701', 'n5', 1, 1, 'Riverbank', '川辺', 'Say hello');
insert into public.syllabus_items (rank, kind, code, place_id, position, label, reading)
values ('n5', 'word', 'V0001', '00000000-0000-0000-0000-000000000711', 1, '私', 'わたし');

select tests.login(pg_temp.id('student'));
select is((select count(*)::int from public.syllabus_items), 1, 'a signed-in user reads the syllabus');
select throws_ok(
  $$ insert into public.syllabus_exceptions (rank, form) values ('n5', 'てんぐ') $$,
  '42501', null, 'a student cannot change it');
select throws_ok(
  $$ insert into public.syllabus_content (place_id, content) values ('00000000-0000-0000-0000-000000000711', '{}') $$,
  '42501', null, 'nor write a place''s lessons');

select tests.login(pg_temp.id('admin'));
select lives_ok(
  $$ insert into public.syllabus_exceptions (rank, form) values ('n5', 'てんぐ') $$,
  'an admin can');

select * from finish();
rollback;
