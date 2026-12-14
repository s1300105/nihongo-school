-- The admin pages of the current system, and the end of what is left of the old one (docs/ゲームと学び方.md):
--   * two roles only: student and admin (lead teachers, content creators and support become admins)
--   * the set lessons, units, cards, the AI talk built on sets, the rank test and the old set studio go, with
--     their tables, functions, triggers and queued work
--   * admin functions: the student list, resetting a student's progress, the admin role and a student's rank

------------------------------------------------------------------------------
-- Roles: student and admin.
------------------------------------------------------------------------------

insert into public.user_roles (user_id, role)
select distinct user_id, 'admin'::public.app_role
from public.user_roles
where role::text in ('teacher', 'lead_teacher', 'content_creator', 'support')
on conflict do nothing;
delete from public.user_roles where role::text in ('teacher', 'lead_teacher', 'content_creator', 'support');

-- (Postgres cannot drop enum values, and every policy depends on the type: the old values stay in the type but
-- cannot be given.)
alter table public.user_roles add constraint user_roles_two_roles check (role::text in ('student', 'admin'));

------------------------------------------------------------------------------
-- The old system's tables (their policies and triggers go with them).
------------------------------------------------------------------------------

drop table if exists
  public.card_reviews, public.cards, public.review_packs, public.prep_progress,
  public.practice_messages, public.practice_sessions, public.mistake_patterns, public.mistakes, public.drills,
  public.diary_entries, public.lesson_runs, public.set_audio, public.set_schedule, public.set_grammar,
  public.set_expressions, public.set_contents, public.sets, public.units, public.material_types,
  public.rank_test_attempts, public.rank_test_keys, public.rank_tests, public.rank_requirements,
  public.student_items, public.rank_history,
  -- Nothing calls the AI any more.
  public.ai_calls
cascade;

drop trigger if exists students_rank_history on public.students;
alter table public.vocab drop column if exists first_set_id;
alter table public.grammar drop column if exists first_set_id;

-- The reference data and the syllabus were written by "set editors": now by an admin (the server writes them).
do $$
declare t text;
begin
  foreach t in array array['vocab', 'grammar', 'kanji', 'syllabus_towns', 'syllabus_places', 'syllabus_items',
                           'syllabus_exceptions', 'syllabus_content'] loop
    execute format('drop policy if exists %I on public.%I', t || '_write', t);
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'admin_all') then
      execute format('create policy admin_all on public.%I for all to authenticated using (public.has_app_role(''admin'')) with check (public.has_app_role(''admin''))', t);
    end if;
  end loop;
end $$;

do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = any (array[
      'start_lesson', 'finish_lesson', 'claim_review_xp', 'finish_chat', 'owns_card', 'owns_practice_session',
      'review_card_details', 'check_set_unit', 'clear_set_syllabus_check', 'guard_set_status', 'guard_set_syllabus',
      'is_set_editor', 'trg_set_approved', 'trg_diary_submitted', 'guard_mistakes', 'lookup_vocab', 'rank_progress',
      'start_rank_test', 'submit_rank_test', 'rank_since', 'record_rank_change', 'next_rank', 'rank_jlpt', 'cron_hourly',
      'cron_daily'
    ])
  loop
    execute 'drop function ' || r.sig;
  end loop;
end $$;

-- The hourly schedule published sets and closed talks; the daily one purged old talk recordings.
-- Nothing is left for either.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobname) from cron.job where jobname in ('hourly', 'daily');
  end if;
end $$;

-- Queued work of the removed kinds would only fail.
delete from public.jobs
where type like 'set.%' or type like 'practice.%' or type like 'diary.%'
   or type in ('review.pack', 'mastery.update', 'retention.purge');

-- The talk is gone: so is its achievement.
delete from public.student_achievements where key = 'chatter';
delete from public.achievements where key = 'chatter';

-- Lessons are place lessons; reviews are questions answered in memory reviews.
create or replace function public.achievement_metric(p_student uuid, p_metric text)
returns integer
language plpgsql stable security definer set search_path = public
as $$
begin
  return case p_metric
    when 'xp' then (select coalesce(sum(amount), 0) from public.xp_events where student_id = p_student)
    when 'streak' then public.streak_of(p_student)
    when 'lessons' then (select count(*) from public.place_runs where student_id = p_student and finished_at is not null)
    when 'perfect' then (select count(*) from public.place_runs where student_id = p_student and finished_at is not null and correct = total)
    when 'reviews' then (select coalesce(sum(total), 0) from public.memory_reviews where student_id = p_student)
    when 'podium' then (select count(*) from public.league_members where student_id = p_student and place <= 3)
  end;
end;
$$;
update public.achievements set description = replace(description, 'cards', 'questions') where key = 'memory';

------------------------------------------------------------------------------
-- Policies: what support and lead teachers could read, an admin reads.
------------------------------------------------------------------------------

drop policy if exists placement_support_read on public.placement_tests;

drop policy if exists coin_events_own on public.coin_events;
create policy coin_events_own on public.coin_events for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('admin'));
drop policy if exists item_exposures_own on public.item_exposures;
create policy item_exposures_own on public.item_exposures for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('admin'));
drop policy if exists item_memory_own on public.item_memory;
create policy item_memory_own on public.item_memory for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('admin'));
drop policy if exists memory_reviews_own on public.memory_reviews;
create policy memory_reviews_own on public.memory_reviews for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('admin'));
drop policy if exists place_runs_own on public.place_runs;
create policy place_runs_own on public.place_runs for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('admin'));
drop policy if exists speed_rounds_own on public.speed_rounds;
create policy speed_rounds_own on public.speed_rounds for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('admin'));
drop policy if exists xp_events_own on public.xp_events;
create policy xp_events_own on public.xp_events for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('admin'));
drop policy if exists student_achievements_own on public.student_achievements;
create policy student_achievements_own on public.student_achievements for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('admin'));
-- (profiles, students and subscriptions: admin_all covers an admin)
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists students_select on public.students;
create policy students_select on public.students for select to authenticated using (id = auth.uid());
drop policy if exists students_update on public.students;
create policy students_update on public.students for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists subscriptions_read on public.subscriptions;
create policy subscriptions_read on public.subscriptions for select to authenticated using (student_id = auth.uid());

-- A student's rank and status: only an admin (or the server) changes them.
create or replace function public.guard_students()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if auth.uid() is not null
     and not public.has_app_role('admin')
     and (new.level is distinct from old.level or new.status is distinct from old.status) then
    raise exception 'only an admin can change rank or status';
  end if;
  return new;
end;
$$;

------------------------------------------------------------------------------
-- Admin functions.
------------------------------------------------------------------------------

create or replace function public.require_admin()
returns void
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.has_app_role('admin') then
    raise exception 'admins only' using errcode = '42501';
  end if;
end;
$$;

-- Every account, with where it stands: the admin's student list.
create or replace function public.admin_students()
returns table (
  id uuid, name text, email text, level public.level, status public.student_status, is_admin boolean,
  joined timestamptz, last_active timestamptz, xp_total integer, xp_week integer, streak integer,
  lessons_done integer, places_done integer, items_met integer, items_due integer
)
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.require_admin();
  return query
  select
    p.id, p.display_name, u.email::text, s.level, s.status,
    exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin'),
    p.created_at,
    greatest(
      (select max(x.created_at) from public.xp_events x where x.student_id = p.id),
      (select max(pr.started_at) from public.place_runs pr where pr.student_id = p.id)
    ),
    (select coalesce(sum(x.amount), 0) from public.xp_events x where x.student_id = p.id)::int,
    (select coalesce(sum(x.amount), 0) from public.xp_events x
      where x.student_id = p.id and x.day >= date_trunc('week', now() at time zone 'utc')::date)::int,
    public.streak_of(p.id),
    (select count(distinct (pr.place_id, pr.lesson)) from public.place_runs pr
      where pr.student_id = p.id and pr.finished_at is not null)::int,
    (select count(*) from (
      select pr.place_id from public.place_runs pr
      where pr.student_id = p.id and pr.finished_at is not null
      group by pr.place_id having count(distinct pr.lesson) >= 3) d)::int,
    (select count(*) from public.item_exposures e where e.student_id = p.id and e.seen > 0)::int,
    (select count(*) from public.item_memory m where m.student_id = p.id and m.due_at <= now())::int
  from public.profiles p
  left join public.students s on s.id = p.id
  left join auth.users u on u.id = p.id
  order by p.created_at desc;
end;
$$;

-- Starts a student over: their lessons, meetings, memory, reviews and speed rounds; with p_game, also their XP,
-- cucumbers, streak, achievements and leagues. Their account, rank and saved words stay.
create or replace function public.admin_reset_progress(p_student uuid, p_game boolean default false)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.require_admin();
  if not exists (select 1 from public.students where id = p_student) then
    raise exception 'no such student';
  end if;
  delete from public.place_runs where student_id = p_student;
  delete from public.item_exposures where student_id = p_student;
  delete from public.item_memory where student_id = p_student;
  delete from public.memory_reviews where student_id = p_student;
  delete from public.speed_rounds where student_id = p_student;
  if p_game then
    delete from public.xp_events where student_id = p_student;
    delete from public.coin_events where student_id = p_student;
    delete from public.streak_freezes_used where student_id = p_student;
    delete from public.student_achievements where student_id = p_student;
    delete from public.league_members where student_id = p_student;
    update public.students set streak_freezes = 0, xp_boost_until = null, league_tier = 0 where id = p_student;
  end if;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'reset_progress', 'student', p_student, jsonb_build_object('game', p_game));
end;
$$;

-- Gives or takes the admin role. An admin cannot take their own (so there is always one).
create or replace function public.admin_set_admin(p_user uuid, p_on boolean)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.require_admin();
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'no such account';
  end if;
  if p_on then
    insert into public.user_roles (user_id, role) values (p_user, 'admin') on conflict do nothing;
  else
    if p_user = auth.uid() then
      raise exception 'you cannot remove your own admin role';
    end if;
    delete from public.user_roles where user_id = p_user and role = 'admin';
  end if;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), case when p_on then 'grant_admin' else 'revoke_admin' end, 'account', p_user, '{}'::jsonb);
end;
$$;

-- Sets a student's rank (null: they take the placement test again).
create or replace function public.admin_set_level(p_student uuid, p_level public.level)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.require_admin();
  update public.students set level = p_level where id = p_student;
  if not found then
    raise exception 'no such student';
  end if;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'set_level', 'student', p_student, jsonb_build_object('level', p_level));
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'require_admin()', 'admin_students()', 'admin_reset_progress(uuid, boolean)', 'admin_set_admin(uuid, boolean)',
    'admin_set_level(uuid, public.level)'
  ] loop
    execute 'revoke all on function public.' || f || ' from public';
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute 'revoke all on function public.' || f || ' from anon';
      execute 'grant execute on function public.' || f || ' to authenticated, service_role';
    end if;
  end loop;
end $$;
