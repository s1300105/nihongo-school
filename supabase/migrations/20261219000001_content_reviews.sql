-- The admins' review of the lesson content (/admin/content): for each thing a student is shown — a screen of a
-- lesson, the phone call, a page of Kappa's notebook, a word, a grammar point, a sentence — whether it is fine or
-- has a problem, what kind of problem, a comment, and whether the problem has been dealt with. Only admins read or
-- write it.

create table public.content_reviews (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.syllabus_places (id) on delete cascade,
  -- What is reviewed, as a key that stays the same while the content does (lib/admin-review.ts).
  item text not null check (length(item) between 1 and 600),
  -- How it looked when reviewed (where it is, what it asked, the answer), to read the review later.
  shown jsonb not null default '{}'::jsonb,
  verdict text not null check (verdict in ('ok', 'problem')),
  issues text[] not null default '{}' check (
    issues <@ array['ja', 'en', 'answer', 'choices', 'untaught', 'explain', 'audio', 'picture', 'display', 'other']::text[]
  ),
  comment text not null default '' check (length(comment) <= 2000),
  resolved boolean not null default false,
  reviewed_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (place_id, item),
  check (verdict = 'problem' or (cardinality(issues) = 0 and not resolved))
);

create index content_reviews_open on public.content_reviews (place_id) where verdict = 'problem' and not resolved;

create trigger content_reviews_touch before update on public.content_reviews
  for each row execute function public.touch_updated_at();

alter table public.content_reviews enable row level security;

create policy admin_all on public.content_reviews for all to authenticated
  using (public.has_app_role('admin')) with check (public.has_app_role('admin'));
