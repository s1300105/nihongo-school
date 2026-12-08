-- Teacher picks: during or after a lesson, the teacher chooses what each student should review.
-- A pick puts the card first in the student's next review (due now) with an optional short note.

alter table public.cards
  add column picked_by uuid references public.profiles (id) on delete set null,
  add column picked_at timestamptz,
  add column pick_note text check (length(pick_note) <= 200),
  add column lesson_id uuid references public.lessons (id) on delete set null;
create index cards_lesson_picks_idx on public.cards (lesson_id) where picked_by is not null;

-- May the caller choose review for this lesson's students? Its teacher, a lead teacher or an admin.
create or replace function public.can_pick_for(p_lesson uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.lessons l
    where l.id = p_lesson
      and (l.teacher_id = auth.uid() or public.teaches_group(l.group_id)
           or public.has_any_app_role(array['lead_teacher', 'admin']::public.app_role[]))
  );
$$;

/*
 * Pick review for some of the lesson's students: expressions of the lesson's set (by position) and,
 * optionally, one card the teacher writes (front: the prompt, back: the answer). Returns the cards picked.
 */
create or replace function public.pick_for_review(
  p_lesson uuid, p_students uuid[], p_positions int[] default '{}', p_front text default null, p_back text default null, p_note text default null
) returns integer
language plpgsql security definer set search_path = public as $$
declare
  l public.lessons;
  sid uuid;
  e record;
  n integer := 0;
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.can_pick_for(p_lesson) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into l from public.lessons where id = p_lesson;
  if l.set_id is null then
    raise exception 'the lesson has no set';
  end if;
  if (nullif(btrim(coalesce(p_front, '')), '') is null) <> (nullif(btrim(coalesce(p_back, '')), '') is null) then
    raise exception 'a written card needs both sides';
  end if;
  foreach sid in array coalesce(p_students, '{}') loop
    if not exists (select 1 from public.group_members where group_id = l.group_id and student_id = sid) then
      raise exception 'student % is not in this lesson''s group', sid using errcode = '42501';
    end if;
    for e in
      select * from public.set_expressions where set_id = l.set_id and position = any (coalesce(p_positions, '{}'))
    loop
      insert into public.cards (student_id, kind, set_id, expression_position, front, back, due_at, picked_by, picked_at, pick_note, lesson_id)
      values (sid, 'expression', l.set_id, e.position, e.meaning_en, e.expression || '（' || e.reading || '）' || chr(10) || e.example_ja,
              now(), auth.uid(), now(), note, p_lesson)
      on conflict (student_id, set_id, expression_position) where kind = 'expression'
      do update set picked_by = excluded.picked_by, picked_at = now(), pick_note = excluded.pick_note,
                    lesson_id = excluded.lesson_id, due_at = least(public.cards.due_at, now());
      n := n + 1;
    end loop;
    if nullif(btrim(coalesce(p_front, '')), '') is not null then
      insert into public.cards (student_id, kind, set_id, front, back, due_at, picked_by, picked_at, pick_note, lesson_id)
      values (sid, 'note', l.set_id, left(btrim(p_front), 300), left(btrim(p_back), 500), now(), auth.uid(), now(), note, p_lesson);
      n := n + 1;
    end if;
    perform public.notify_user(sid, 'review_picked', jsonb_build_object('lesson_id', p_lesson));
  end loop;
  return n;
end;
$$;

-- Take a pick back: a written card goes away; an expression card stays, without the pick.
create or replace function public.unpick_review(p_card uuid)
returns void language plpgsql security definer set search_path = public as $$
declare c public.cards;
begin
  select * into c from public.cards where id = p_card;
  if c.id is null or c.lesson_id is null or c.picked_by is null or not public.can_pick_for(c.lesson_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if c.kind = 'note' then
    delete from public.cards where id = p_card;
  else
    update public.cards set picked_by = null, picked_at = null, pick_note = null where id = p_card;
  end if;
end;
$$;

-- What has been picked for a lesson, for its teacher (teachers cannot read students' cards directly).
create or replace function public.lesson_review_picks(p_lesson uuid)
returns table (card_id uuid, student_id uuid, kind public.card_kind, expression_position smallint, front text, back text, pick_note text, picked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select c.id, c.student_id, c.kind, c.expression_position, c.front, c.back, c.pick_note, c.picked_at
  from public.cards c
  where c.lesson_id = p_lesson and c.picked_by is not null and public.can_pick_for(p_lesson)
  order by c.picked_at, c.expression_position nulls last;
$$;

do $$
declare f text;
begin
  foreach f in array array['can_pick_for(uuid)', 'pick_for_review(uuid, uuid[], int[], text, text, text)', 'unpick_review(uuid)', 'lesson_review_picks(uuid)'] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function public.%s from anon', f);
      execute format('grant execute on function public.%s to authenticated, service_role', f);
    end if;
  end loop;
end $$;
