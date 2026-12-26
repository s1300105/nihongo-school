-- Saving once: a second try with the same key gives the first one's reward back and saves nothing.
begin;
select plan(16);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values ('a', tests.create_user('a')), ('b', tests.create_user('b'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;
create function pg_temp.key(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

insert into public.syllabus_towns (id, rank, number, name_en, name_ja)
values ('00000000-0000-0000-0000-000000000901', 'n5', 2, 'Market', '市場町');
insert into public.syllabus_places (id, town_id, rank, number, seq, scene_en, scene_ja, can_do_en)
values ('00000000-0000-0000-0000-000000000913', '00000000-0000-0000-0000-000000000901', 'n5', 3, 12, 'Stall', '店', 'Ask');
insert into public.syllabus_content (place_id, content)
values ('00000000-0000-0000-0000-000000000913', '{"call": {"from": "tanuki", "lines": []}}');

select tests.login(pg_temp.id('a'));
create temp table lesson on commit drop as
  select '{"place": "00000000-0000-0000-0000-000000000913", "lesson": 3, "correct": 8, "total": 10, "items": ["V0001"]}'::jsonb as args;

create temp table first on commit drop as select public.save_once(pg_temp.key(1), 'lesson', args) as r from lesson;
select is((select (r ->> 'coins')::int from first), 5, 'the first try saves the lesson');
select is((select r -> 'again' from first), null, 'and says nothing of an earlier one');
select is((select public.save_once(pg_temp.key(1), 'lesson', args) from lesson), (select r || '{"again": true}' from first), 'a second try gives the same reward back');
select is((select count(*)::int from public.place_runs where student_id = pg_temp.id('a')), 1, 'one lesson is kept');
select is((select sum(amount)::int from public.coin_events where student_id = pg_temp.id('a')), 5, 'with its cucumbers once');
select is((select (public.save_once(pg_temp.key(2), 'lesson', args) ->> 'coins')::int from lesson), 5, 'played again (another key), it counts again');
select is((select count(*)::int from public.place_runs where student_id = pg_temp.id('a')), 2, 'as a lesson of its own');

select throws_ok($$ select public.save_once(pg_temp.key(3), 'review', '{"rank": "n5", "correct": 6, "total": 5, "homework_fixed": 0, "homework_total": 0}') $$, '22023', null, 'a bad result is refused');
select lives_ok($$ select public.save_once(pg_temp.key(3), 'review', '{"rank": "n5", "correct": 5, "total": 5, "homework_fixed": 0, "homework_total": 0}') $$, 'and its key is still free');
select throws_ok($$ select public.save_once(pg_temp.key(4), 'speed', '{"rank": "n5", "correct": 5, "total": 5, "items": ["V0001"]}') $$, '22023', null, 'a speed review is no longer saved');
select lives_ok($$ select public.save_once(pg_temp.key(5), 'quiz', '{"rank": "n5", "correct": 5, "total": 5, "items": []}') $$, 'a word quiz');
select is((public.save_once(pg_temp.key(6), 'call', '{"place": "00000000-0000-0000-0000-000000000913", "said": 4, "total": 4}') ->> 'coins')::int, 10, 'and a call');
select throws_ok($$ select public.save_once(pg_temp.key(7), 'gift', '{}') $$, '22023', null, 'nothing else is');
select throws_ok($$ select * from public.saves $$, '42501', null, 'a student cannot read the kept rewards');

select tests.login(pg_temp.id('b'));
select is((select public.save_once(pg_temp.key(1), 'lesson', args) -> 'again' from lesson), null, 'another student''s key is their own');
select is((select count(*)::int from public.place_runs where student_id = pg_temp.id('b')), 1, 'and saves their lesson');

select * from finish();
rollback;
