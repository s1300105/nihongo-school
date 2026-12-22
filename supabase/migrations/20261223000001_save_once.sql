-- Saving once (review-37): when a result was saved but the answer never reached the page, "Try again" saved it a second
-- time, with its XP. The page now makes a key for each time something is played and sends it with every try; the first
-- one saves and keeps the reward here, and any later one with the same key gets that reward back and saves nothing.
create table public.saves (
  student_id uuid not null references public.students (id) on delete cascade,
  key uuid not null,                          -- made by the page, one for each time a lesson, review, … is played
  what text not null,
  reward jsonb not null,
  created_at timestamptz not null default now(),
  primary key (student_id, key)
);
alter table public.saves enable row level security;
-- (no policy and no grant: read and written only by save_once)
revoke all on public.saves from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.saves from anon, authenticated;
    grant all on public.saves to service_role;
  end if;
end $$;

/* Saves with the finish_ function for `p_what`, unless this key was saved already: then the reward of that time,
   with "again": true. */
create function public.save_once(p_key uuid, p_what text, p_args jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_reward jsonb;
  v_items text[];
begin
  if auth.uid() is null or p_key is null then
    raise exception 'nothing to save' using errcode = '42501';
  end if;
  -- (two tries at the same moment: the second waits for the first, then finds its reward)
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || p_key::text, 0));
  select reward into v_reward from public.saves where student_id = auth.uid() and key = p_key and what = p_what;
  if found then
    return v_reward || '{"again": true}';
  end if;
  if jsonb_typeof(p_args -> 'items') = 'array' then
    v_items := array(select jsonb_array_elements_text(p_args -> 'items'));
  end if;
  v_reward := case p_what
    when 'lesson' then public.finish_place_lesson(
      public.start_place_lesson((p_args ->> 'place')::uuid, (p_args ->> 'lesson')::smallint),
      (p_args ->> 'correct')::integer, (p_args ->> 'total')::integer, v_items)
    when 'review' then public.finish_memory_review(
      (p_args ->> 'rank')::public.level, (p_args ->> 'correct')::integer, (p_args ->> 'total')::integer,
      (p_args ->> 'homework_fixed')::integer, (p_args ->> 'homework_total')::integer)
    when 'speed' then public.finish_speed_round(
      (p_args ->> 'rank')::public.level, (p_args ->> 'correct')::integer, (p_args ->> 'total')::integer, v_items)
    when 'quiz' then public.finish_word_quiz(
      (p_args ->> 'rank')::public.level, (p_args ->> 'correct')::integer, (p_args ->> 'total')::integer, v_items)
    when 'call' then public.finish_call(
      (p_args ->> 'place')::uuid, (p_args ->> 'said')::integer, (p_args ->> 'total')::integer)
    when 'meet' then public.finish_meet(
      (p_args ->> 'place')::uuid, (p_args ->> 'said')::integer, (p_args ->> 'total')::integer)
  end;
  if v_reward is null then
    raise exception 'nothing to save' using errcode = '22023';
  end if;
  insert into public.saves (student_id, key, what, reward) values (auth.uid(), p_key, p_what, v_reward);
  -- (a try again comes within minutes, or when the phone is next opened)
  delete from public.saves where student_id = auth.uid() and created_at < now() - interval '7 days';
  return v_reward;
end;
$$;

revoke all on function public.save_once(uuid, text, jsonb) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.save_once(uuid, text, jsonb) from anon;
    grant execute on function public.save_once(uuid, text, jsonb) to authenticated, service_role;
  end if;
end $$;
