-- Job queue, scheduled functions and the auth hook.
begin;
select plan(11);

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

-- The token hook adds the user's roles.
create temp table hooked as select tests.create_user('hooked', '{content_creator}') as id;
select is(
  (select public.custom_access_token_hook(jsonb_build_object(
     'user_id', (select id from hooked), 'claims', '{"sub":"x"}'::jsonb))
     -> 'claims' -> 'app_roles'),
  '["student", "content_creator"]'::jsonb, 'token hook adds app_roles');

select * from finish();
rollback;
