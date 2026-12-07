-- Work queue functions, scheduled maintenance, the auth token hook and storage buckets.

------------------------------------------------------------------------------
-- Queue
------------------------------------------------------------------------------

-- Adds a job unless one with the same dedupe_key exists. Returns the job id.
create or replace function public.enqueue(
  p_type text,
  p_payload jsonb default '{}',
  p_dedupe_key text default null,
  p_run_after timestamptz default now()
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare v_id uuid;
begin
  insert into public.jobs (type, payload, dedupe_key, run_after)
  values (p_type, coalesce(p_payload, '{}'), p_dedupe_key, coalesce(p_run_after, now()))
  on conflict (dedupe_key) do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.jobs where dedupe_key = p_dedupe_key;
  end if;
  return v_id;
end;
$$;

-- Claims up to p_limit ready jobs for a worker. A claimed job is hidden from
-- other workers until locked_until; a crashed worker's job becomes claimable again.
create or replace function public.claim_job(
  p_types text[] default null,
  p_limit integer default 1,
  p_lock_seconds integer default 600
)
returns setof public.jobs
language plpgsql security definer set search_path = public
as $$
begin
  return query
  with ready as (
    select id from public.jobs
    where run_after <= now()
      and (status = 'queued' or (status = 'running' and locked_until < now()))
      and attempts < max_attempts
      and (p_types is null or type = any (p_types))
    order by run_after
    limit p_limit
    for update skip locked
  )
  update public.jobs j
  set status = 'running',
      attempts = j.attempts + 1,
      started_at = now(),
      locked_until = now() + make_interval(secs => p_lock_seconds)
  from ready
  where j.id = ready.id
  returning j.*;
end;
$$;

create or replace function public.complete_job(p_id uuid)
returns void
language sql security definer set search_path = public
as $$
  update public.jobs
  set status = 'done', finished_at = now(), locked_until = null, last_error = null
  where id = p_id;
$$;

-- Records a failure. Retries with exponential backoff (1, 4, 16 minutes...)
-- until max_attempts, then marks the job failed. Returns the new status.
create or replace function public.fail_job(p_id uuid, p_error text, p_retry boolean default true)
returns public.job_status
language plpgsql security definer set search_path = public
as $$
declare v_status public.job_status;
begin
  update public.jobs
  set status = case when p_retry and attempts < max_attempts then 'queued' else 'failed' end::public.job_status,
      run_after = now() + make_interval(mins => power(4, greatest(attempts - 1, 0))::int),
      locked_until = null,
      last_error = left(p_error, 4000),
      finished_at = case when p_retry and attempts < max_attempts then null else now() end
  where id = p_id
  returning status into v_status;
  return v_status;
end;
$$;

------------------------------------------------------------------------------
-- Teacher action: finish reviewing a lesson's mistakes.
------------------------------------------------------------------------------

create or replace function public.finish_lesson_approval(p_lesson_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_pending integer;
begin
  if auth.uid() is not null and not public.teaches_lesson(p_lesson_id) and not public.has_app_role('admin') then
    raise exception 'not your lesson' using errcode = '42501';
  end if;
  select count(*) into v_pending
  from public.mistakes where source = 'lesson' and source_id = p_lesson_id and status = 'pending';
  if v_pending > 0 then
    raise exception '% mistakes are still pending', v_pending using errcode = 'P0001';
  end if;
  update public.lessons set status = 'approved' where id = p_lesson_id;
  perform public.enqueue('lesson.cards', jsonb_build_object('lesson_id', p_lesson_id),
                         'lesson.cards:' || p_lesson_id);
end;
$$;

------------------------------------------------------------------------------
-- Scheduled maintenance (called by pg_cron, or by hand in tests).
------------------------------------------------------------------------------

-- Every 15 minutes: briefs for lessons starting within 24 hours.
create or replace function public.cron_enqueue_briefs()
returns integer
language plpgsql security definer set search_path = public
as $$
declare v_count integer := 0; r record;
begin
  for r in
    select l.id from public.lessons l
    where l.status = 'scheduled'
      and l.starts_at between now() and now() + interval '24 hours'
      and not exists (select 1 from public.lesson_briefs b where b.lesson_id = l.id)
  loop
    perform public.enqueue('brief.generate', jsonb_build_object('lesson_id', r.id), 'brief.generate:' || r.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Hourly: publish approved sets whose publish date has come; abandon idle practice.
create or replace function public.cron_hourly()
returns void
language plpgsql security definer set search_path = public
as $$
declare r record;
begin
  for r in
    select id from public.sets
    where status = 'approved' and publish_at is not null and publish_at <= now()
  loop
    perform public.enqueue('set.publish', jsonb_build_object('set_id', r.id), 'set.publish:' || r.id);
  end loop;

  for r in
    update public.practice_sessions
    set status = 'abandoned', finished_at = now()
    where status = 'active' and last_activity_at < now() - interval '24 hours'
    returning id
  loop
    perform public.enqueue('practice.summarize', jsonb_build_object('session_id', r.id),
                           'practice.summarize:' || r.id);
  end loop;
end;
$$;

-- Daily: data retention.
create or replace function public.cron_daily()
returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.enqueue('retention.purge', jsonb_build_object('date', current_date),
                         'retention.purge:' || current_date);
end;
$$;

-- Weekly: lessons for active groups for the next p_weeks weeks, with the set
-- from set_schedule. Group times are local to the group's timezone.
create or replace function public.cron_create_lessons(p_weeks integer default 8)
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  g record;
  v_local_today date;
  v_day date;
  v_starts timestamptz;
  v_set uuid;
  v_count integer := 0;
  v_rows integer;
begin
  for g in select * from public.groups where status = 'active' loop
    v_local_today := (now() at time zone g.timezone)::date;
    -- First date on or after today with the group's weekday (0 = Sunday).
    v_day := v_local_today + ((g.weekday - extract(dow from v_local_today)::int + 7) % 7);
    for i in 0 .. p_weeks - 1 loop
      v_starts := ((v_day + i * 7) + g.start_time) at time zone g.timezone;
      if v_starts > now() then
        select s.set_id into v_set from public.set_schedule s
        where s.level = g.level
          and s.week_start = date_trunc('week', (v_day + i * 7)::timestamp)::date;
        insert into public.lessons (group_id, set_id, starts_at, teacher_id)
        values (g.id, v_set, v_starts, g.teacher_id)
        on conflict (group_id, starts_at) do update
          set set_id = coalesce(public.lessons.set_id, excluded.set_id);
        get diagnostics v_rows = row_count;
        v_count := v_count + v_rows;
      end if;
    end loop;
  end loop;
  return v_count;
end;
$$;

-- Hourly: weekly reports for students whose local time is Sunday 18:00–18:59.
create or replace function public.cron_weekly_reports()
returns integer
language plpgsql security definer set search_path = public
as $$
declare r record; v_count integer := 0; v_local timestamp; v_week date;
begin
  for r in
    select s.id, p.timezone from public.students s join public.profiles p on p.id = s.id
    where s.status in ('trial', 'active')
  loop
    v_local := now() at time zone coalesce(nullif(r.timezone, ''), 'UTC');
    if extract(isodow from v_local) = 7 and extract(hour from v_local) = 18 then
      v_week := date_trunc('week', v_local)::date;
      perform public.enqueue('report.weekly',
                             jsonb_build_object('student_id', r.id, 'week_start', v_week),
                             'report.weekly:' || r.id || ':' || v_week);
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

-- Monthly (1st): teacher payouts for the previous month.
create or replace function public.cron_monthly()
returns void
language plpgsql security definer set search_path = public
as $$
declare v_month date := (date_trunc('month', now()) - interval '1 month')::date;
begin
  perform public.enqueue('payouts.calculate', jsonb_build_object('month', v_month),
                         'payouts.calculate:' || v_month);
end;
$$;

-- Schedule with pg_cron when it is installed (it is on Supabase; not in local tests).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('briefs', '*/15 * * * *', 'select public.cron_enqueue_briefs()');
    perform cron.schedule('hourly', '5 * * * *', 'select public.cron_hourly(); select public.cron_weekly_reports()');
    perform cron.schedule('daily', '20 3 * * *', 'select public.cron_daily()');
    perform cron.schedule('weekly-lessons', '40 2 * * 1', 'select public.cron_create_lessons(8)');
    perform cron.schedule('monthly', '10 1 1 * *', 'select public.cron_monthly()');
  end if;
end;
$$;

------------------------------------------------------------------------------
-- Auth: put the user's roles in the JWT as the app_roles claim.
-- Enable in Supabase: Authentication > Hooks > Custom Access Token.
------------------------------------------------------------------------------

create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql stable
as $$
declare
  v_claims jsonb := coalesce(event -> 'claims', '{}');
  v_roles jsonb;
begin
  select coalesce(jsonb_agg(role order by role), '[]') into v_roles
  from public.user_roles where user_id = (event ->> 'user_id')::uuid;
  v_claims := jsonb_set(v_claims, '{app_roles}', v_roles);
  return jsonb_set(event, '{claims}', v_claims);
end;
$$;

------------------------------------------------------------------------------
-- Privileges
------------------------------------------------------------------------------

-- Queue and cron functions are for the server only.
do $$
declare f text;
begin
  foreach f in array array[
    'enqueue(text, jsonb, text, timestamptz)',
    'claim_job(text[], integer, integer)',
    'complete_job(uuid)',
    'fail_job(uuid, text, boolean)',
    'cron_enqueue_briefs()', 'cron_hourly()', 'cron_daily()', 'cron_create_lessons(integer)',
    'cron_weekly_reports()', 'cron_monthly()',
    'custom_access_token_hook(jsonb)'
  ] loop
    execute format('revoke all on function public.%s from public', f);
    -- Supabase grants execute on new functions to anon and authenticated by default.
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('revoke all on function public.%s from anon, authenticated', f);
    end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function public.%s to service_role', f);
    end if;
  end loop;
end;
$$;

revoke all on function public.finish_lesson_approval(uuid) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.finish_lesson_approval(uuid) from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant execute on function public.finish_lesson_approval(uuid) to authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.finish_lesson_approval(uuid) to service_role;
  end if;
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant usage on schema public to supabase_auth_admin;
    grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
    grant select on public.user_roles to supabase_auth_admin;
    create policy auth_admin_read on public.user_roles for select to supabase_auth_admin using (true);
  end if;
end;
$$;

------------------------------------------------------------------------------
-- Storage buckets (all private; files are served with signed URLs from the server).
------------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from information_schema.tables
             where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public) values
      ('set-audio', 'set-audio', false),
      ('set-pdf', 'set-pdf', false),
      ('recordings', 'recordings', false),
      ('practice-audio', 'practice-audio', false)
    on conflict (id) do nothing;
  end if;
end;
$$;
