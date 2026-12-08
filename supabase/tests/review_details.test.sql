-- Review card details: a student sees the mistake as the teacher approved it, with the teacher's name.
begin;
select plan(4);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('a', tests.create_user('a')),
  ('b', tests.create_user('b')),
  ('t1', tests.create_user('t1', '{teacher}'));
create function pg_temp.id(n text) returns uuid language sql stable as $$ select id from ids where name = n $$;
update public.profiles set display_name = 'Aoi Tanaka' where id = pg_temp.id('t1');

insert into public.sets (id, code, material_type, level, title, status)
values ('00000000-0000-0000-0000-000000000801', 'S801', 'dialogue', 'n5', 'Details', 'published');
insert into public.groups (id, name, level, teacher_id, weekday, start_time, timezone, status)
values ('00000000-0000-0000-0000-0000000008a1', 'G8', 'n5', pg_temp.id('t1'), 3, '20:00', 'Asia/Tokyo', 'active');
insert into public.group_members (group_id, student_id) values ('00000000-0000-0000-0000-0000000008a1', pg_temp.id('a'));
insert into public.lessons (id, group_id, set_id, starts_at, teacher_id, status)
values ('00000000-0000-0000-0000-0000000008b1', '00000000-0000-0000-0000-0000000008a1', '00000000-0000-0000-0000-000000000801', '2026-12-06 10:00+00', pg_temp.id('t1'), 'approved');
insert into public.mistakes (id, student_id, source, source_id, set_id, said, correct, type, note_en, status, approved_by)
values ('00000000-0000-0000-0000-0000000008c1', pg_temp.id('a'), 'lesson', '00000000-0000-0000-0000-0000000008b1', '00000000-0000-0000-0000-000000000801',
        '大浴場がどこ', '大浴場はどこですか', 'particle', 'Use は for the topic.', 'approved', pg_temp.id('t1'));
insert into public.cards (id, student_id, kind, set_id, mistake_id, front, back)
values ('00000000-0000-0000-0000-0000000008d1', pg_temp.id('a'), 'mistake', '00000000-0000-0000-0000-000000000801', '00000000-0000-0000-0000-0000000008c1', 'AI front', 'AI back');

-- The teacher changes the correction after the card was made: the card shows the new one.
update public.mistakes set correct = '大浴場はどこにありますか', note_en = 'Ask where it is with にありますか.' where id = '00000000-0000-0000-0000-0000000008c1';

select tests.login(pg_temp.id('a'));
select is((select correct from public.review_card_details(array['00000000-0000-0000-0000-0000000008d1'::uuid])), '大浴場はどこにありますか', 'the teacher''s latest correction');
select is((select checked_by from public.review_card_details(array['00000000-0000-0000-0000-0000000008d1'::uuid])), 'Aoi Tanaka', 'and who checked it');
select is((select made_at from public.review_card_details(array['00000000-0000-0000-0000-0000000008d1'::uuid])), '2026-12-06 10:00+00'::timestamptz, 'and the lesson it came from');
select tests.logout();

select tests.login(pg_temp.id('b'));
select is((select count(*)::int from public.review_card_details(array['00000000-0000-0000-0000-0000000008d1'::uuid])), 0, 'nobody else sees it');
select tests.logout();

select * from finish();
rollback;
