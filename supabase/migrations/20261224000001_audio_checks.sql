-- What an admin heard in the recordings (/admin/audio): one row for each recording answered about, fine or to be made
-- again, and for each one a check by machine found doubtful (a reading, the pitch of a word), with what is doubted.
-- An answer holds wherever the recording is heard: among the doubtful ones or among all of a town's. Only admins
-- read them; scripts/audio-checks.ts loads the doubts, and an answer goes through admin_check_audio.

create table public.audio_checks (
  -- The recording in the public "speech" bucket (lib/speech.ts speechPath), what it says and in whose voice.
  path text primary key check (path ~ '^[a-z]+/[0-9a-f]{16}\.mp3$'),
  text text not null check (length(text) <= 500),
  voice text not null check (voice in ('nanami', 'keita', 'aoi')),

  -- The doubt, if there is one: the town it was found in, and in Japanese (for staff) a few words and a sentence.
  rank public.level,
  town int,
  seq int not null default 0,
  label text not null default '',
  why text not null default '',
  -- The same line with that corrected, to compare (in the "speech" bucket too, under check/).
  alt_path text check (alt_path ~ '^check/[a-z0-9/-]+\.mp3$'),
  -- The pitch measured, one entry for each mora: { m: kana[], st: (semitones | null)[], hi: boolean[], hot: boolean[] }.
  pitch jsonb,
  -- Other lines that sound the same way.
  same text[] not null default '{}',

  -- The answer, if there is one.
  verdict text check (verdict in ('ok', 'fix')),
  issues text[] not null default '{}' check (issues <@ array['reading', 'pitch', 'cut', 'pause', 'robotic']::text[]),
  comment text not null default '' check (length(comment) <= 2000),
  answered_by uuid references public.profiles (id) on delete set null,
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  constraint doubt_has_town check (label = '' or (rank is not null and town is not null)),
  constraint only_fix_has_issues check (verdict is not distinct from 'fix' or (cardinality(issues) = 0 and comment = ''))
);
create index audio_checks_doubts on public.audio_checks (rank, town, seq) where label <> '';

alter table public.audio_checks enable row level security;

create policy admin_read on public.audio_checks for select to authenticated using (public.has_app_role('admin'));
revoke insert, update, delete, truncate on public.audio_checks from authenticated, anon;
grant select on public.audio_checks to authenticated;
grant all on public.audio_checks to service_role;

-- The rows of these recordings (a town's are too many to name in a web address). Row security applies: admins only.
create function public.audio_checks_of(p_paths text[])
returns setof public.audio_checks
language sql stable security invoker set search_path = public
as $$ select * from public.audio_checks where path = any (p_paths) order by path $$;

-- An admin's answer about one recording: 'ok', 'fix' with what is wrong, or null to take it back.
-- Gives when it was answered (null when taken back), to tell a newer answer from an older one.
create function public.admin_check_audio(p_path text, p_text text, p_voice text, p_verdict text, p_issues text[] default '{}', p_comment text default '')
returns timestamptz
language plpgsql security definer set search_path = public
as $$
declare
  v_issues text[] := case when p_verdict = 'fix' then coalesce(p_issues, '{}') else '{}' end;
  v_comment text := case when p_verdict = 'fix' then left(coalesce(p_comment, ''), 2000) else '' end;
  v_by uuid := case when p_verdict is null then null else auth.uid() end;
  v_at timestamptz := case when p_verdict is null then null else now() end;
begin
  perform public.require_admin();
  insert into public.audio_checks as c (path, text, voice, verdict, issues, comment, answered_by, answered_at)
  values (p_path, p_text, p_voice, p_verdict, v_issues, v_comment, v_by, v_at)
  on conflict (path) do update
  set verdict = excluded.verdict, issues = excluded.issues, comment = excluded.comment,
      answered_by = excluded.answered_by, answered_at = excluded.answered_at;
  insert into public.audit_log (actor_id, action, target_type, details)
  values (auth.uid(), 'check_audio', 'audio_check', jsonb_build_object('path', p_path, 'verdict', p_verdict));
  return v_at;
end;
$$;

revoke execute on function public.audio_checks_of(text[]), public.admin_check_audio(text, text, text, text, text[], text) from public, anon;
grant execute on function public.audio_checks_of(text[]), public.admin_check_audio(text, text, text, text, text[], text) to authenticated, service_role;
