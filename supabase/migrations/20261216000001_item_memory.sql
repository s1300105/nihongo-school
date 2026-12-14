-- Memory of each syllabus item (word, grammar point, kana) per student: when it is due again and how well it is
-- held (docs/ゲームと学び方.md, 練習). Scheduled with FSRS on the server (apps/web/src/lib/server/memory.ts): one
-- grade per item per lesson or review, from the first answers to the questions that tested it. Written only with
-- the service role; a student reads their own, as for item_exposures.

create table public.item_memory (
  student_id uuid not null references public.students (id) on delete cascade,
  rank public.level not null,
  code text not null,
  fsrs jsonb not null default '{}',          -- the ts-fsrs card as it stands
  due_at timestamptz not null,
  stability double precision not null default 0 check (stability >= 0),
  reps integer not null default 0 check (reps >= 0),
  lapses integer not null default 0 check (lapses >= 0),
  last_grade smallint check (last_grade between 1 and 4),
  last_review_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (student_id, rank, code)
);
create index item_memory_due_idx on public.item_memory (student_id, rank, due_at);

-- One memory review (Practice → Review), saved for its reward.
create table public.memory_reviews (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  rank public.level not null,
  correct integer not null check (correct >= 0),
  total integer not null check (total > 0 and correct <= total),
  homework_total integer not null default 0 check (homework_total >= 0),
  homework_fixed integer not null default 0 check (homework_fixed >= 0 and homework_fixed <= homework_total),
  xp integer not null default 0 check (xp >= 0),
  coins integer not null default 0 check (coins >= 0),
  day date not null,
  created_at timestamptz not null default now()
);
create index memory_reviews_student_day_idx on public.memory_reviews (student_id, day);

alter table public.item_memory enable row level security;
alter table public.memory_reviews enable row level security;
create policy item_memory_own on public.item_memory for select to authenticated
  using (student_id = auth.uid() or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[]));
create policy memory_reviews_own on public.memory_reviews for select to authenticated
  using (student_id = auth.uid() or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[]));
grant select on public.item_memory, public.memory_reviews to authenticated;
grant all on public.item_memory, public.memory_reviews to service_role;
-- Written only by the server (memory) and the function below (reviews).
revoke insert, update, delete, truncate on public.item_memory, public.memory_reviews from authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.item_memory, public.memory_reviews from anon;
  end if;
end $$;

-- Finish a memory review: XP (1 a question, at most 15, +5 for 5 or more) for the first three reviews of a day,
-- and 5 cucumbers when every homework mistake was fixed. The memory itself is written by the server.
create function public.finish_memory_review(p_rank public.level, p_correct integer, p_total integer,
                                            p_homework_fixed integer, p_homework_total integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_review uuid;
  v_today date;
  v_before integer;
  v_xp integer := 0;
  v_coins integer := 0;
  v_streak integer;
  v_new jsonb;
begin
  if auth.uid() is null or not exists (select 1 from public.students where id = auth.uid()) then
    raise exception 'only students play' using errcode = '42501';
  end if;
  if p_total not between 1 and 60 or p_correct not between 0 and p_total
     or p_homework_total not between 0 and 5 or p_homework_fixed not between 0 and p_homework_total then
    raise exception 'bad result' using errcode = '22023';
  end if;
  v_streak := public.streak_of(auth.uid());
  v_today := public.local_day(auth.uid());
  select count(*) into v_before from public.memory_reviews where student_id = auth.uid() and day = v_today;
  insert into public.memory_reviews (student_id, rank, correct, total, homework_total, homework_fixed, day)
  values (auth.uid(), p_rank, p_correct, p_total, p_homework_total, p_homework_fixed, v_today) returning id into v_review;
  if v_before < 3 then
    v_xp := public.grant_xp(auth.uid(), least(p_total, 15) + case when p_total >= 5 then 5 else 0 end, 'review', v_review);
    if p_homework_total > 0 and p_homework_fixed = p_homework_total then
      v_coins := 5;
      insert into public.coin_events (student_id, amount, reason, ref) values (auth.uid(), v_coins, 'homework', v_review::text);
    end if;
    update public.memory_reviews set xp = v_xp, coins = v_coins where id = v_review;
  end if;
  select coalesce(jsonb_agg(to_jsonb(a)), '[]') into v_new from public.check_achievements(auth.uid()) a;
  return public.reward_summary(auth.uid(), v_xp, v_coins, v_streak) || jsonb_build_object('achievements', v_new);
end;
$$;

revoke all on function public.finish_memory_review(public.level, integer, integer, integer, integer) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.finish_memory_review(public.level, integer, integer, integer, integer) from anon;
    grant execute on function public.finish_memory_review(public.level, integer, integer, integer, integer) to authenticated, service_role;
  end if;
end $$;
