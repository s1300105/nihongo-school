-- The 60-second speed review is gone from the app (app-146): nothing saves one any more. The table speed_rounds stays,
-- because the word quiz keeps its rounds there.
/* Saves with the finish_ function for `p_what`, unless this key was saved already: then the reward of that time,
   with "again": true. */
create or replace function public.save_once(p_key uuid, p_what text, p_args jsonb) returns jsonb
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

drop function public.finish_speed_round(public.level, integer, integer, text[]);
