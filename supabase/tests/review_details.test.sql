-- Review card details: a student sees the mistake behind their own card, as it is now.
begin;
select plan(3);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('a', tests.create_user('a')),
  ('b', tests.create_user('b'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;

insert into public.sets (id, code, material_type, level, title, status)
values ('00000000-0000-0000-0000-000000000801', 'S801', 'dialogue', 'n5', 'Details', 'published');
insert into public.practice_sessions (id, student_id, set_id, status)
values ('00000000-0000-0000-0000-0000000008b1', pg_temp.id('a'), '00000000-0000-0000-0000-000000000801', 'finished');
insert into public.mistakes (id, student_id, source, source_id, set_id, said, correct, type, note_en, status, created_at)
values ('00000000-0000-0000-0000-0000000008c1', pg_temp.id('a'), 'practice', '00000000-0000-0000-0000-0000000008b1', '00000000-0000-0000-0000-000000000801',
        '大浴場がどこ', '大浴場はどこですか', 'particle', 'Use は for the topic.', 'auto', '2026-12-06 10:00+00');
insert into public.cards (id, student_id, kind, set_id, mistake_id, front, back)
values ('00000000-0000-0000-0000-0000000008d1', pg_temp.id('a'), 'mistake', '00000000-0000-0000-0000-000000000801', '00000000-0000-0000-0000-0000000008c1', 'AI front', 'AI back');

-- The correction changes after the card was made: the card shows the new one.
update public.mistakes set correct = '大浴場はどこにありますか', note_en = 'Ask where it is with にありますか.' where id = '00000000-0000-0000-0000-0000000008c1';

select tests.login(pg_temp.id('a'));
select is((select correct from public.review_card_details(array['00000000-0000-0000-0000-0000000008d1'::uuid])), '大浴場はどこにありますか', 'the latest correction');
select is((select made_at from public.review_card_details(array['00000000-0000-0000-0000-0000000008d1'::uuid])), '2026-12-06 10:00+00'::timestamptz, 'and when the mistake was made');
select tests.logout();

select tests.login(pg_temp.id('b'));
select is((select count(*)::int from public.review_card_details(array['00000000-0000-0000-0000-0000000008d1'::uuid])), 0, 'nobody else sees it');
select tests.logout();

select * from finish();
rollback;
