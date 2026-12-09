-- Job queue, scheduled functions and the auth hook.
begin;
select plan(14);

-- enqueue deduplicates by key.
select isnt(public.enqueue('t.one', '{"n":1}', 'k1'), null, 'enqueue returns an id');
select is(public.enqueue('t.one', '{"n":2}', 'k1'),
          (select id from public.jobs where dedupe_key = 'k1'), 'same dedupe key returns the existing job');
select public.enqueue('t.two', '{}', 'k2');
select public.enqueue('t.later', '{}', 'k3', now() + interval '1 hour');

-- claim_job hands out each ready job once.
select is((select type from public.claim_job(array['t.one'])), 't.one', 'claim filtered by type');
select is((select count(*)::int from public.claim_job(null, 10)), 1, 'second claim gets the remaining ready job');
select is((select count(*)::int from public.claim_job(null, 10)), 0, 'future and claimed jobs are not handed out');

-- A failure is retried later, then marked failed after max_attempts.
select is(public.fail_job((select id from public.jobs where dedupe_key = 'k1'), 'boom'), 'queued'::public.job_status,
          'first failure is retried');
select ok((select run_after > now() from public.jobs where dedupe_key = 'k1'), 'retry waits');
update public.jobs set attempts = max_attempts where dedupe_key = 'k1';
select is(public.fail_job((select id from public.jobs where dedupe_key = 'k1'), 'boom'), 'failed'::public.job_status,
          'last failure marks the job failed');

-- A job whose lock expired can be claimed again.
update public.jobs set locked_until = now() - interval '1 second' where dedupe_key = 'k2';
select is((select count(*)::int from public.claim_job(array['t.two'])), 1, 'expired lock is reclaimable');

select public.complete_job((select id from public.jobs where dedupe_key = 'k2'));
select is((select status from public.jobs where dedupe_key = 'k2'), 'done'::public.job_status, 'complete_job marks done');

-- Weekly lesson creation from groups and set_schedule.
insert into public.sets (id, code, material_type, level, title, status)
values ('00000000-0000-0000-0000-000000000101', 'S101', 'dialogue', 'n4', 'Ryokan', 'published');
-- The group meets on tomorrow's weekday (Tokyo), so this week's lesson is never already past.
create temp table group_day as
select extract(dow from (now() at time zone 'Asia/Tokyo')::date + 1)::int as dow;
insert into public.groups (name, level, weekday, start_time, timezone, status)
values ('G', 'n4', (select dow from group_day), '20:00', 'Asia/Tokyo', 'active');
insert into public.set_schedule (level, week_start, set_id)
select 'n4', date_trunc('week', d)::date, '00000000-0000-0000-0000-000000000101'
from generate_series(now(), now() + interval '9 weeks', interval '1 week') d
on conflict do nothing;

select is(public.cron_create_lessons(8), 8, 'creates eight weekly lessons');
select is(public.cron_create_lessons(8), 8, 'running again is idempotent (rows are upserted)');
select is((select count(*)::int from public.lessons where set_id is not null and
           extract(dow from starts_at at time zone 'Asia/Tokyo') = (select dow from group_day)
           and (starts_at at time zone 'Asia/Tokyo')::time = '20:00'),
          8, 'lessons fall on the group''s local weekday and time, with a set');

-- The token hook adds the user's roles.
create temp table hooked as select tests.create_user('hooked', '{teacher}') as id;
select is(
  (select public.custom_access_token_hook(jsonb_build_object(
     'user_id', (select id from hooked), 'claims', '{"sub":"x"}'::jsonb))
     -> 'claims' -> 'app_roles'),
  '["student", "teacher"]'::jsonb, 'token hook adds app_roles');

select * from finish();
rollback;
