-- Syllabus: the towns and places of each rank, and the words, grammar and kana each place teaches
-- (content/syllabus/, docs/教材の構成.md). Loaded by tools/syllabus/syllabus_sql.py.
-- A set placed in a place may be approved or published only after it passes the syllabus check
-- (apps/web: lib/syllabus/check.ts): it uses only what is taught up to that place.

create table public.syllabus_towns (
  id uuid primary key default gen_random_uuid(),
  rank public.level not null,
  number smallint not null check (number > 0),
  map text,                                   -- 3D map id (apps/web/public/world/<map>/)
  name_en text not null,
  name_ja text not null,
  theme text not null default '',
  unique (rank, number)
);

create table public.syllabus_places (
  id uuid primary key default gen_random_uuid(),
  town_id uuid not null references public.syllabus_towns (id) on delete cascade,
  rank public.level not null,
  number smallint not null check (number > 0),  -- within the town
  seq integer not null check (seq > 0),         -- order within the rank
  scene_en text not null,
  scene_ja text not null,
  can_do_en text not null,
  unique (town_id, number),
  unique (rank, seq)
);

-- What a place teaches. code: V0001 (word), G01 (grammar), K001 (kana), as in content/syllabus/<rank>/.
create table public.syllabus_items (
  rank public.level not null,
  kind text not null check (kind in ('word', 'grammar', 'kana')),
  code text not null,
  place_id uuid not null references public.syllabus_places (id) on delete cascade,
  tier text not null default 'use' check (tier in ('use', 'know')),
  position smallint not null check (position > 0),
  label text not null,          -- written form, grammar pattern or kana
  reading text,                 -- words: hiragana reading
  meaning_en text,
  vocab_id uuid references public.vocab (id) on delete set null,
  details jsonb not null default '{}',  -- pos, romaji, rule notes, examples
  primary key (rank, kind, code)
);
create index syllabus_items_place_idx on public.syllabus_items (place_id);
create index syllabus_items_vocab_idx on public.syllabus_items (vocab_id);

-- Words a set may use without teaching them (names of characters and towns).
create table public.syllabus_exceptions (
  rank public.level not null,
  form text not null,
  note text not null default '',
  primary key (rank, form)
);

alter table public.sets
  add column syllabus_place_id uuid references public.syllabus_places (id) on delete set null,
  add column syllabus_check jsonb;   -- { ok, checked_at, problems: [...] }, cleared when the set changes

-- A set in a place cannot become approved or published until its syllabus check has passed.
-- Moving the set to another place clears the check.
create or replace function public.guard_set_syllabus()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.syllabus_place_id is distinct from old.syllabus_place_id
     and new.syllabus_check is not distinct from old.syllabus_check then
    new.syllabus_check := null;
  end if;
  if new.syllabus_place_id is not null
     and new.status in ('approved', 'published')
     and (tg_op = 'INSERT' or new.status is distinct from old.status)
     and coalesce((new.syllabus_check ->> 'ok')::boolean, false) is not true then
    raise exception 'set % has not passed the syllabus check', new.code;
  end if;
  return new;
end;
$$;
create trigger sets_syllabus_guard before insert or update on public.sets
  for each row execute function public.guard_set_syllabus();

-- A change to a set's text clears its check, so it is checked again before it goes further. Other
-- columns (furigana, level-check notes, audio) do not.
create or replace function public.clear_set_syllabus_check()
returns trigger language plpgsql set search_path = public as $$
declare sid uuid := case when tg_op = 'DELETE' then old.set_id else new.set_id end;
begin
  update public.sets set syllabus_check = null where id = sid and syllabus_check is not null;
  return null;
end;
$$;
create trigger set_contents_syllabus after insert or delete or update of body, comprehension, practice
  on public.set_contents for each row execute function public.clear_set_syllabus_check();
create trigger set_expressions_syllabus after insert or delete or update of expression, example_ja
  on public.set_expressions for each row execute function public.clear_set_syllabus_check();
create trigger set_grammar_syllabus after insert or delete or update of pattern, examples
  on public.set_grammar for each row execute function public.clear_set_syllabus_check();

alter table public.syllabus_towns enable row level security;
alter table public.syllabus_places enable row level security;
alter table public.syllabus_items enable row level security;
alter table public.syllabus_exceptions enable row level security;
create policy syllabus_towns_read on public.syllabus_towns for select to authenticated using (true);
create policy syllabus_places_read on public.syllabus_places for select to authenticated using (true);
create policy syllabus_items_read on public.syllabus_items for select to authenticated using (true);
create policy syllabus_exceptions_read on public.syllabus_exceptions for select to authenticated using (true);
create policy syllabus_towns_write on public.syllabus_towns for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());
create policy syllabus_places_write on public.syllabus_places for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());
create policy syllabus_items_write on public.syllabus_items for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());
create policy syllabus_exceptions_write on public.syllabus_exceptions for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());

grant select, insert, update, delete on public.syllabus_towns, public.syllabus_places, public.syllabus_items,
  public.syllabus_exceptions to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.syllabus_towns, public.syllabus_places, public.syllabus_items,
      public.syllabus_exceptions from anon;
  end if;
end $$;
