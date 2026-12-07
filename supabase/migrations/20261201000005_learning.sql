-- Learning records: prep, AI practice, mistakes, review cards, reports.

create table public.prep_progress (
  student_id uuid not null references public.students (id) on delete cascade,
  set_id uuid not null references public.sets (id) on delete cascade,
  opened_at timestamptz not null default now(),
  completed_at timestamptz,
  quiz_score smallint,
  known_positions smallint[] not null default '{}',
  missed_positions smallint[] not null default '{}',
  primary key (student_id, set_id)
);

create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  set_id uuid not null references public.sets (id) on delete cascade,
  mode public.practice_mode not null default 'text',
  status public.practice_status not null default 'active',
  step smallint not null default 1 check (step between 1 and 3),
  started_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  finished_at timestamptz,
  summary jsonb,
  prompt_version text
);

create table public.practice_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.practice_sessions (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  audio_path text,
  created_at timestamptz not null default now()
);
create index practice_messages_session_idx on public.practice_messages (session_id, created_at);

create table public.mistakes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  source public.mistake_source not null,
  source_id uuid not null,
  set_id uuid references public.sets (id) on delete set null,
  said text not null,
  correct text not null,
  type public.mistake_type not null,
  note_en text not null,
  maybe_asr_error boolean not null default false,
  status public.mistake_status not null,
  added_by_teacher boolean not null default false,
  student_selected boolean not null default false,
  approved_by uuid references public.profiles (id),
  approved_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index mistakes_student_idx on public.mistakes (student_id, created_at desc);
create index mistakes_source_idx on public.mistakes (source, source_id);

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  kind public.card_kind not null,
  set_id uuid references public.sets (id) on delete set null,
  expression_position smallint,
  mistake_id uuid references public.mistakes (id) on delete cascade,
  front text not null,
  back text not null,
  audio_path text,
  fsrs jsonb not null default '{}',
  due_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index cards_due_idx on public.cards (student_id, due_at);
create unique index cards_expression_unique on public.cards (student_id, set_id, expression_position)
  where kind = 'expression';
create unique index cards_mistake_unique on public.cards (mistake_id) where mistake_id is not null;

create table public.card_reviews (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  rating smallint not null check (rating between 1 and 4),
  reviewed_at timestamptz not null default now(),
  elapsed_days numeric,
  scheduled_days numeric
);

create table public.drills (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  set_id uuid references public.sets (id) on delete set null,
  kind text not null check (kind in ('fix', 'cloze')),
  items jsonb not null,
  score smallint,
  available_from date not null default current_date,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  set_id uuid references public.sets (id) on delete set null,
  text text not null,
  correction jsonb,
  created_at timestamptz not null default now()
);

create table public.student_items (
  student_id uuid not null references public.students (id) on delete cascade,
  item_type text not null check (item_type in ('vocab', 'grammar')),
  item_id uuid not null,
  status text not null default 'learning' check (status in ('learning', 'acquired')),
  correct_uses integer not null default 0,
  last_used_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (student_id, item_type, item_id)
);

create table public.mistake_patterns (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  mistake_type public.mistake_type not null,
  label text not null,
  occurrences integer not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  unique (student_id, label)
);

create table public.weekly_reports (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  week_start date not null,
  content jsonb not null,
  teacher_comment text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (student_id, week_start)
);
