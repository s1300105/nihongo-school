-- Syllabus: towns, places and items; a set in a place is approved only after its syllabus check passes.
begin;
select plan(12);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('student', tests.create_user('student')),
  ('creator', tests.create_user('creator', '{content_creator}')),
  ('lead', tests.create_user('lead', '{lead_teacher}'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

insert into public.syllabus_towns (id, rank, number, map, name_en, name_ja)
values ('00000000-0000-0000-0000-000000000701', 'n5', 1, 'n5-pond', 'Kappa''s Pond', 'かっぱ淵');
insert into public.syllabus_places (id, town_id, rank, number, seq, scene_en, scene_ja, can_do_en)
values ('00000000-0000-0000-0000-000000000711', '00000000-0000-0000-0000-000000000701', 'n5', 1, 1, 'Riverbank', '川辺', 'Say hello');
insert into public.syllabus_items (rank, kind, code, place_id, position, label, reading)
values ('n5', 'word', 'V0001', '00000000-0000-0000-0000-000000000711', 1, '私', 'わたし');
insert into public.sets (id, code, material_type, level, title, status, syllabus_place_id)
values ('00000000-0000-0000-0000-000000000721', 'S721', 'dialogue', 'n5', 'Hello', 'review', '00000000-0000-0000-0000-000000000711');
insert into public.set_contents (set_id, body) values ('00000000-0000-0000-0000-000000000721', '{"lines": []}');

select tests.login(pg_temp.id('student'));
select is((select count(*)::int from public.syllabus_items), 1, 'a signed-in user reads the syllabus');
select throws_ok(
  $$ insert into public.syllabus_exceptions (rank, form) values ('n5', 'てんぐ') $$,
  '42501', null, 'a student cannot change it');

select tests.login(pg_temp.id('creator'));
select lives_ok(
  $$ insert into public.syllabus_exceptions (rank, form) values ('n5', 'てんぐ') $$,
  'an editor can');

select tests.login(pg_temp.id('lead'));
select throws_like(
  $$ update public.sets set status = 'approved' where code = 'S721' $$,
  '%has not passed the syllabus check%', 'a set in a place is not approved before its check');
select throws_like(
  $$ update public.sets set status = 'approved', syllabus_check = '{"ok": false}' where code = 'S721' $$,
  '%has not passed the syllabus check%', 'nor when the check found problems');
select lives_ok(
  $$ update public.sets set syllabus_check = '{"ok": true}' where code = 'S721' $$,
  'the check result is stored');
select lives_ok(
  $$ update public.sets set status = 'approved' where code = 'S721' $$,
  'and then the set is approved');

select tests.logout();
update public.set_contents set body_furigana_html = '<p>わたし</p>' where set_id = '00000000-0000-0000-0000-000000000721';
select is((select syllabus_check ->> 'ok' from public.sets where code = 'S721'), 'true',
  'furigana and other non-text columns keep the result');
update public.set_contents set body = '{"lines": [{"ja": "せんせい"}]}' where set_id = '00000000-0000-0000-0000-000000000721';
select is((select syllabus_check from public.sets where code = 'S721'), null, 'a change to the text clears it');
select throws_like(
  $$ update public.sets set status = 'published' where code = 'S721' $$,
  '%has not passed the syllabus check%', 'so the set is not published until it is checked again');

update public.sets set syllabus_check = '{"ok": true}' where code = 'S721';
update public.sets set syllabus_place_id = null where code = 'S721';
select is((select syllabus_check from public.sets where code = 'S721'), null, 'moving a set out of its place clears the result');

insert into public.sets (code, material_type, level, title, status)
values ('S722', 'dialogue', 'n5', 'Old', 'review');
select lives_ok(
  $$ update public.sets set status = 'approved' where code = 'S722' $$,
  'a set in no place is approved as before');

select * from finish();
rollback;
