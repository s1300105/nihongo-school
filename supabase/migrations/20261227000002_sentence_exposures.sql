-- How often each sentence was asked of a student, so that a lesson takes the sentences they have had least
-- (docs/教材の構成.md, 3.7; the user, 2026-12-27). A sentence is its own Japanese text: one that is changed is a new one.
-- Written only by the server (apps/web/src/lib/server/sentences.ts); a student reads their own, as for item_memory.

create table public.sentence_exposures (
  student_id uuid not null references public.students (id) on delete cascade,
  rank public.level not null,
  sentence text not null check (length(sentence) between 1 and 300),
  seen integer not null default 0 check (seen >= 0),
  last_seen_at timestamptz not null default now(),
  primary key (student_id, rank, sentence)
);

alter table public.sentence_exposures enable row level security;
create policy sentence_exposures_own on public.sentence_exposures for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('admin'));
grant select on public.sentence_exposures to authenticated;
grant all on public.sentence_exposures to service_role;
revoke insert, update, delete, truncate on public.sentence_exposures from authenticated;

-- Counts one lesson's sentences (repeated as often as they were asked).
create function public.record_sentences(p_student uuid, p_rank public.level, p_sentences text[]) returns void
language sql security definer set search_path = public as $$
  insert into public.sentence_exposures (student_id, rank, sentence, seen)
  select p_student, p_rank, s, count(*) from unnest(p_sentences[1:200]) s
  where length(s) between 1 and 300 group by s
  on conflict (student_id, rank, sentence) do update
    set seen = public.sentence_exposures.seen + excluded.seen, last_seen_at = now();
$$;

-- All of a student's counts in one answer (thousands of rows by the end of a rank). As the caller may read them.
create function public.sentence_counts(p_student uuid, p_rank public.level) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_object_agg(sentence, seen), '{}'::jsonb)
  from public.sentence_exposures where student_id = p_student and rank = p_rank;
$$;

revoke all on function public.record_sentences(uuid, public.level, text[]) from public;
revoke all on function public.sentence_counts(uuid, public.level) from public;
grant execute on function public.sentence_counts(uuid, public.level) to authenticated, service_role;
grant execute on function public.record_sentences(uuid, public.level, text[]) to service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.sentence_exposures from anon;
    revoke all on function public.record_sentences(uuid, public.level, text[]) from anon, authenticated;
    revoke all on function public.sentence_counts(uuid, public.level) from anon;
  end if;
end $$;

-- Starts a student over: as before, and their sentences' counts too.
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
  delete from public.sentence_exposures where student_id = p_student;
  delete from public.memory_reviews where student_id = p_student;
  delete from public.speed_rounds where student_id = p_student;
  delete from public.call_runs where student_id = p_student;
  delete from public.meet_runs where student_id = p_student;
  delete from public.gate_runs where student_id = p_student;
  delete from public.gate_tests where student_id = p_student;
  if p_game then
    delete from public.study_days where student_id = p_student;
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
