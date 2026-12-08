-- What a review card needs beyond its two sides: for a mistake, the mistake as the teacher approved it
-- (what was said, the correction, the type, the note), who checked it and when it was made. Students
-- cannot read teachers' profiles or other tables directly, so this returns only their own cards' details.
create or replace function public.review_card_details(p_cards uuid[])
returns table (
  card_id uuid,
  source public.mistake_source,
  said text,
  correct text,
  type public.mistake_type,
  note_en text,
  teacher_added boolean,
  checked_by text,
  made_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select c.id, m.source, m.said, m.correct, m.type, m.note_en, m.added_by_teacher,
         coalesce(pa.display_name, pt.display_name),
         coalesce(l.starts_at, m.created_at)
  from public.cards c
  join public.mistakes m on m.id = c.mistake_id
  left join public.lessons l on m.source = 'lesson' and l.id = m.source_id
  left join public.profiles pa on pa.id = m.approved_by
  left join public.profiles pt on pt.id = l.teacher_id
  where c.id = any (p_cards) and c.student_id = auth.uid() and m.status in ('approved', 'auto');
$$;

do $$
begin
  revoke all on function public.review_card_details(uuid[]) from public;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.review_card_details(uuid[]) from anon;
    grant execute on function public.review_card_details(uuid[]) to authenticated, service_role;
  end if;
end $$;
