-- What was heard in the recordings: only an admin reads it, and answers only through admin_check_audio.
begin;
select plan(16);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('student', tests.create_user('student')),
  ('admin', tests.create_user('admin', '{admin}'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

insert into public.audio_checks (path, text, voice, rank, town, label, why)
values ('nanami/0123456789abcdef.mp3', '国は', 'nanami', 'n5', 1, '高低', '低く聞こえます');

select tests.login(pg_temp.id('admin'));
select is((select count(*)::int from public.audio_checks), 1, 'an admin sees the doubtful recordings');
select lives_ok(
  $$ select public.admin_check_audio('nanami/0123456789abcdef.mp3', '国は', 'nanami', 'fix', '{pitch}', '低い') $$,
  'an admin answers about a doubtful one');
select results_eq(
  $$ select label, verdict, issues, comment, answered_by from public.audio_checks $$,
  $$ values ('高低'::text, 'fix'::text, '{pitch}'::text[], '低い'::text, pg_temp.id('admin')) $$,
  'the answer is kept beside the doubt, with who gave it');
select is(
  public.admin_check_audio('nanami/0123456789abcdef.mp3', '国は', 'nanami', 'fix', '{pitch}', '低い'),
  (select answered_at from public.audio_checks), 'and is told when it was answered');
select lives_ok(
  $$ select public.admin_check_audio('nanami/fedcba9876543210.mp3', 'あ', 'nanami', 'ok', '{pitch}', 'x') $$,
  'and about one nobody doubted');
select results_eq(
  $$ select label, verdict, issues, comment from public.audio_checks_of('{nanami/fedcba9876543210.mp3,nanami/0000000000000000.mp3}') $$,
  $$ values (''::text, 'ok'::text, '{}'::text[], ''::text) $$,
  'a fine recording keeps no problem; the rows of some recordings can be asked for');
select public.admin_check_audio('nanami/0123456789abcdef.mp3', '国は', 'nanami', null);
select results_eq(
  $$ select verdict, issues, comment, answered_by, answered_at from public.audio_checks where label <> '' $$,
  $$ values (null::text, '{}'::text[], ''::text, null::uuid, null::timestamptz) $$,
  'an answer can be taken back');
select throws_ok(
  $$ select public.admin_check_audio('nanami/0123456789abcdef.mp3', '国は', 'nanami', 'fix', '{nonsense}') $$,
  '23514', null, 'only known kinds of problem');
select throws_ok(
  $$ select public.admin_check_audio('nanami/0123456789abcdef.mp3', '国は', 'nanami', 'maybe') $$,
  '23514', null, 'only known answers');
select throws_ok(
  $$ select public.admin_check_audio('../x.mp3', '国は', 'nanami', 'ok') $$,
  '23514', null, 'only the name of a recording');
select throws_ok(
  $$ update public.audio_checks set verdict = 'fix' $$, '42501', null, 'not even an admin writes the table directly');

select tests.login(pg_temp.id('student'));
select is((select count(*)::int from public.audio_checks), 0, 'a student sees none');
select is((select count(*)::int from public.audio_checks_of('{nanami/0123456789abcdef.mp3}')), 0, 'nor by name');
select throws_ok(
  $$ select public.admin_check_audio('nanami/0123456789abcdef.mp3', '国は', 'nanami', 'ok') $$,
  '42501', null, 'and cannot answer');

reset role;
select is((select count(*)::int from public.audit_log where action = 'check_audio'), 4, 'each answer is in the audit log');
select throws_ok(
  $$ insert into public.audio_checks (path, text, voice, label) values ('nanami/1111111111111111.mp3', 'い', 'nanami', '読み') $$,
  '23514', null, 'a doubt names its town');

select * from finish();
rollback;
