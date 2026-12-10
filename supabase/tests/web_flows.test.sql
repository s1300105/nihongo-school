-- The writes the web screens make with the signed-in user's client (not the service role).
begin;
select plan(11);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('support', tests.create_user('support', '{support}')),
  ('admin',   tests.create_user('admin', '{admin}')),
  ('creator', tests.create_user('creator', '{content_creator}')),
  ('a',       tests.create_user('a')),
  ('b',       tests.create_user('b'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

insert into public.sets (id, code, material_type, level, title, status)
values ('00000000-0000-0000-0000-000000000001', 'S001', 'dialogue', 'n4', 'Ryokan', 'published');
insert into public.cards (id, student_id, kind, set_id, expression_position, front, back) values
  ('00000000-0000-0000-0000-0000000000e1', pg_temp.id('a'), 'expression', '00000000-0000-0000-0000-000000000001', 1, 'x', 'y');
insert into public.drills (id, student_id, kind, items) values
  ('00000000-0000-0000-0000-0000000000f1', pg_temp.id('a'), 'fix', '[]');

-- Student (review, drills, diary, account)
select tests.login(pg_temp.id('a'));
select lives_ok($$ insert into public.card_reviews (card_id, rating, scheduled_days)
                   values ('00000000-0000-0000-0000-0000000000e1', 3, 2) $$, 'student logs a card review');
select lives_ok($$ update public.drills set score = 2, completed_at = now() where id = '00000000-0000-0000-0000-0000000000f1' $$,
                'student completes a drill');
select lives_ok($$ insert into public.diary_entries (student_id, text) values (auth.uid(), '週末に温泉に行きました。') $$,
                'student writes a diary entry');
select throws_ok($$ insert into public.diary_entries (student_id, text, correction) values (auth.uid(), 'x', '{}') $$,
                 '42501', null, 'student cannot write their own correction');
select lives_ok($$ update public.profiles set display_name = 'Anna', timezone = 'Europe/London' where id = auth.uid() $$,
                'student edits their profile');
select lives_ok($$ insert into public.data_requests (user_id, kind) values (auth.uid(), 'export') $$,
                'student requests a data export');
select tests.logout();

-- Support (level)
select tests.login(pg_temp.id('support'));
select lives_ok($$ update public.students set level = 'n3' where id = (select id from ids where name = 'b') $$,
                'support changes a level');
select is((select count(*)::int from public.students where id = (select id from ids where name = 'a')), 1, 'support sees students');
select tests.logout();

-- Content creator (new draft set)
select tests.login(pg_temp.id('creator'));
select lives_ok($$ insert into public.sets (code, material_type, level, title, created_by)
                   values ('S002', 'news', 'n4', 'News', auth.uid()) $$, 'content creator creates a draft set');
select tests.logout();

-- Admin (roles, failed job retry)
select tests.login(pg_temp.id('admin'));
select lives_ok($$ insert into public.user_roles (user_id, role) values ((select id from ids where name = 'b'), 'support') $$,
                'admin grants a role');
select lives_ok($$ update public.jobs set status = 'queued', attempts = 0 where status = 'failed' $$, 'admin can retry jobs');
select tests.logout();

select * from finish();
rollback;
