-- Content reviews: only an admin reads or writes them.
begin;
select plan(7);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('student', tests.create_user('student')),
  ('admin', tests.create_user('admin', '{admin}'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

insert into public.syllabus_towns (id, rank, number, map, name_en, name_ja)
values ('00000000-0000-0000-0000-000000000801', 'n5', 1, 'n5-pond', 'Kappa''s Pond', 'かっぱ淵');
insert into public.syllabus_places (id, town_id, rank, number, seq, scene_en, scene_ja, can_do_en)
values ('00000000-0000-0000-0000-000000000811', '00000000-0000-0000-0000-000000000801', 'n5', 1, 1, 'Riverbank', '川辺', 'Say hello');

select tests.login(pg_temp.id('admin'));
select lives_ok(
  $$ insert into public.content_reviews (place_id, item, verdict, issues, comment)
     values ('00000000-0000-0000-0000-000000000811', 'sentence:私はかっぱです。', 'problem', '{ja,en}', 'おかしい') $$,
  'an admin writes a review');
select is((select reviewed_by from public.content_reviews), pg_temp.id('admin'), 'it records who reviewed');
select throws_ok(
  $$ insert into public.content_reviews (place_id, item, verdict, issues)
     values ('00000000-0000-0000-0000-000000000811', 'word:V0001', 'problem', '{nonsense}') $$,
  '23514', null, 'only known kinds of problem');
select throws_ok(
  $$ insert into public.content_reviews (place_id, item, verdict, issues)
     values ('00000000-0000-0000-0000-000000000811', 'word:V0002', 'ok', '{ja}') $$,
  '23514', null, 'a fine item has no problems');

select tests.login(pg_temp.id('student'));
select is((select count(*)::int from public.content_reviews), 0, 'a student sees no reviews');
select throws_ok(
  $$ insert into public.content_reviews (place_id, item, verdict)
     values ('00000000-0000-0000-0000-000000000811', 'word:V0003', 'ok') $$,
  '42501', null, 'and cannot write one');
update public.content_reviews set comment = 'x';
select tests.login(pg_temp.id('admin'));
select is((select comment from public.content_reviews), 'おかしい', 'nor change one');

select * from finish();
rollback;
