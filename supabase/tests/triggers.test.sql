-- Triggers that enqueue jobs.
begin;
select plan(4);

create temp table u as select tests.create_user('trig-student') as id;
insert into public.sets (id, code, material_type, level, title, status)
values ('00000000-0000-0000-0000-000000000201', 'S201', 'dialogue', 'n4', 'T', 'review');
update public.sets set status = 'approved' where code = 'S201';
select is((select count(*)::int from public.jobs where type in ('set.tts', 'set.render_pdf')
           and payload ->> 'set_id' = '00000000-0000-0000-0000-000000000201'), 2,
          'approving a set enqueues audio and PDF jobs');

insert into public.diary_entries (student_id, text) values ((select id from u), '週末は京都に行きました。');
select is((select count(*)::int from public.jobs where type = 'diary.correct'), 1, 'diary enqueues correction');

insert into public.data_requests (user_id, kind) values ((select id from u), 'export');
select is((select count(*)::int from public.jobs where type = 'data.export'), 1, 'export request enqueues job');

insert into public.notifications (user_id, kind, channel) values ((select id from u), 'rank_promoted', 'email');
select is((select count(*)::int from public.jobs where type = 'notify.send'), 1, 'email notification enqueues send');

select * from finish();
rollback;
