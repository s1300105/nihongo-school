-- How often each sentence was asked: counted by the server alone, read by the student and an admin, gone on a reset.
begin;
select plan(10);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values ('a', tests.create_user('a')), ('b', tests.create_user('b')), ('s', tests.create_user('s', array['admin']::public.app_role[]));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

select public.record_sentences(pg_temp.id('a'), 'n5', array['ここです。', 'ここです。', 'そこです。', '']);
select public.record_sentences(pg_temp.id('a'), 'n5', array['そこです。']);
select public.record_sentences(pg_temp.id('b'), 'n5', array['そこです。']);
select is(public.sentence_counts(pg_temp.id('a'), 'n5'), '{"ここです。": 2, "そこです。": 2}'::jsonb, 'each time is counted, and an empty one is not');
select is(public.sentence_counts(pg_temp.id('a'), 'n4'), '{}'::jsonb, 'by rank');

select tests.login(pg_temp.id('a'));
select is((select count(*)::int from public.sentence_exposures), 2, 'a student reads only their own');
select is(public.sentence_counts(pg_temp.id('b'), 'n5'), '{}'::jsonb, 'nor do the counts show another''s');
select throws_ok($$ select public.record_sentences(auth.uid(), 'n5', array['x']) $$, '42501', null, 'a student cannot count');
select throws_ok($$ insert into public.sentence_exposures (student_id, rank, sentence) values (auth.uid(), 'n5', 'x') $$, '42501', null, 'nor add one');
select throws_ok($$ update public.sentence_exposures set seen = 0 $$, '42501', null, 'nor change one');

select tests.login(pg_temp.id('s'));
select is(public.sentence_counts(pg_temp.id('a'), 'n5') ->> 'ここです。', '2', 'an admin reads a student''s');
select lives_ok($$ select public.admin_reset_progress(pg_temp.id('a')) $$, 'a student starts over');
select is((select count(*)::int from public.sentence_exposures), 1, 'and only their counts are gone');

select * from finish();
rollback;
