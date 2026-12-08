-- Curriculum: units of each rank, and sets placed in a unit's lessons.
begin;
select plan(9);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('a', tests.create_user('a')),
  ('creator', tests.create_user('creator', '{content_creator}'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;
create function pg_temp.unit(r public.level, p int) returns uuid language sql stable as $$
  select id from public.units where rank = r and position = p $$;

select ok(
  (select bool_and(total >= r.min_sets)
     from public.rank_requirements r
     join (select rank, sum(lessons) total from public.units group by rank) u using (rank)),
  'each rank''s default curriculum has at least as many lessons as the sets its final test asks for');

insert into public.sets (id, code, material_type, level, title, status)
values ('00000000-0000-0000-0000-000000000601', 'S601', 'dialogue', 'n5', 'One', 'draft'),
       ('00000000-0000-0000-0000-000000000602', 'S602', 'dialogue', 'n5', 'Two', 'draft'),
       ('00000000-0000-0000-0000-000000000603', 'S603', 'dialogue', 'n4', 'Three', 'draft');

select tests.login(pg_temp.id('creator'));
select lives_ok(
  format($$ update public.sets set unit_id = %L, unit_lesson = 1 where code = 'S601' $$, pg_temp.unit('n5', 1)),
  'an editor places a set in a lesson of its rank''s unit');
select throws_ok(
  format($$ update public.sets set unit_id = %L, unit_lesson = 1 where code = 'S602' $$, pg_temp.unit('n5', 1)),
  '23505', null, 'a lesson holds one set');
select throws_like(
  format($$ update public.sets set unit_id = %L, unit_lesson = 2 where code = 'S603' $$, pg_temp.unit('n5', 1)),
  '%but unit%', 'a set cannot go into another rank''s unit');
select throws_like(
  format($$ update public.sets set unit_id = %L, unit_lesson = 9 where code = 'S602' $$, pg_temp.unit('n5', 1)),
  '%has 4 lessons%', 'nor past the unit''s last lesson');
select throws_ok(
  $$ update public.sets set unit_lesson = 2 where code = 'S602' $$,
  '23514', null, 'a lesson number needs a unit');
select lives_ok(
  $$ update public.units set goal = 'Say hello.' where rank = 'n5' and position = 1 $$,
  'editors change a unit''s goal');
select tests.logout();

select tests.login(pg_temp.id('a'));
select is((select count(*)::int from public.units where rank = 'n5'), 6, 'students see the units of a rank');
update public.units set title = 'Hacked' where rank = 'n5' and position = 1;
select tests.logout();
select is((select title from public.units where rank = 'n5' and position = 1), 'Hello!', 'but cannot change them');

select * from finish();
rollback;
