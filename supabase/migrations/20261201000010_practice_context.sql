-- Per-session context for AI practice: weak expressions chosen at the start and the current role-play.
alter table public.practice_sessions add column context jsonb not null default '{}';
