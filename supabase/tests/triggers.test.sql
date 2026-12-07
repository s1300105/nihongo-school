-- Triggers that enqueue jobs.
begin;
select plan(5);

create temp table u as select tests.create_user('trig-student') as id;
insert into public.sets (id, code, material_type, level, title, status)
values ('00000000-0000-0000-0000-000000000201', 'S201', 'dialogue', 'beginner', 'T', 'review');
update public.sets set status = 'approved' where code = 'S201';
select is((select count(*)::int from public.jobs where type in ('set.tts', 'set.render_pdf')
           and payload ->> 'set_id' = '00000000-0000-0000-0000-000000000201'), 2,
          'approving a set enqueues audio and PDF jobs');

insert into public.groups (id, name, level, weekday, start_time, timezone)
values ('00000000-0000-0000-0000-000000000202', 'G', 'beginner', 1, '10:00', 'UTC');
insert into public.lessons (id, group_id, starts_at)
values ('00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000202', now());
insert into public.recordings (lesson_id, participant_label, storage_path)
values ('00000000-0000-0000-0000-000000000203', 'teacher', 'lessons/x/teacher.opus');
select is((select count(*)::int from public.jobs where type = 'recording.process'), 1, 'upload enqueues processing');

insert into public.diary_entries (student_id, text) values ((select id from u), '週末は京都に行きました。');
select is((select count(*)::int from public.jobs where type = 'diary.correct'), 1, 'diary enqueues correction');

insert into public.data_requests (user_id, kind) values ((select id from u), 'export');
select is((select count(*)::int from public.jobs where type = 'data.export'), 1, 'export request enqueues job');

insert into public.notifications (user_id, kind, channel) values ((select id from u), 'brief_ready', 'email');
select is((select count(*)::int from public.jobs where type = 'notify.send'), 1, 'email notification enqueues send');

select * from finish();
rollback;
