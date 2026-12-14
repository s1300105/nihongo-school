-- The writes the web screens make with the signed-in user's client (not the service role).
begin;
select plan(7);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('admin', tests.create_user('admin', '{admin}')),
  ('a',     tests.create_user('a')),
  ('b',     tests.create_user('b'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

-- Student (account)
select tests.login(pg_temp.id('a'));
select lives_ok($$ update public.profiles set display_name = 'Anna', timezone = 'Europe/London' where id = auth.uid() $$,
                'student edits their profile');
select lives_ok($$ insert into public.data_requests (user_id, kind) values (auth.uid(), 'export') $$,
                'student requests a data export');
select lives_ok($$ insert into public.saved_words (student_id, label, reading, meaning) values (auth.uid(), '水', 'みず', 'water') $$,
                'student saves a word');
select tests.logout();

-- Admin (the admin pages use the admin functions; the table rights stay for the server's tools)
select tests.login(pg_temp.id('admin'));
select is((select count(*)::int from public.students where id = (select id from ids where name = 'a')), 1, 'an admin sees students');
select lives_ok($$ update public.students set level = 'n3' where id = (select id from ids where name = 'b') $$,
                'an admin changes a rank');
select lives_ok($$ insert into public.user_roles (user_id, role) values ((select id from ids where name = 'b'), 'admin') $$,
                'an admin grants the admin role');
select lives_ok($$ update public.jobs set status = 'queued', attempts = 0 where status = 'failed' $$, 'an admin can retry jobs');
select tests.logout();

select * from finish();
rollback;
