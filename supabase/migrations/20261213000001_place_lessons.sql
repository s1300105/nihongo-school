-- Place lessons (docs/教材の構成.md): each syllabus place has content (word cards, grammar tips, sentences with
-- tiles and tags, a closing dialogue), loaded by apps/web/scripts/syllabus-content.ts. A student plays the place's
-- three lessons; each finished lesson counts how often the student has met each syllabus item, which the lesson
-- builder uses to bring back words that need more meetings.

create table public.syllabus_content (
  place_id uuid primary key references public.syllabus_places (id) on delete cascade,
  content jsonb not null,
  updated_at timestamptz not null default now()
);

-- One lesson of a place, played once.
create table public.place_runs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  place_id uuid not null references public.syllabus_places (id) on delete cascade,
  lesson smallint not null check (lesson between 1 and 3),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  total smallint,
  correct smallint,
  xp smallint,
  check (finished_at is null or (total > 0 and correct between 0 and total))
);
create index place_runs_student_idx on public.place_runs (student_id, place_id);

-- How often a student has met each syllabus item (word, grammar point or kana) in finished lessons.
create table public.item_exposures (
  student_id uuid not null references public.students (id) on delete cascade,
  rank public.level not null,
  code text not null,
  seen integer not null default 0 check (seen >= 0),
  last_seen_at timestamptz not null default now(),
  primary key (student_id, rank, code)
);

alter table public.syllabus_content enable row level security;
alter table public.place_runs enable row level security;
alter table public.item_exposures enable row level security;
create policy syllabus_content_read on public.syllabus_content for select to authenticated using (true);
create policy syllabus_content_write on public.syllabus_content for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());
create policy place_runs_own on public.place_runs for select to authenticated
  using (student_id = auth.uid() or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[]));
create policy item_exposures_own on public.item_exposures for select to authenticated
  using (student_id = auth.uid() or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[]));

grant select, insert, update, delete on public.syllabus_content, public.place_runs, public.item_exposures
  to authenticated, service_role;
-- Runs and meetings are written only by the functions below.
revoke insert, update, delete on public.place_runs, public.item_exposures from authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.syllabus_content, public.place_runs, public.item_exposures from anon;
  end if;
end $$;

create function public.start_place_lesson(p_place uuid, p_lesson smallint) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not exists (select 1 from public.syllabus_content where place_id = p_place) then
    raise exception 'no such lesson' using errcode = '42501';
  end if;
  if p_lesson not between 1 and 3 then
    raise exception 'bad lesson' using errcode = '22023';
  end if;
  insert into public.place_runs (student_id, place_id, lesson) values (auth.uid(), p_place, p_lesson) returning id into v_id;
  return v_id;
end;
$$;

-- Finish a place lesson: XP (10, +5 without a slip), cucumbers, achievements, and one more meeting for each
-- syllabus item the lesson showed (p_items: codes, repeated as often as they came up; unknown codes are ignored).
create function public.finish_place_lesson(p_run uuid, p_correct integer, p_total integer, p_items text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_run public.place_runs;
  v_rank public.level;
  v_xp integer;
  v_coins integer;
  v_streak integer := public.streak_of(auth.uid());
  v_new jsonb;
begin
  select * into v_run from public.place_runs where id = p_run and student_id = auth.uid() for update;
  if v_run.id is null then raise exception 'no such lesson run' using errcode = '42501'; end if;
  if v_run.finished_at is not null then raise exception 'already finished' using errcode = 'P0001'; end if;
  if p_total not between 1 and 60 or p_correct not between 0 and p_total then
    raise exception 'bad result' using errcode = '22023';
  end if;
  if coalesce(array_length(p_items, 1), 0) > 500 then
    raise exception 'too many items' using errcode = '22023';
  end if;
  select rank into v_rank from public.syllabus_places where id = v_run.place_id;
  v_xp := public.grant_xp(auth.uid(), 10 + case when p_correct = p_total then 5 else 0 end, 'lesson', p_run);
  v_coins := 5 + case when p_correct = p_total then 5 else 0 end;
  update public.place_runs set finished_at = now(), total = p_total, correct = p_correct, xp = v_xp where id = p_run;
  insert into public.coin_events (student_id, amount, reason, ref) values (auth.uid(), v_coins, 'lesson', p_run::text);
  insert into public.item_exposures (student_id, rank, code, seen, last_seen_at)
  select auth.uid(), v_rank, c.code, count(*), now()
  from unnest(coalesce(p_items, '{}')) c(code)
  where exists (select 1 from public.syllabus_items i where i.rank = v_rank and i.code = c.code)
  group by c.code
  on conflict (student_id, rank, code) do update
    set seen = public.item_exposures.seen + excluded.seen, last_seen_at = excluded.last_seen_at;
  select coalesce(jsonb_agg(to_jsonb(a)), '[]') into v_new from public.check_achievements(auth.uid()) a;
  return public.reward_summary(auth.uid(), v_xp, v_coins, v_streak) || jsonb_build_object('achievements', v_new);
end;
$$;

-- Lessons and flawless lessons count place lessons as well as set lessons.
create or replace function public.achievement_metric(p_student uuid, p_metric text) returns integer
language plpgsql stable security definer set search_path = public as $$
begin
  return case p_metric
    when 'xp' then (select coalesce(sum(amount), 0) from public.xp_events where student_id = p_student)
    when 'streak' then public.streak_of(p_student)
    when 'lessons' then (select count(*) from public.lesson_runs where student_id = p_student and finished_at is not null)
      + (select count(*) from public.place_runs where student_id = p_student and finished_at is not null)
    when 'perfect' then (select count(*) from public.lesson_runs where student_id = p_student and finished_at is not null and correct = total)
      + (select count(*) from public.place_runs where student_id = p_student and finished_at is not null and correct = total)
    when 'chats' then (select count(*) from public.practice_sessions where student_id = p_student and unit_id is not null and status = 'finished')
    when 'reviews' then (select count(*) from public.card_reviews r join public.cards c on c.id = r.card_id where c.student_id = p_student)
    when 'podium' then (select count(*) from public.league_members where student_id = p_student and place <= 3)
  end;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['start_place_lesson(uuid, smallint)', 'finish_place_lesson(uuid, integer, integer, text[])'] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function public.%s from anon', f);
      execute format('grant execute on function public.%s to authenticated, service_role', f);
    end if;
  end loop;
  execute 'revoke all on function public.achievement_metric(uuid, text) from public';
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.achievement_metric(uuid, text) from anon, authenticated';
    execute 'grant execute on function public.achievement_metric(uuid, text) to service_role';
  end if;
end $$;
