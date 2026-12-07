-- People: profiles, roles, students, teachers.
-- Email addresses live only in auth.users (never copied here) so staff cannot see them.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.students (
  id uuid primary key references public.profiles (id) on delete cascade,
  level public.level,
  goal text,
  status public.student_status not null default 'trial',
  recording_consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.teachers (
  id uuid primary key references public.profiles (id) on delete cascade,
  status public.teacher_status not null default 'training',
  levels public.level[] not null default '{}',
  country text,
  timezone text not null default 'Asia/Tokyo',
  rate_group_jpy integer not null default 3500,
  rate_private_jpy integer not null default 2800,
  contract_signed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.teacher_availability (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  timezone text not null,
  created_at timestamptz not null default now()
);

create table public.placement_tests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  answers jsonb not null,
  score integer not null,
  suggested_level public.level not null,
  created_at timestamptz not null default now()
);

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger students_touch before update on public.students
  for each row execute function public.touch_updated_at();
create trigger teachers_touch before update on public.teachers
  for each row execute function public.touch_updated_at();

-- Every new sign-up becomes a student. Staff roles are granted by an admin.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  insert into public.user_roles (user_id, role) values (new.id, 'student');
  insert into public.students (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
