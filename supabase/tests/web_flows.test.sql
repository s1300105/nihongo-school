-- The writes the web screens make with the signed-in user's client (not the service role).
begin;
select plan(18);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('t1',      tests.create_user('t1', '{teacher}')),
  ('support', tests.create_user('support', '{support}')),
  ('admin',   tests.create_user('admin', '{admin}')),
  ('creator', tests.create_user('creator', '{content_creator}')),
  ('a',       tests.create_user('a')),
  ('b',       tests.create_user('b'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

insert into public.sets (id, code, material_type, level, title, status)
values ('00000000-0000-0000-0000-000000000001', 'S001', 'dialogue', 'beginner', 'Ryokan', 'published');
insert into public.groups (id, name, level, teacher_id, weekday, start_time, timezone, status)
values ('00000000-0000-0000-0000-0000000000a1', 'G1', 'beginner', pg_temp.id('t1'), 3, '20:00', 'Asia/Tokyo', 'active');
insert into public.group_members (group_id, student_id) values ('00000000-0000-0000-0000-0000000000a1', pg_temp.id('a'));
insert into public.lessons (id, group_id, set_id, starts_at, teacher_id, status) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1',
   '00000000-0000-0000-0000-000000000001', now() - interval '1 day', pg_temp.id('t1'), 'awaiting_approval');
insert into public.cards (id, student_id, kind, set_id, expression_position, front, back) values
  ('00000000-0000-0000-0000-0000000000e1', pg_temp.id('a'), 'expression', '00000000-0000-0000-0000-000000000001', 1, 'x', 'y');
insert into public.drills (id, student_id, kind, items) values
  ('00000000-0000-0000-0000-0000000000f1', pg_temp.id('a'), 'fix', '[]');

-- Student (review, drills, diary, feedback, account)
select tests.login(pg_temp.id('a'));
select lives_ok($$ insert into public.card_reviews (card_id, rating, scheduled_days)
                   values ('00000000-0000-0000-0000-0000000000e1', 3, 2) $$, 'student logs a card review');
select lives_ok($$ update public.drills set score = 2, completed_at = now() where id = '00000000-0000-0000-0000-0000000000f1' $$,
                'student completes a drill');
select lives_ok($$ insert into public.diary_entries (student_id, text) values (auth.uid(), '週末に温泉に行きました。') $$,
                'student writes a diary entry');
select throws_ok($$ insert into public.diary_entries (student_id, text, correction) values (auth.uid(), 'x', '{}') $$,
                 '42501', null, 'student cannot write their own correction');
select lives_ok($$ insert into public.lesson_feedback (lesson_id, student_id, rating)
                   values ('00000000-0000-0000-0000-0000000000b1', auth.uid(), 5) $$, 'student rates their lesson');
select lives_ok($$ update public.profiles set display_name = 'Anna', timezone = 'Europe/London' where id = auth.uid() $$,
                'student edits their profile');
select lives_ok($$ update public.students set recording_consent_at = now() where id = auth.uid() $$,
                'student gives recording consent');
select lives_ok($$ insert into public.data_requests (user_id, kind) values (auth.uid(), 'export') $$,
                'student requests a data export');
select tests.logout();

select tests.login(pg_temp.id('b'));
select throws_ok($$ insert into public.lesson_feedback (lesson_id, student_id, rating)
                    values ('00000000-0000-0000-0000-0000000000b1', auth.uid(), 1) $$,
                 '42501', null, 'a student outside the group cannot rate the lesson');
select tests.logout();

-- Teacher (attendance, manual mistake, finish)
select tests.login(pg_temp.id('t1'));
select lives_ok($$ insert into public.lesson_attendance (lesson_id, student_id, attended, teacher_comment)
                   values ('00000000-0000-0000-0000-0000000000b1', (select id from ids where name = 'a'), true, 'Great job!') $$,
                'teacher records attendance and a comment');
select lives_ok($$ insert into public.mistakes (student_id, source, source_id, said, correct, type, note_en, status,
                     added_by_teacher, approved_by, approved_at)
                   values ((select id from ids where name = 'a'), 'lesson', '00000000-0000-0000-0000-0000000000b1',
                     '行くました', '行きました', 'conjugation', 'ます-form of 行く is 行きます.', 'approved', true, auth.uid(), now()) $$,
                'teacher adds a mistake by hand');
select throws_ok($$ insert into public.mistakes (student_id, source, source_id, said, correct, type, note_en, status, added_by_teacher)
                    values ((select id from ids where name = 'b'), 'lesson', '00000000-0000-0000-0000-0000000000b1',
                      'x', 'y', 'other', 'z', 'approved', true) $$,
                 '42501', null, 'teacher cannot add a mistake for a student they do not teach');
select lives_ok($$ select public.finish_lesson_approval('00000000-0000-0000-0000-0000000000b1') $$, 'teacher finishes approval');
select tests.logout();

-- Support (level, groups)
select tests.login(pg_temp.id('support'));
select lives_ok($$ update public.students set level = 'intermediate' where id = (select id from ids where name = 'b') $$,
                'support changes a level');
select lives_ok($$ insert into public.group_members (group_id, student_id)
                   values ('00000000-0000-0000-0000-0000000000a1', (select id from ids where name = 'b')) $$,
                'support adds a student to a group');
select tests.logout();

-- Content creator (new draft set and schedule)
select tests.login(pg_temp.id('creator'));
select lives_ok($$ insert into public.sets (code, material_type, level, title, created_by)
                   values ('S002', 'news', 'beginner', 'News', auth.uid()) $$, 'content creator creates a draft set');
select tests.logout();

-- Admin (roles, failed job retry)
select tests.login(pg_temp.id('admin'));
select lives_ok($$ insert into public.user_roles (user_id, role) values ((select id from ids where name = 'b'), 'support') $$,
                'admin grants a role');
select lives_ok($$ update public.jobs set status = 'queued', attempts = 0 where status = 'failed' $$, 'admin can retry jobs');
select tests.logout();

select * from finish();
rollback;
