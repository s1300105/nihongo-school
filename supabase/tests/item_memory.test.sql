-- Item memory and memory reviews: read by the student (and an admin), never written by a student directly;
-- the review reward gives XP for the first three reviews of a day and cucumbers for fixed homework.
begin;
select plan(15);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values ('a', tests.create_user('a')), ('b', tests.create_user('b')), ('s', tests.create_user('s', array['admin']::public.app_role[]));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

insert into public.item_memory (student_id, rank, code, due_at, stability, reps)
values (pg_temp.id('a'), 'n5', 'V0001', now(), 4, 1), (pg_temp.id('b'), 'n5', 'V0001', now(), 2, 1);

select tests.login(pg_temp.id('a'));
select throws_ok($$ update public.item_memory set missed_right = null $$, '42501', null, 'a student cannot take the mark of a mistake away');
select is((select count(*)::int from public.item_memory), 1, 'a student reads only their own memory');
select throws_ok($$ insert into public.item_memory (student_id, rank, code, due_at) values (auth.uid(), 'n5', 'V0002', now()) $$,
  '42501', null, 'a student cannot add memory');
select throws_ok($$ update public.item_memory set stability = 99 $$, '42501', null, 'nor change it');
select throws_ok($$ delete from public.item_memory $$, '42501', null, 'nor delete it');
select throws_ok($$ insert into public.memory_reviews (student_id, rank, correct, total, day) values (auth.uid(), 'n5', 5, 5, current_date) $$,
  '42501', null, 'nor write reviews directly');
select throws_ok($$ select public.finish_memory_review('n5', 6, 5, 0, 0) $$, '22023', null, 'a bad result is refused');

select is((public.finish_memory_review('n5', 7, 8, 2, 2)->>'xp')::int, 13, 'a review gives 1 XP a question and 5 more for five or more');
select is((select sum(amount)::int from public.coin_events where reason = 'homework'), 5, 'fixed homework gives 5 cucumbers');
select is((public.finish_memory_review('n5', 30, 30, 1, 3)->>'xp')::int, 20, 'at most 15 + 5 XP');
select is((select count(*)::int from public.coin_events where reason = 'homework'), 1, 'homework not all fixed gives no cucumbers');
select is((public.finish_memory_review('n5', 3, 4, 0, 0)->>'xp')::int, 4, 'the third review of the day still gives XP');
select is((public.finish_memory_review('n5', 9, 9, 2, 2)->>'xp')::int, 0, 'the fourth gives nothing');

select tests.logout();
select throws_ok($$ update public.item_memory set missed_right = 2 $$, '23514', null, 'an item right on two days has no mark');

select tests.login(pg_temp.id('s'));
select is((select count(*)::int from public.item_memory), 2, 'an admin reads every student''s memory');

select * from finish();
rollback;
