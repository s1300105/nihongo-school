-- Triggers that put work in the queue, and columns needed by the analysis jobs.

-- Expressions get their own id so learning progress can point at them.
alter table public.set_expressions add column id uuid not null default gen_random_uuid() unique;

alter table public.student_items drop constraint student_items_item_type_check;
alter table public.student_items add constraint student_items_item_type_check
  check (item_type in ('vocab', 'grammar', 'expression'));

-- The teacher's short comment to a student on the approval screen (shown in the weekly report).
alter table public.lesson_attendance add column teacher_comment text;

-- Positive moments found by lesson analysis, shown on the approval screen and to the student.
alter table public.lesson_attendance add column good_moments jsonb not null default '[]';

------------------------------------------------------------------------------

create or replace function public.trg_set_approved()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_key text := new.id || ':' || extract(epoch from now())::bigint;
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    perform public.enqueue('set.tts', jsonb_build_object('set_id', new.id), 'set.tts:' || v_key);
    perform public.enqueue('set.render_pdf', jsonb_build_object('set_id', new.id), 'set.render_pdf:' || v_key);
  end if;
  return new;
end;
$$;
create trigger sets_enqueue after update of status on public.sets
  for each row execute function public.trg_set_approved();

create or replace function public.trg_recording_uploaded()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue('recording.process', jsonb_build_object('recording_id', new.id),
                         'recording.process:' || new.id);
  return new;
end;
$$;
create trigger recordings_enqueue after insert on public.recordings
  for each row execute function public.trg_recording_uploaded();

create or replace function public.trg_diary_submitted()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue('diary.correct', jsonb_build_object('entry_id', new.id), 'diary.correct:' || new.id);
  return new;
end;
$$;
create trigger diary_enqueue after insert on public.diary_entries
  for each row execute function public.trg_diary_submitted();

create or replace function public.trg_data_request()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue('data.' || new.kind, jsonb_build_object('request_id', new.id),
                         'data.' || new.kind || ':' || new.id);
  return new;
end;
$$;
create trigger data_requests_enqueue after insert on public.data_requests
  for each row execute function public.trg_data_request();

create or replace function public.trg_notification_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.channel = 'email' and new.sent_at is null then
    perform public.enqueue('notify.send', jsonb_build_object('notification_id', new.id),
                           'notify.send:' || new.id);
  end if;
  return new;
end;
$$;
create trigger notifications_enqueue after insert on public.notifications
  for each row execute function public.trg_notification_created();

do $$
declare f text;
begin
  foreach f in array array['trg_set_approved()', 'trg_recording_uploaded()', 'trg_diary_submitted()',
                           'trg_data_request()', 'trg_notification_created()'] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('revoke all on function public.%s from anon, authenticated', f);
    end if;
  end loop;
end;
$$;

-- Private bucket for personal data exports.
do $$
begin
  if exists (select 1 from information_schema.tables
             where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public) values ('exports', 'exports', false)
    on conflict (id) do nothing;
  end if;
end;
$$;
