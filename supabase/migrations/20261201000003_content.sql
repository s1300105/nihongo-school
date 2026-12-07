-- Dictionary (level reference) and learning material (sets).

create table public.material_types (
  code text primary key,
  name text not null,
  active boolean not null default true
);

insert into public.material_types (code, name) values
  ('news', 'ニュース記事'),
  ('dialogue', '対話');

create table public.sets (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^S[0-9]{3,}$'),
  material_type text not null references public.material_types (code),
  level public.level not null,
  title text not null,
  status public.set_status not null default 'draft',
  publish_at timestamptz,
  inputs jsonb not null default '{}',
  prompt_version text,
  created_by uuid references public.profiles (id),
  approved_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.vocab (
  id uuid primary key default gen_random_uuid(),
  surface text not null,
  reading text not null,
  lemma text not null,
  pos text,
  jlpt smallint check (jlpt between 1 and 5),
  jev_level smallint check (jev_level between 1 and 6),
  frequency_rank integer,
  meaning_en text,
  source text not null,
  first_set_id uuid references public.sets (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (lemma, reading)
);

create table public.grammar (
  id uuid primary key default gen_random_uuid(),
  pattern text not null unique,
  meaning_en text not null,
  connection text,
  jlpt smallint check (jlpt between 1 and 5),
  conversational boolean not null default true,
  first_set_id uuid references public.sets (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.set_contents (
  set_id uuid primary key references public.sets (id) on delete cascade,
  body jsonb not null,
  body_furigana_html text,
  translation_en text,
  intro_en text,
  comprehension jsonb not null default '[]',
  practice jsonb not null default '{}',
  lesson_guide jsonb not null default '{}',
  source jsonb,
  checks jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.set_expressions (
  set_id uuid not null references public.sets (id) on delete cascade,
  position smallint not null check (position between 1 and 8),
  vocab_id uuid references public.vocab (id) on delete set null,
  expression text not null,
  reading text not null,
  meaning_en text not null,
  example_ja text not null,
  example_en text not null,
  primary key (set_id, position)
);

create table public.set_grammar (
  set_id uuid primary key references public.sets (id) on delete cascade,
  grammar_id uuid references public.grammar (id) on delete set null,
  pattern text not null,
  explanation_en text not null,
  examples jsonb not null default '[]'
);

create table public.set_audio (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references public.sets (id) on delete cascade,
  kind text not null check (kind in ('body', 'expression', 'example', 'sentence')),
  ref_position smallint,
  storage_path text not null,
  voice text,
  duration_ms integer,
  created_at timestamptz not null default now()
);

-- Which set each level uses in which week (week_start is a Monday).
create table public.set_schedule (
  level public.level not null,
  week_start date not null check (extract(isodow from week_start) = 1),
  set_id uuid not null references public.sets (id),
  primary key (level, week_start)
);

create trigger sets_touch before update on public.sets
  for each row execute function public.touch_updated_at();
create trigger set_contents_touch before update on public.set_contents
  for each row execute function public.touch_updated_at();
