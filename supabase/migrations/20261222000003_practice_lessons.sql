-- Lessons of practice alone (docs/教材の構成.md): a place whose content says `practice` (1 to 7) has that many lessons
-- between lessons 2 and 3, numbered from 4. Lesson 3 stays the one that ends the place (phone calls, meetings on the
-- road and the gate look for it), and the runs students have keep their numbers.
alter table public.place_runs drop constraint place_runs_lesson_check;
alter table public.place_runs add constraint place_runs_lesson_check check (lesson between 1 and 10);

create or replace function public.start_place_lesson(p_place uuid, p_lesson smallint) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_practice jsonb;
  v_number numeric;
  v_last integer := 3;
begin
  select content -> 'practice' into v_practice from public.syllabus_content where place_id = p_place;
  if not found then
    raise exception 'no such lesson' using errcode = '42501';
  end if;
  if jsonb_typeof(v_practice) = 'number' then
    v_number := (v_practice #>> '{}')::numeric;
    -- (anything but a whole number from 1 to 7 is no practice, as in lib/lesson/order.ts)
    if v_number between 1 and 7 and v_number = trunc(v_number) then
      v_last := 3 + v_number;
    end if;
  end if;
  if p_lesson is null or p_lesson not between 1 and v_last then
    raise exception 'bad lesson' using errcode = '22023';
  end if;
  insert into public.place_runs (student_id, place_id, lesson) values (auth.uid(), p_place, p_lesson) returning id into v_id;
  return v_id;
end;
$$;
