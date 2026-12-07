-- Level data from public sources (data/levels): vocabulary details, kanji levels, grammar examples.

alter table public.vocab
  add column variants text[] not null default '{}',   -- other spellings of the same word (kanji forms, kana)
  add column common boolean not null default false,    -- JMdict "common word" marks
  add column usually_kana boolean not null default false,
  add column jmdict_seq integer;
create index vocab_lemma_idx on public.vocab (lemma);
create index vocab_reading_idx on public.vocab (reading);
create index vocab_variants_idx on public.vocab using gin (variants);
create index vocab_jlpt_idx on public.vocab (jlpt);

alter table public.grammar
  add column example_ja text,
  add column example_en text,
  add column source text not null default 'manual';

create table public.kanji (
  kanji text primary key check (char_length(kanji) = 1),
  jlpt smallint check (jlpt between 1 and 5),
  source text not null,
  created_at timestamptz not null default now()
);

alter table public.kanji enable row level security;
create policy admin_all on public.kanji for all to authenticated
  using (public.has_app_role('admin')) with check (public.has_app_role('admin'));
create policy kanji_read on public.kanji for select to authenticated using (true);
create policy kanji_write on public.kanji for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());

-- Every vocabulary entry written as one of the given forms (dictionary form or another spelling),
-- with the code of the set it first appeared in.
create function public.lookup_vocab(p_forms text[])
returns table (
  id uuid, lemma text, reading text, variants text[], jlpt smallint, pos text, meaning_en text,
  common boolean, frequency_rank integer, usually_kana boolean, first_set_code text
)
language sql stable set search_path = public as $$
  select v.id, v.lemma, v.reading, v.variants, v.jlpt, v.pos, v.meaning_en, v.common, v.frequency_rank,
         v.usually_kana, s.code
  from public.vocab v left join public.sets s on s.id = v.first_set_id
  where v.lemma = any(p_forms) or v.variants && p_forms;
$$;
revoke all on function public.lookup_vocab(text[]) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.lookup_vocab(text[]) from anon;
    grant execute on function public.lookup_vocab(text[]) to authenticated, service_role;
  end if;
end $$;
