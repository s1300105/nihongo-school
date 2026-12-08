-- Review packs: what students review after a lesson, beyond the set itself (extra examples, related words,
-- nuance, a grammar drill and a quiz). Written by the set.review_pack job when a set is approved.
create table public.review_packs (
  set_id uuid primary key references public.sets (id) on delete cascade,
  content jsonb not null,
  prompt_version text,
  created_at timestamptz not null default now()
);
alter table public.review_packs enable row level security;
-- Readable with the set (RLS on sets applies inside the subquery); only the worker writes.
create policy review_packs_read on public.review_packs for select to authenticated
  using (exists (select 1 from public.sets s where s.id = set_id));
grant select on public.review_packs to authenticated;
grant select, insert, update, delete on public.review_packs to service_role;
revoke insert, update, delete on public.review_packs from authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.review_packs from anon;
  end if;
end $$;

-- Approval now also asks for the review pack.
create or replace function public.trg_set_approved()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_key text := new.id || ':' || extract(epoch from now())::bigint;
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    perform public.enqueue('set.tts', jsonb_build_object('set_id', new.id), 'set.tts:' || v_key);
    perform public.enqueue('set.render_pdf', jsonb_build_object('set_id', new.id), 'set.render_pdf:' || v_key);
    perform public.enqueue('set.review_pack', jsonb_build_object('set_id', new.id), 'set.review_pack:' || v_key);
  end if;
  return new;
end;
$$;

-- Sets already approved or published get one too.
select public.enqueue('set.review_pack', jsonb_build_object('set_id', id), 'set.review_pack:' || id || ':backfill')
from public.sets where status in ('approved', 'published');
