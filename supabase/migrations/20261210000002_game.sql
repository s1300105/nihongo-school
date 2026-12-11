-- Learning as a game: short lessons on the path, XP, a daily goal and a streak, weekly leagues,
-- achievements, and cucumbers (coins) to spend in the shop. Every reward is decided here, in functions the
-- app calls when something is finished; students cannot write XP, coins or results themselves.
--
-- Days are the student's own calendar days (profiles.timezone). League weeks run Monday to Sunday in UTC,
-- so everyone in a league shares the same week.

------------------------------------------------------------------------------
-- Lessons on the path. Each set is one lesson node in three short parts (its first four phrases, the
-- other four, then the story and its sentences). A run is one play of one part; the set is done once
-- each part has a finished run.
------------------------------------------------------------------------------

create table public.lesson_runs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  set_id uuid not null references public.sets (id) on delete cascade,
  part smallint not null check (part between 1 and 3),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  total smallint,
  correct smallint,
  xp smallint,
  check (finished_at is null or (total > 0 and correct between 0 and total))
);
create index lesson_runs_student_idx on public.lesson_runs (student_id, set_id);

-- The conversation with the mascot at the end of a unit.
alter table public.practice_sessions add column unit_id uuid references public.units (id) on delete set null;

------------------------------------------------------------------------------
-- XP, the streak and the daily goal.
------------------------------------------------------------------------------

alter table public.students
  add column daily_goal smallint not null default 20 check (daily_goal in (10, 20, 30, 50)),
  add column league_tier smallint not null default 0 check (league_tier between 0 and 5),
  add column streak_freezes smallint not null default 0 check (streak_freezes between 0 and 2),
  add column xp_boost_until timestamptz,
  drop column recording_consent_at;

create table public.xp_events (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.students (id) on delete cascade,
  amount integer not null check (amount > 0),
  kind text not null check (kind in ('lesson', 'review', 'chat', 'rank_test', 'bonus')),
  ref uuid,
  day date not null,
  created_at timestamptz not null default now()
);
create index xp_events_student_day_idx on public.xp_events (student_id, day);
create index xp_events_created_idx on public.xp_events (created_at);

-- Days a streak freeze covered.
create table public.streak_freezes_used (
  student_id uuid not null references public.students (id) on delete cascade,
  day date not null,
  primary key (student_id, day)
);

------------------------------------------------------------------------------
-- Cucumbers: earned for lessons, achievements and league places; spent in the shop.
------------------------------------------------------------------------------

create table public.coin_events (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.students (id) on delete cascade,
  amount integer not null check (amount <> 0),
  reason text not null,
  ref text,
  created_at timestamptz not null default now()
);
create index coin_events_student_idx on public.coin_events (student_id);

------------------------------------------------------------------------------
-- Leagues: groups of up to 30 who earn XP in the same week, at the same tier. At the end of the week the
-- top climbs a tier and the bottom drops one.
------------------------------------------------------------------------------

create table public.league_groups (
  id uuid primary key default gen_random_uuid(),
  week_start date not null,
  tier smallint not null check (tier between 0 and 5),
  closed_at timestamptz,
  created_at timestamptz not null default now()
);
create index league_groups_week_idx on public.league_groups (week_start, tier);

create table public.league_members (
  group_id uuid not null references public.league_groups (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  week_start date not null,
  place smallint,
  result text check (result in ('up', 'stay', 'down')),
  primary key (group_id, student_id),
  unique (student_id, week_start)
);

------------------------------------------------------------------------------
-- Achievements: each has levels (thresholds of one measure); reaching a level gives cucumbers.
------------------------------------------------------------------------------

create table public.achievements (
  key text primary key,
  position smallint not null,
  title text not null,
  description text not null,
  icon text not null,
  metric text not null check (metric in ('xp', 'streak', 'lessons', 'perfect', 'chats', 'reviews', 'podium')),
  levels integer[] not null
);
insert into public.achievements (key, position, title, description, icon, metric, levels) values
  ('wildfire',  1, 'On a roll',     'Keep a streak of {n} days',          'flame',    'streak',  '{3,7,14,30,60,100,365}'),
  ('scholar',   2, 'Scholar',       'Earn {n} XP',                        'zap',      'xp',      '{100,500,1000,2500,5000,10000,25000}'),
  ('explorer',  3, 'Explorer',      'Finish {n} lessons',                 'map',      'lessons', '{1,5,10,25,50,100,200}'),
  ('sharpshot', 4, 'Sharpshooter',  'Finish {n} lessons without a slip',  'target',   'perfect', '{1,5,10,25,50,100}'),
  ('chatter',   5, 'Chatterbox',    'Finish {n} talks with your friend',  'messages', 'chats',   '{1,3,6,10,20,40}'),
  ('memory',    6, 'Sharp memory',  'Review {n} cards',                   'layers',   'reviews', '{25,100,250,500,1000,2500}'),
  ('champion',  7, 'Podium',        'Finish a league week in the top 3 {n} times', 'trophy', 'podium', '{1,3,10,25}');

create table public.student_achievements (
  student_id uuid not null references public.students (id) on delete cascade,
  key text not null references public.achievements (key) on delete cascade,
  level smallint not null,
  unlocked_at timestamptz not null default now(),
  primary key (student_id, key)
);

------------------------------------------------------------------------------
-- Access: students read their own; everything is written by the functions below.
------------------------------------------------------------------------------

alter table public.lesson_runs enable row level security;
alter table public.xp_events enable row level security;
alter table public.streak_freezes_used enable row level security;
alter table public.coin_events enable row level security;
alter table public.league_groups enable row level security;
alter table public.league_members enable row level security;
alter table public.achievements enable row level security;
alter table public.student_achievements enable row level security;

create policy lesson_runs_own on public.lesson_runs for select to authenticated
  using (student_id = auth.uid() or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[]));
create policy xp_events_own on public.xp_events for select to authenticated
  using (student_id = auth.uid() or public.has_any_app_role(array['lead_teacher', 'support']::public.app_role[]));
create policy streak_freezes_used_own on public.streak_freezes_used for select to authenticated
  using (student_id = auth.uid());
create policy coin_events_own on public.coin_events for select to authenticated
  using (student_id = auth.uid() or public.has_app_role('support'));
create policy league_members_own on public.league_members for select to authenticated
  using (student_id = auth.uid());
create policy league_groups_own on public.league_groups for select to authenticated
  using (exists (select 1 from public.league_members m where m.group_id = league_groups.id and m.student_id = auth.uid()));
create policy achievements_read on public.achievements for select to authenticated using (true);
create policy student_achievements_own on public.student_achievements for select to authenticated
  using (student_id = auth.uid());

revoke insert, update, delete on public.lesson_runs, public.xp_events, public.streak_freezes_used, public.coin_events,
  public.league_groups, public.league_members, public.achievements, public.student_achievements from authenticated;

-- Students change only their goal and daily goal; staff (support, admin) also level and status, which the
-- guard trigger still checks.
revoke update on public.students from authenticated;
grant update (goal, daily_goal, level, status) on public.students to authenticated;

------------------------------------------------------------------------------
-- Days, the streak and today's progress.
------------------------------------------------------------------------------

create function public.local_day(p_student uuid, p_at timestamptz default now()) returns date
language sql stable security definer set search_path = public as $$
  select (p_at at time zone coalesce(nullif(p.timezone, ''), 'UTC'))::date from public.profiles p where p.id = p_student;
$$;

-- Monday of the UTC week.
create function public.league_week(p_at timestamptz default now()) returns date
language sql immutable as $$ select date_trunc('week', p_at at time zone 'UTC')::date $$;

-- The streak: days in a row with XP (or covered by a freeze), ending today, or yesterday while today
-- has nothing yet.
create function public.streak_of(p_student uuid) returns integer
language plpgsql stable security definer set search_path = public as $$
declare
  v_today date := public.local_day(p_student);
  v_day date;
  v_n integer := 0;
begin
  v_day := v_today;
  if not exists (select 1 from public.xp_events where student_id = p_student and day = v_today) then
    v_day := v_today - 1;
  end if;
  loop
    exit when not exists (select 1 from public.xp_events where student_id = p_student and day = v_day)
          and not exists (select 1 from public.streak_freezes_used where student_id = p_student and day = v_day);
    v_n := v_n + 1;
    v_day := v_day - 1;
  end loop;
  return v_n;
end;
$$;

create function public.coins_of(p_student uuid) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0)::int from public.coin_events where student_id = p_student;
$$;

-- What the top bar and the home page show: the streak, today's XP against the goal, cucumbers, the league.
create function public.my_game()
returns table (
  streak integer, today_xp integer, daily_goal smallint, total_xp integer, coins integer,
  streak_freezes smallint, xp_boost_until timestamptz, league_tier smallint, week_xp integer, practiced_today boolean
)
language sql stable security definer set search_path = public as $$
  select public.streak_of(s.id),
    coalesce((select sum(amount) from public.xp_events x where x.student_id = s.id and x.day = public.local_day(s.id)), 0)::int,
    s.daily_goal,
    coalesce((select sum(amount) from public.xp_events x where x.student_id = s.id), 0)::int,
    public.coins_of(s.id),
    s.streak_freezes,
    s.xp_boost_until,
    s.league_tier,
    coalesce((select sum(amount) from public.xp_events x where x.student_id = s.id
              and x.created_at >= public.league_week()::timestamp at time zone 'UTC'), 0)::int,
    exists (select 1 from public.xp_events x where x.student_id = s.id and x.day = public.local_day(s.id))
  from public.students s where s.id = auth.uid();
$$;

-- XP for the last 7 days (the student's days), oldest first.
create function public.my_week_xp()
returns table (day date, xp integer)
language sql stable security definer set search_path = public as $$
  select d::date, coalesce((select sum(amount) from public.xp_events x where x.student_id = auth.uid() and x.day = d::date), 0)::int
  from generate_series(public.local_day(auth.uid()) - 6, public.local_day(auth.uid()), interval '1 day') d
  order by 1;
$$;

------------------------------------------------------------------------------
-- Leagues.
------------------------------------------------------------------------------

-- Puts the student in a group of their tier for this week (the fullest one with room), once.
create function public.join_league(p_student uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_week date := public.league_week();
  v_tier smallint;
  v_group uuid;
begin
  select group_id into v_group from public.league_members where student_id = p_student and week_start = v_week;
  if v_group is not null then return v_group; end if;
  select league_tier into v_tier from public.students where id = p_student;
  select g.id into v_group from public.league_groups g
  where g.week_start = v_week and g.tier = v_tier and g.closed_at is null
    and (select count(*) from public.league_members m where m.group_id = g.id) < 30
  order by (select count(*) from public.league_members m where m.group_id = g.id) desc, g.created_at
  limit 1
  for update;
  if v_group is null then
    insert into public.league_groups (week_start, tier) values (v_week, v_tier) returning id into v_group;
  end if;
  insert into public.league_members (group_id, student_id, week_start) values (v_group, p_student, v_week)
  on conflict (student_id, week_start) do nothing;
  return v_group;
end;
$$;

-- The caller's league this week: everyone in the group with their XP, best first. Names only (first name and
-- the initial of the last), so learners see each other without seeing anything else.
create function public.my_league()
returns table (tier smallint, week_start date, place integer, name text, xp integer, is_me boolean)
language sql stable security definer set search_path = public as $$
  with g as (
    select m.group_id, gr.tier, gr.week_start from public.league_members m
    join public.league_groups gr on gr.id = m.group_id
    where m.student_id = auth.uid() and m.week_start = public.league_week()
  ),
  board as (
    select m.student_id,
      coalesce((select sum(amount) from public.xp_events x where x.student_id = m.student_id
                and x.created_at >= g.week_start::timestamp at time zone 'UTC'
                and x.created_at < (g.week_start + 7)::timestamp at time zone 'UTC'), 0)::int as xp
    from public.league_members m, g where m.group_id = g.group_id
  )
  select g.tier, g.week_start,
    (row_number() over (order by b.xp desc, p.display_name))::int,
    trim(split_part(coalesce(nullif(p.display_name, ''), 'Learner'), ' ', 1) || ' ' ||
         coalesce(left(nullif(split_part(p.display_name, ' ', 2), ''), 1) || '.', '')),
    b.xp, b.student_id = auth.uid()
  from board b join public.profiles p on p.id = b.student_id, g
  order by 3;
$$;

-- How far each group goes up and down, by its size.
create function public.league_moves(p_size integer, out up integer, out down integer)
language sql immutable as $$
  select case when p_size >= 2 then greatest(1, p_size / 5) else 0 end,
         case when p_size >= 5 then greatest(1, p_size / 6) else 0 end;
$$;

-- Ends a league week: places, promotions and relegations, and cucumbers for the top three. Run on Mondays
-- for the week before; running it again does nothing.
create function public.close_league_week(p_week date default null) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_week date := coalesce(p_week, public.league_week() - 7);
  g record;
  r record;
  v_size integer;
  v_up integer;
  v_down integer;
  v_closed integer := 0;
begin
  for g in select * from public.league_groups where week_start = v_week and closed_at is null for update loop
    select count(*) into v_size from public.league_members where group_id = g.id;
    select up, down into v_up, v_down from public.league_moves(v_size);
    for r in
      select m.student_id,
        coalesce((select sum(amount) from public.xp_events x where x.student_id = m.student_id
                  and x.created_at >= v_week::timestamp at time zone 'UTC'
                  and x.created_at < (v_week + 7)::timestamp at time zone 'UTC'), 0) as xp,
        row_number() over (order by coalesce((select sum(amount) from public.xp_events x where x.student_id = m.student_id
                  and x.created_at >= v_week::timestamp at time zone 'UTC'
                  and x.created_at < (v_week + 7)::timestamp at time zone 'UTC'), 0) desc, m.student_id) as place
      from public.league_members m where m.group_id = g.id
    loop
      update public.league_members set place = r.place,
        result = case when r.place <= v_up and r.xp > 0 and g.tier < 5 then 'up'
                      when r.place > v_size - v_down and g.tier > 0 then 'down' else 'stay' end
      where group_id = g.id and student_id = r.student_id;
      if r.place <= 3 and r.xp > 0 then
        insert into public.coin_events (student_id, amount, reason, ref)
        values (r.student_id, (array[50, 30, 20])[r.place], 'league', g.id::text);
      end if;
    end loop;
    update public.students s set league_tier = s.league_tier + case m.result when 'up' then 1 when 'down' then -1 else 0 end
    from public.league_members m where m.group_id = g.id and m.student_id = s.id;
    update public.league_groups set closed_at = now() where id = g.id;
    for r in select student_id from public.league_members where group_id = g.id and place <= 3 loop
      perform public.check_achievements(r.student_id);
    end loop;
    v_closed := v_closed + 1;
  end loop;
  return v_closed;
end;
$$;

-- The caller's last closed week, if they have not seen it yet in the app (shown once on the home page).
create function public.my_last_league()
returns table (tier smallint, place smallint, result text, week_start date)
language sql stable security definer set search_path = public as $$
  select g.tier, m.place, m.result, m.week_start
  from public.league_members m join public.league_groups g on g.id = m.group_id
  where m.student_id = auth.uid() and g.closed_at is not null
  order by m.week_start desc limit 1;
$$;

------------------------------------------------------------------------------
-- Achievements.
------------------------------------------------------------------------------

create function public.achievement_metric(p_student uuid, p_metric text) returns integer
language plpgsql stable security definer set search_path = public as $$
begin
  return case p_metric
    when 'xp' then (select coalesce(sum(amount), 0) from public.xp_events where student_id = p_student)
    when 'streak' then public.streak_of(p_student)
    when 'lessons' then (select count(*) from public.lesson_runs where student_id = p_student and finished_at is not null)
    when 'perfect' then (select count(*) from public.lesson_runs where student_id = p_student and finished_at is not null and correct = total)
    when 'chats' then (select count(*) from public.practice_sessions where student_id = p_student and unit_id is not null and status = 'finished')
    when 'reviews' then (select count(*) from public.card_reviews r join public.cards c on c.id = r.card_id where c.student_id = p_student)
    when 'podium' then (select count(*) from public.league_members where student_id = p_student and place <= 3)
  end;
end;
$$;

-- Raises the student's achievement levels to what they have reached; returns what is new (and pays for it).
create function public.check_achievements(p_student uuid)
returns table (key text, title text, level integer, icon text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  a record;
  v_value integer;
  v_level integer;
  v_had integer;
begin
  for a in select * from public.achievements order by position loop
    v_value := public.achievement_metric(p_student, a.metric);
    select count(*) into v_level from unnest(a.levels) t where t <= v_value;
    select sa.level into v_had from public.student_achievements sa where sa.student_id = p_student and sa.key = a.key;
    if v_level > coalesce(v_had, 0) then
      insert into public.student_achievements (student_id, key, level) values (p_student, a.key, v_level)
      on conflict (student_id, key) do update set level = excluded.level, unlocked_at = now();
      insert into public.coin_events (student_id, amount, reason, ref)
      select p_student, 10 * lv, 'achievement', a.key || ':' || lv from generate_series(coalesce(v_had, 0) + 1, v_level) lv;
      key := a.key; title := a.title; level := v_level; icon := a.icon;
      return next;
    end if;
  end loop;
end;
$$;

-- Every achievement with the caller's level and progress towards the next one.
create function public.my_achievements()
returns table (key text, title text, description text, icon text, level integer, levels integer[], value integer)
language sql stable security definer set search_path = public as $$
  select a.key, a.title, a.description, a.icon, coalesce(sa.level, 0)::int, a.levels, public.achievement_metric(auth.uid(), a.metric)
  from public.achievements a
  left join public.student_achievements sa on sa.key = a.key and sa.student_id = auth.uid()
  order by a.position;
$$;

------------------------------------------------------------------------------
-- Rewards. grant_xp is the only way XP is written; it is not callable from the app.
------------------------------------------------------------------------------

create function public.grant_xp(p_student uuid, p_amount integer, p_kind text, p_ref uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_today date := public.local_day(p_student);
  v_last date;
  v_gap integer;
  v_freezes smallint;
  v_amount integer := p_amount;
begin
  if p_amount <= 0 then return 0; end if;
  if (select xp_boost_until from public.students where id = p_student) > now() then
    v_amount := v_amount * 2;
  end if;
  -- A missed day is covered by a streak freeze, when there are enough of them for the whole gap.
  select max(day) into v_last from public.xp_events where student_id = p_student and day < v_today;
  if v_last is not null then
    select max(day) into v_last from (
      select v_last as day
      union all select max(day) from public.streak_freezes_used where student_id = p_student and day < v_today
    ) d;
    v_gap := v_today - v_last - 1;
    select streak_freezes into v_freezes from public.students where id = p_student for update;
    if v_gap > 0 and v_gap <= v_freezes
       and not exists (select 1 from public.xp_events where student_id = p_student and day = v_today) then
      insert into public.streak_freezes_used (student_id, day)
      select p_student, d::date from generate_series(v_last + 1, v_today - 1, interval '1 day') d
      on conflict do nothing;
      update public.students set streak_freezes = streak_freezes - v_gap where id = p_student;
    end if;
  end if;
  insert into public.xp_events (student_id, amount, kind, ref, day) values (p_student, v_amount, p_kind, p_ref, v_today);
  perform public.join_league(p_student);
  return v_amount;
end;
$$;

-- What a finished activity gives back to the app, for the reward screen.
create function public.reward_summary(p_student uuid, p_xp integer, p_coins integer, p_streak_before integer)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'xp', p_xp,
    'coins', p_coins,
    'streak', public.streak_of(p_student),
    'streak_before', p_streak_before,
    'today_xp', coalesce((select sum(amount) from public.xp_events where student_id = p_student and day = public.local_day(p_student)), 0),
    'daily_goal', (select daily_goal from public.students where id = p_student)
  );
$$;

-- Start a part of a lesson (of a published set).
create function public.start_lesson(p_set uuid, p_part smallint) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not exists (select 1 from public.sets where id = p_set and status = 'published') then
    raise exception 'no such lesson' using errcode = '42501';
  end if;
  insert into public.lesson_runs (student_id, set_id, part) values (auth.uid(), p_set, p_part) returning id into v_id;
  return v_id;
end;
$$;

-- Finish a part: XP (10, +5 without a slip), cucumbers, the phrases it taught into review, achievements.
create function public.finish_lesson(p_run uuid, p_correct integer, p_total integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_run public.lesson_runs;
  v_xp integer;
  v_coins integer;
  v_streak integer := public.streak_of(auth.uid());
  v_new jsonb;
begin
  select * into v_run from public.lesson_runs where id = p_run and student_id = auth.uid() for update;
  if v_run.id is null then raise exception 'no such lesson run' using errcode = '42501'; end if;
  if v_run.finished_at is not null then raise exception 'already finished' using errcode = 'P0001'; end if;
  if p_total not between 1 and 60 or p_correct not between 0 and p_total then
    raise exception 'bad result' using errcode = '22023';
  end if;
  v_xp := public.grant_xp(auth.uid(), 10 + case when p_correct = p_total then 5 else 0 end, 'lesson', p_run);
  v_coins := 5 + case when p_correct = p_total then 5 else 0 end;
  update public.lesson_runs set finished_at = now(), total = p_total, correct = p_correct, xp = v_xp where id = p_run;
  insert into public.coin_events (student_id, amount, reason, ref) values (auth.uid(), v_coins, 'lesson', p_run::text);
  insert into public.cards (student_id, kind, set_id, expression_position, front, back, due_at)
  select auth.uid(), 'expression', e.set_id, e.position, e.meaning_en,
         e.expression || '（' || e.reading || '）' || chr(10) || e.example_ja, now() + interval '1 day'
  from public.set_expressions e
  where e.set_id = v_run.set_id
    and (v_run.part = 3 or e.position between (v_run.part - 1) * 4 + 1 and v_run.part * 4)
  on conflict do nothing;
  select coalesce(jsonb_agg(to_jsonb(a)), '[]') into v_new from public.check_achievements(auth.uid()) a;
  return public.reward_summary(auth.uid(), v_xp, v_coins, v_streak) || jsonb_build_object('achievements', v_new);
end;
$$;

-- XP for the cards reviewed since the last time review XP was given (1 each, up to 15, +5 for 5 or more).
create function public.claim_review_xp() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_since timestamptz;
  v_n integer;
  v_xp integer := 0;
  v_streak integer := public.streak_of(auth.uid());
  v_new jsonb;
begin
  select max(created_at) into v_since from public.xp_events where student_id = auth.uid() and kind = 'review';
  select count(*) into v_n from public.card_reviews r join public.cards c on c.id = r.card_id
  where c.student_id = auth.uid() and r.reviewed_at > coalesce(v_since, '-infinity');
  if v_n > 0 then
    v_xp := public.grant_xp(auth.uid(), least(v_n, 15) + case when v_n >= 5 then 5 else 0 end, 'review', null);
  end if;
  select coalesce(jsonb_agg(to_jsonb(a)), '[]') into v_new from public.check_achievements(auth.uid()) a;
  return public.reward_summary(auth.uid(), v_xp, 0, v_streak) || jsonb_build_object('achievements', v_new, 'reviewed', v_n);
end;
$$;

-- XP for a finished talk with the mascot (at least three replies from the student), once per talk.
create function public.finish_chat(p_session uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_s public.practice_sessions;
  v_replies integer;
  v_xp integer := 0;
  v_coins integer := 0;
  v_streak integer := public.streak_of(auth.uid());
  v_new jsonb;
begin
  select * into v_s from public.practice_sessions where id = p_session and student_id = auth.uid();
  if v_s.id is null then raise exception 'no such talk' using errcode = '42501'; end if;
  select count(*) into v_replies from public.practice_messages where session_id = p_session and role = 'user';
  if v_s.status = 'finished' and v_replies >= 3
     and not exists (select 1 from public.xp_events where ref = p_session and kind = 'chat') then
    v_xp := public.grant_xp(auth.uid(), case when v_s.unit_id is not null then 30 else 15 end, 'chat', p_session);
    v_coins := case when v_s.unit_id is not null then 20 else 5 end;
    insert into public.coin_events (student_id, amount, reason, ref) values (auth.uid(), v_coins, 'chat', p_session::text);
  end if;
  select coalesce(jsonb_agg(to_jsonb(a)), '[]') into v_new from public.check_achievements(auth.uid()) a;
  return public.reward_summary(auth.uid(), v_xp, v_coins, v_streak) || jsonb_build_object('achievements', v_new);
end;
$$;

------------------------------------------------------------------------------
-- The shop.
------------------------------------------------------------------------------

create function public.buy(p_item text) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_price integer := case p_item when 'streak_freeze' then 50 when 'xp_boost' then 40 end;
  v_balance integer;
begin
  if v_price is null then raise exception 'no such item' using errcode = '22023'; end if;
  perform 1 from public.students where id = auth.uid() for update;
  v_balance := public.coins_of(auth.uid());
  if v_balance < v_price then raise exception 'not enough cucumbers' using errcode = 'P0001'; end if;
  if p_item = 'streak_freeze' then
    if (select streak_freezes from public.students where id = auth.uid()) >= 2 then
      raise exception 'you already hold two' using errcode = 'P0001';
    end if;
    update public.students set streak_freezes = streak_freezes + 1 where id = auth.uid();
  else
    update public.students set xp_boost_until = greatest(coalesce(xp_boost_until, now()), now()) + interval '15 minutes'
    where id = auth.uid();
  end if;
  insert into public.coin_events (student_id, amount, reason, ref) values (auth.uid(), -v_price, 'shop', p_item);
  return v_balance - v_price;
end;
$$;

------------------------------------------------------------------------------
-- Rank progress: a set is done when its lesson has been finished once.
------------------------------------------------------------------------------

create or replace function public.rank_progress(p_student uuid default null)
returns table (
  rank public.level, next_rank public.level, since timestamptz,
  weeks smallint, min_weeks smallint,
  sets_done integer, min_sets smallint,
  acquired integer, min_acquired smallint,
  pass_score smallint, retake_days smallint,
  test_id uuid, open_attempt uuid, last_score smallint, retake_from timestamptz,
  eligible boolean
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_student uuid := coalesce(p_student, auth.uid());
  v_rank public.level;
begin
  if v_student is distinct from auth.uid()
     and not public.has_any_app_role(array['lead_teacher', 'support', 'admin']::public.app_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select s.level into v_rank from public.students s where s.id = v_student;
  if v_rank is null then return; end if;
  return query
  with req as (select * from public.rank_requirements where rank_requirements.rank = v_rank),
  since as (select public.rank_since(v_student) as at),
  done as (
    select count(*)::int as n from (
      select r.set_id from public.lesson_runs r join public.sets st on st.id = r.set_id
      where r.student_id = v_student and r.finished_at is not null and st.level = v_rank
      group by r.set_id having count(distinct r.part) = 3
    ) d
  ),
  learned as (
    select count(*)::int as n from public.student_items si
    left join public.vocab v on si.item_type = 'vocab' and v.id = si.item_id
    left join public.grammar g on si.item_type = 'grammar' and g.id = si.item_id
    where si.student_id = v_student and si.status = 'acquired'
      and coalesce(v.jlpt, g.jlpt) = public.rank_jlpt(v_rank)
  ),
  test as (select t.id from public.rank_tests t where t.rank = v_rank and t.status = 'published'),
  last as (
    select a.id, a.submitted_at, a.score, a.passed from public.rank_test_attempts a
    where a.student_id = v_student and a.rank = v_rank order by a.started_at desc limit 1
  ),
  calc as (
    select req.*, since.at as since_at,
      (floor(extract(epoch from now() - since.at) / 604800))::smallint as w,
      done.n as d, learned.n as l,
      (select id from test) as tid,
      (select id from last where submitted_at is null) as open_a,
      (select score from last where submitted_at is not null) as last_s,
      (select submitted_at + make_interval(days => req.retake_days) from last where submitted_at is not null and not passed) as retake
    from req, since, done, learned
  )
  select v_rank, public.next_rank(v_rank), calc.since_at,
    calc.w, calc.min_weeks, calc.d, calc.min_sets, calc.l, calc.min_acquired,
    calc.pass_score, calc.retake_days,
    calc.tid, calc.open_a, calc.last_s, calc.retake,
    (calc.w >= calc.min_weeks and calc.d >= calc.min_sets and calc.l >= calc.min_acquired
     and calc.tid is not null and (calc.retake is null or calc.retake <= now()))
  from calc;
end;
$$;
comment on column public.rank_requirements.min_sets is 'sets at this rank whose three lesson parts have been finished';

------------------------------------------------------------------------------
-- Who may call what.
------------------------------------------------------------------------------

do $$
declare f text;
begin
  -- Called by students (through the app).
  foreach f in array array['my_game()', 'my_week_xp()', 'my_league()', 'my_last_league()', 'my_achievements()',
                           'start_lesson(uuid, smallint)', 'finish_lesson(uuid, integer, integer)', 'claim_review_xp()',
                           'finish_chat(uuid)', 'buy(text)', 'rank_progress(uuid)'] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function public.%s from anon', f);
      execute format('grant execute on function public.%s to authenticated, service_role', f);
    end if;
  end loop;
  -- Internal: only other functions and the server.
  foreach f in array array['local_day(uuid, timestamptz)', 'streak_of(uuid)', 'coins_of(uuid)', 'join_league(uuid)',
                           'close_league_week(date)', 'achievement_metric(uuid, text)', 'check_achievements(uuid)',
                           'grant_xp(uuid, integer, text, uuid)', 'reward_summary(uuid, integer, integer, integer)'] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function public.%s from anon, authenticated', f);
      execute format('grant execute on function public.%s to service_role', f);
    end if;
  end loop;
end $$;

-- Close last week's leagues every Monday just after midnight (UTC).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('leagues', '5 0 * * 1', 'select public.close_league_week()');
  end if;
end $$;
