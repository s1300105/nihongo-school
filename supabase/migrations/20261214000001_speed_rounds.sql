-- Timed review (Practice → Speed review): a minute of quick questions on the words a student has met in place
-- lessons. Each round is saved for its XP (the first three rounds of a day give XP, at most 10 each) and counts
-- its words as met again.

create table public.speed_rounds (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  rank public.level not null,
  correct integer not null check (correct >= 0),
  total integer not null check (total > 0 and correct <= total),
  xp integer not null default 0 check (xp >= 0),
  day date not null,
  created_at timestamptz not null default now()
);
create index speed_rounds_student_day_idx on public.speed_rounds (student_id, day);

alter table public.speed_rounds enable row level security;
create policy speed_rounds_own on public.speed_rounds for select to authenticated
  using (student_id = auth.uid() or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[]));
grant select on public.speed_rounds to authenticated;
grant all on public.speed_rounds to service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.speed_rounds from anon;
  end if;
end $$;

-- Rounds that give XP each day, and the most XP one round gives.
create function public.finish_speed_round(p_rank public.level, p_correct integer, p_total integer, p_items text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_round uuid;
  v_today date;
  v_before integer;
  v_xp integer := 0;
  v_streak integer;
  v_new jsonb;
begin
  if auth.uid() is null or not exists (select 1 from public.students where id = auth.uid()) then
    raise exception 'only students play' using errcode = '42501';
  end if;
  if p_total not between 1 and 200 or p_correct not between 0 and p_total then
    raise exception 'bad result' using errcode = '22023';
  end if;
  if coalesce(array_length(p_items, 1), 0) > 400 then
    raise exception 'too many items' using errcode = '22023';
  end if;
  v_streak := public.streak_of(auth.uid());
  v_today := public.local_day(auth.uid());
  select count(*) into v_before from public.speed_rounds where student_id = auth.uid() and day = v_today;
  insert into public.speed_rounds (student_id, rank, correct, total, day)
  values (auth.uid(), p_rank, p_correct, p_total, v_today) returning id into v_round;
  if v_before < 3 then
    v_xp := public.grant_xp(auth.uid(), least(10, (p_correct + 1) / 2), 'review', v_round);
    update public.speed_rounds set xp = v_xp where id = v_round;
  end if;
  insert into public.item_exposures (student_id, rank, code, seen, last_seen_at)
  select auth.uid(), p_rank, c.code, count(*), now()
  from unnest(coalesce(p_items, '{}')) c(code)
  where exists (select 1 from public.syllabus_items i where i.rank = p_rank and i.code = c.code)
  group by c.code
  on conflict (student_id, rank, code) do update
    set seen = public.item_exposures.seen + excluded.seen, last_seen_at = excluded.last_seen_at;
  select coalesce(jsonb_agg(to_jsonb(a)), '[]') into v_new from public.check_achievements(auth.uid()) a;
  return public.reward_summary(auth.uid(), v_xp, 0, v_streak) || jsonb_build_object('achievements', v_new);
end;
$$;

revoke all on function public.finish_speed_round(public.level, integer, integer, text[]) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.finish_speed_round(public.level, integer, integer, text[]) from anon;
    grant execute on function public.finish_speed_round(public.level, integer, integer, text[]) to authenticated, service_role;
  end if;
end $$;
