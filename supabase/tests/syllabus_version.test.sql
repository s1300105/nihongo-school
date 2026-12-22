-- Every write to the syllabus gives it a new version, which the app's servers check before using what they have kept.
begin;
select plan(9);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values ('student', tests.create_user('student'));
create temp table seen (version uuid) on commit drop;
create function pg_temp.moved() returns boolean language plpgsql as $$
declare v uuid; was uuid;
begin
  select version into v from public.syllabus_version;
  select version into was from seen;
  delete from seen; insert into seen values (v);
  return v is not null and v is distinct from was;
end $$;
select pg_temp.moved();

select ok(not pg_temp.moved(), 'nothing written: the version stays');
insert into public.syllabus_towns (id, rank, number, name_en, name_ja) values ('00000000-0000-0000-0000-000000000b01', 'n1', 8, 'Pass', '峠');
select ok(pg_temp.moved(), 'a new town moves it');
insert into public.syllabus_places (id, town_id, rank, number, seq, scene_en, scene_ja, can_do_en)
values ('00000000-0000-0000-0000-000000000b08', '00000000-0000-0000-0000-000000000b01', 'n1', 8, 71, 'Shrine', '社', 'Pray');
select ok(pg_temp.moved(), 'a new place moves it');
insert into public.syllabus_content (place_id, content) values ('00000000-0000-0000-0000-000000000b08', '{"words": []}');
select ok(pg_temp.moved(), 'new content moves it');

set local role service_role;
update public.syllabus_content set content = '{"words": [1]}' where place_id = '00000000-0000-0000-0000-000000000b08';
reset role;
select ok(pg_temp.moved(), 'content changed through the API moves it');
delete from public.syllabus_content where place_id = '00000000-0000-0000-0000-000000000b08';
select ok(pg_temp.moved(), 'content taken away moves it');
delete from public.syllabus_items where rank = 'n1';
select ok(pg_temp.moved(), 'a write to the items moves it');

select tests.login((select id from ids where name = 'student'));
select is((select count(*)::int from public.syllabus_version), 1, 'a student may read the version');
select throws_ok($$ update public.syllabus_version set version = gen_random_uuid() $$, '42501', null, 'but not write it');

select * from finish();
rollback;
