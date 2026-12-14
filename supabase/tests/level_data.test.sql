-- Level data (the dictionary's vocabulary and kanji levels): who may read and change them.
begin;
select plan(5);

create temp table ids (name text primary key, id uuid) on commit drop;
grant select on ids to authenticated;
insert into ids values
  ('admin', tests.create_user('admin', '{admin}')),
  ('a',       tests.create_user('a'));

insert into public.vocab (surface, reading, lemma, jlpt, source, variants, common) values
  ('食べる', 'たべる', '食べる', 5, 'test', '{たべる}', true),
  ('分かる', 'わかる', '分かる', 5, 'test', '{判る,解る,わかる}', true);
insert into public.kanji (kanji, jlpt, source) values ('食', 5, 'test');

select tests.login((select id from ids where name = 'a'));
select is((select count(*)::int from public.vocab), 2, 'anyone signed in can read the vocabulary');
select is((select jlpt::int from public.kanji where kanji = '食'), 5, 'anyone signed in can read kanji levels');
select throws_ok($$ insert into public.kanji (kanji, jlpt, source) values ('飲', 5, 'x') $$, '42501', null, 'students cannot add kanji');
select tests.logout();

select tests.login((select id from ids where name = 'admin'));
select lives_ok($$ insert into public.kanji (kanji, jlpt, source) values ('飲', 5, 'x') $$, 'an admin can add kanji');
select tests.logout();

set local role anon;
select throws_ok($$ select * from public.vocab $$, '42501', null, 'not readable without signing in');
reset role;

select * from finish();
rollback;
