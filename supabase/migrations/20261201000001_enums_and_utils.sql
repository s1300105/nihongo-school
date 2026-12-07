-- Enums and shared utilities.

create extension if not exists pgcrypto;

create type public.app_role as enum (
  'student', 'teacher', 'lead_teacher', 'content_creator', 'support', 'admin'
);
create type public.level as enum ('intro', 'beginner', 'intermediate');
create type public.set_status as enum ('draft', 'review', 'approved', 'published', 'archived');
create type public.lesson_status as enum (
  'scheduled', 'held', 'processing', 'awaiting_approval', 'approved', 'cancelled'
);
create type public.mistake_status as enum ('pending', 'approved', 'rejected', 'auto');
create type public.mistake_source as enum ('lesson', 'practice', 'diary');
create type public.mistake_type as enum (
  'conjugation', 'particle', 'vocabulary', 'word_order', 'unnatural', 'other'
);
create type public.card_kind as enum ('expression', 'mistake', 'listening');
create type public.practice_mode as enum ('text', 'voice');
create type public.practice_status as enum ('active', 'finished', 'abandoned');
create type public.plan as enum ('self_study', 'standard', 'premium');
create type public.price_tier as enum ('founding', 'regular');
create type public.subscription_status as enum (
  'trialing', 'active', 'past_due', 'paused', 'cancelled'
);
create type public.student_status as enum ('trial', 'active', 'paused', 'cancelled');
create type public.teacher_status as enum ('training', 'active', 'inactive');
create type public.group_status as enum ('forming', 'active', 'closed');
create type public.recording_status as enum ('uploaded', 'processed', 'transcribed', 'failed');
create type public.job_status as enum ('queued', 'running', 'done', 'failed');

-- Keeps updated_at current on every UPDATE.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
