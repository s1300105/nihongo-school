-- Substitute teaching: request, accept, staff assignment, cancel, and what each side can then see.
begin;
select plan(22);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('t1',   tests.create_user('t1', '{teacher}')),
  ('t2',   tests.create_user('t2', '{teacher}')),
  ('t3',   tests.create_user('t3', '{teacher}')),
  ('lead', tests.create_user('lead', '{lead_teacher}')),
  ('a',    tests.create_user('a'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

insert into public.groups (id, name, level, teacher_id, weekday, start_time, timezone, status) values
  ('00000000-0000-0000-0000-0000000000a1', 'G1', 'beginner', pg_temp.id('t1'), 3, '20:00', 'Asia/Tokyo', 'active'),
  ('00000000-0000-0000-0000-0000000000a2', 'G2', 'beginner', pg_temp.id('t3'), 3, '20:00', 'Asia/Tokyo', 'active');
insert into public.group_members (group_id, student_id) values ('00000000-0000-0000-0000-0000000000a1', pg_temp.id('a'));
insert into public.lessons (id, group_id, starts_at, teacher_id) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', now() + interval '2 days', pg_temp.id('t1')),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1', now() + interval '9 days', pg_temp.id('t1')),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a2', now() + interval '2 days', pg_temp.id('t3')),
  ('00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-0000000000a1', now() + interval '16 days', pg_temp.id('t1'));

-- t1 asks for cover
select tests.login(pg_temp.id('t1'));
select throws_ok($$ insert into public.substitutions (lesson_id, requested_by, status, accepted_by)
                    values ('00000000-0000-0000-0000-0000000000b1', auth.uid(), 'accepted', auth.uid()) $$,
                 '42501', null, 'a request cannot be created already accepted');
select lives_ok($$ insert into public.substitutions (id, lesson_id, requested_by)
                   values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', auth.uid()) $$,
                'teacher asks for cover');
select throws_ok($$ insert into public.substitutions (lesson_id, requested_by)
                    values ('00000000-0000-0000-0000-0000000000b1', auth.uid()) $$,
                 '23505', null, 'only one open request per lesson');
select throws_ok($$ insert into public.substitutions (lesson_id, requested_by)
                    values ('00000000-0000-0000-0000-0000000000b3', auth.uid()) $$,
                 '42501', null, 'cannot ask for cover for someone else''s lesson');
select throws_ok($$ select public.accept_substitution('00000000-0000-0000-0000-0000000000c1') $$,
                 null, 'the teacher who asked for cover cannot take the lesson', 'the teacher who asked for cover cannot take the lesson');
select tests.logout();

select is((select count(*)::int from public.notifications
           where kind = 'substitution_requested' and user_id in (pg_temp.id('t2'), pg_temp.id('t3'))),
          4, 'the other teachers are told (in app and by email)');
select is((select count(*)::int from public.notifications where kind = 'substitution_requested' and user_id = pg_temp.id('t1')),
          0, 'the requesting teacher is not told');

-- t2 sees the request but not the lesson itself yet
select tests.login(pg_temp.id('t2'));
select is((select group_name from public.open_substitutions() where id = '00000000-0000-0000-0000-0000000000c1'),
          'G1', 'other teachers see open requests with the lesson details');
select is((select count(*)::int from public.lessons where id = '00000000-0000-0000-0000-0000000000b1'),
          0, 'before accepting, the lesson itself is hidden');
select throws_ok($$ update public.substitutions set status = 'accepted', accepted_by = auth.uid()
                    where id = '00000000-0000-0000-0000-0000000000c1' $$,
                 '42501', null, 'a request cannot be accepted by a direct update');
select lives_ok($$ select public.accept_substitution('00000000-0000-0000-0000-0000000000c1') $$, 'another teacher accepts');
select is((select teacher_id from public.lessons where id = '00000000-0000-0000-0000-0000000000b1'),
          pg_temp.id('t2'), 'the lesson moves to the substitute');
select ok((select is_substitute from public.lessons where id = '00000000-0000-0000-0000-0000000000b1'), 'and is marked as covered');
select ok(public.teaches_student(pg_temp.id('a')), 'the substitute can now see the students');
select throws_ok($$ update public.lessons set teacher_id = (select id from ids where name = 't3')
                    where id = '00000000-0000-0000-0000-0000000000b1' $$,
                 null, 'only staff can reschedule or reassign a lesson', 'teachers still cannot reassign lessons directly');
select tests.logout();

select is((select count(*)::int from public.notifications where kind = 'substitution_accepted' and user_id = pg_temp.id('t1')),
          2, 'the requesting teacher is told it is covered');

-- Staff assignment, and a clash: b2 is moved to overlap t3's own lesson (b3)
select tests.login(pg_temp.id('t1'));
insert into public.substitutions (id, lesson_id, requested_by) values
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000b2', auth.uid()),
  ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000b4', auth.uid());
select tests.logout();

select tests.login(pg_temp.id('t2'));
select throws_ok($$ select public.accept_substitution('00000000-0000-0000-0000-0000000000c2', (select id from ids where name = 't3')) $$,
                 '42501', null, 'a teacher cannot assign someone else');
select tests.logout();

update public.lessons set starts_at = (select starts_at from public.lessons where id = '00000000-0000-0000-0000-0000000000b3') + interval '20 minutes'
where id = '00000000-0000-0000-0000-0000000000b2';
select tests.login(pg_temp.id('lead'));
select throws_ok($$ select public.accept_substitution('00000000-0000-0000-0000-0000000000c2', (select id from ids where name = 't3')) $$,
                 null, 'the teacher already has a lesson at that time', 'a teacher with a lesson at the same time cannot cover');
select lives_ok($$ select public.accept_substitution('00000000-0000-0000-0000-0000000000c3', (select id from ids where name = 't3')) $$,
                'the lead assigns a substitute');
select tests.logout();
select is((select count(*)::int from public.notifications where kind = 'substitution_assigned' and user_id = pg_temp.id('t3')),
          2, 'the assigned teacher is told');

-- Cancel
select tests.login(pg_temp.id('t2'));
select throws_ok($$ select public.cancel_substitution('00000000-0000-0000-0000-0000000000c2') $$,
                 '42501', null, 'only the requester or staff can withdraw a request');
select tests.logout();
select tests.login(pg_temp.id('t1'));
select lives_ok($$ select public.cancel_substitution('00000000-0000-0000-0000-0000000000c2') $$, 'the requester withdraws it');
select tests.logout();

select * from finish();
rollback;
