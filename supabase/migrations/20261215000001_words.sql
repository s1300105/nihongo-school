-- Words tab: the words a student saves from word cards (their word list), and word quizzes (four choices, from the
-- words they have met or from one JLPT level). Quizzes are kept with speed review rounds, marked by kind; the first
-- three quizzes of a day give XP (one per right answer, at most 10).

create table public.saved_words (
  student_id uuid not null references public.students (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 60),
  reading text not null default '' check (char_length(reading) <= 60),
  meaning text not null default '' check (char_length(meaning) <= 300),
  level text check (level is null or level in ('N5', 'N4', 'N3', 'N2', 'N1')),
  picture text check (picture is null or picture ~ '^/words/V[0-9]+\.webp$'),
  code text check (code is null or char_length(code) <= 130),
  created_at timestamptz not null default now(),
  primary key (student_id, label, reading)
);
create index saved_words_student_idx on public.saved_words (student_id, created_at desc);

alter table public.saved_words enable row level security;
create policy saved_words_own_read on public.saved_words for select to authenticated using (student_id = auth.uid());
create policy saved_words_own_add on public.saved_words for insert to authenticated
  with check (student_id = auth.uid() and (select count(*) from public.saved_words s where s.student_id = auth.uid()) < 2000);
create policy saved_words_own_remove on public.saved_words for delete to authenticated using (student_id = auth.uid());
grant select, insert, delete on public.saved_words to authenticated;
grant all on public.saved_words to service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.saved_words from anon;
  end if;
end $$;

alter table public.speed_rounds add column kind text not null default 'speed' check (kind in ('speed', 'quiz'));

create function public.finish_word_quiz(p_rank public.level, p_correct integer, p_total integer, p_items text[]) returns jsonb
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
  if p_total not between 1 and 50 or p_correct not between 0 and p_total then
    raise exception 'bad result' using errcode = '22023';
  end if;
  if coalesce(array_length(p_items, 1), 0) > 100 then
    raise exception 'too many items' using errcode = '22023';
  end if;
  v_streak := public.streak_of(auth.uid());
  v_today := public.local_day(auth.uid());
  select count(*) into v_before from public.speed_rounds where student_id = auth.uid() and day = v_today and kind = 'quiz';
  insert into public.speed_rounds (student_id, rank, correct, total, day, kind)
  values (auth.uid(), p_rank, p_correct, p_total, v_today, 'quiz') returning id into v_round;
  if v_before < 3 then
    v_xp := public.grant_xp(auth.uid(), least(10, p_correct), 'review', v_round);
    update public.speed_rounds set xp = v_xp where id = v_round;
  end if;
  -- Words of the syllabus count as met; words from the level lists are not syllabus items and are skipped.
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

revoke all on function public.finish_word_quiz(public.level, integer, integer, text[]) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.finish_word_quiz(public.level, integer, integer, text[]) from anon;
    grant execute on function public.finish_word_quiz(public.level, integer, integer, text[]) to authenticated, service_role;
  end if;
end $$;
