-- Groups, lessons, recordings and lesson analysis.

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  level public.level not null,
  teacher_id uuid references public.teachers (id),
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  duration_minutes smallint not null default 50,
  timezone text not null,
  capacity smallint not null default 6,
  zoom_url text,
  status public.group_status not null default 'forming',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  joined_on date not null default current_date,
  left_on date,
  primary key (group_id, student_id, joined_on)
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  set_id uuid references public.sets (id),
  starts_at timestamptz not null,
  teacher_id uuid references public.teachers (id),
  is_substitute boolean not null default false,
  status public.lesson_status not null default 'scheduled',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, starts_at)
);

create table public.lesson_attendance (
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  attended boolean not null,
  primary key (lesson_id, student_id)
);

create table public.substitutions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  requested_by uuid not null references public.teachers (id),
  accepted_by uuid references public.teachers (id),
  status text not null default 'open' check (status in ('open', 'accepted', 'cancelled')),
  created_at timestamptz not null default now()
);

create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  student_id uuid references public.students (id) on delete set null,
  participant_label text not null,
  storage_path text not null,
  duration_ms integer,
  status public.recording_status not null default 'uploaded',
  delete_after timestamptz not null default (now() + interval '30 days'),
  created_at timestamptz not null default now()
);

create table public.transcripts (
  id uuid primary key default gen_random_uuid(),
  recording_id uuid not null unique references public.recordings (id) on delete cascade,
  text text not null,
  segments jsonb not null default '[]',
  provider text not null,
  created_at timestamptz not null default now()
);

create table public.lesson_briefs (
  lesson_id uuid primary key references public.lessons (id) on delete cascade,
  content jsonb not null,
  generated_at timestamptz not null default now(),
  sent_at timestamptz
);

create table public.lesson_quality (
  lesson_id uuid primary key references public.lessons (id) on delete cascade,
  student_talk_ratio numeric,
  per_student jsonb not null default '{}',
  expression_uses jsonb not null default '{}',
  brief_followthrough numeric,
  approval_lag_minutes integer,
  computed_at timestamptz not null default now()
);

create table public.lesson_feedback (
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  primary key (lesson_id, student_id)
);

create trigger groups_touch before update on public.groups
  for each row execute function public.touch_updated_at();
create trigger lessons_touch before update on public.lessons
  for each row execute function public.touch_updated_at();
