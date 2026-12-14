-- Triggers that enqueue jobs.
begin;
select plan(2);

create temp table u as select tests.create_user('trig-student') as id;

insert into public.data_requests (user_id, kind) values ((select id from u), 'export');
select is((select count(*)::int from public.jobs where type = 'data.export'), 1, 'export request enqueues job');

insert into public.notifications (user_id, kind, channel) values ((select id from u), 'welcome', 'email');
select is((select count(*)::int from public.jobs where type = 'notify.send'), 1, 'email notification enqueues send');

select * from finish();
rollback;
