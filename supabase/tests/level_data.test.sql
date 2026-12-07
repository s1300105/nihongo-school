-- Level data: vocabulary lookup by any spelling, kanji levels, and who may change them.
begin;
select plan(8);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('creator', tests.create_user('creator', '{content_creator}')),
  ('t1',      tests.create_user('t1', '{teacher}')),
  ('a',       tests.create_user('a'));

insert into public.vocab (surface, reading, lemma, jlpt, source, variants, common) values
  ('食べる', 'たべる', '食べる', 5, 'test', '{たべる}', true),
  ('分かる', 'わかる', '分かる', 5, 'test', '{判る,解る,わかる}', true);
insert into public.kanji (kanji, jlpt, source) values ('食', 5, 'test');

select tests.login((select id from ids where name = 'a'));
select is((select count(*)::int from public.lookup_vocab('{食べる}')), 1, 'found by dictionary form');
select is((select lemma from public.lookup_vocab('{解る}')), '分かる', 'found by another kanji spelling');
select is((select lemma from public.lookup_vocab('{たべる}')), '食べる', 'found by kana spelling');
select is((select count(*)::int from public.lookup_vocab('{存在しない}')), 0, 'unknown forms return nothing');
select is((select jlpt::int from public.kanji where kanji = '食'), 5, 'anyone signed in can read kanji levels');
select throws_ok($$ insert into public.kanji (kanji, jlpt, source) values ('飲', 5, 'x') $$, '42501', null, 'students cannot add kanji');
select tests.logout();

select tests.login((select id from ids where name = 'creator'));
select lives_ok($$ insert into public.kanji (kanji, jlpt, source) values ('飲', 5, 'x') $$, 'content creators can add kanji');
select tests.logout();

set local role anon;
select throws_ok($$ select * from public.lookup_vocab('{食べる}') $$, '42501', null, 'not callable without signing in');
reset role;

select * from finish();
rollback;
