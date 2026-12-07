-- Billing, background jobs, AI cost log, notifications, payouts, privacy requests, audit.

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  plan public.plan not null,
  price_tier public.price_tier not null default 'regular',
  status public.subscription_status not null,
  paddle_subscription_id text not null unique,
  paddle_customer_id text,
  current_period_end timestamptz,
  cancel_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.billing_events (
  id uuid primary key default gen_random_uuid(),
  provider_event_id text not null unique,
  type text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text
);

-- The jobs table is the work queue. Workers claim rows with FOR UPDATE SKIP LOCKED
-- (see claim_job), so no queue extension is required.
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  dedupe_key text unique,
  payload jsonb not null default '{}',
  status public.job_status not null default 'queued',
  attempts smallint not null default 0,
  max_attempts smallint not null default 3,
  run_after timestamptz not null default now(),
  locked_until timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index jobs_ready_idx on public.jobs (run_after) where status in ('queued', 'running');

create table public.ai_calls (
  id uuid primary key default gen_random_uuid(),
  job_type text not null,
  prompt_version text,
  model text not null,
  student_id uuid references public.students (id) on delete set null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cache_write_tokens integer not null default 0,
  cost_usd numeric(10, 6) not null default 0,
  latency_ms integer,
  related_id uuid,
  created_at timestamptz not null default now()
);
create index ai_calls_day_idx on public.ai_calls (created_at);
create index ai_calls_student_idx on public.ai_calls (student_id, created_at);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  channel text not null check (channel in ('email', 'in_app')),
  payload jsonb not null default '{}',
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.teacher_payouts (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers (id),
  month date not null check (extract(day from month) = 1),
  lessons_count integer not null,
  amount_jpy integer not null,
  status text not null default 'calculated' check (status in ('calculated', 'approved', 'paid')),
  approved_by uuid references public.profiles (id),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (teacher_id, month)
);

create table public.data_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('export', 'delete')),
  status text not null default 'requested' check (status in ('requested', 'processing', 'done', 'failed')),
  result_path text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  target_type text,
  target_id uuid,
  details jsonb,
  at timestamptz not null default now()
);

create trigger subscriptions_touch before update on public.subscriptions
  for each row execute function public.touch_updated_at();
