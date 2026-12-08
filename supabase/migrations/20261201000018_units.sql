-- Curriculum: each rank is a path of units, and each unit is a few lessons ("koma"), one set per lesson.
-- A unit says what the student learns in it (goal, a can-do statement in English) and its focus points.

create table public.units (
  id uuid primary key default gen_random_uuid(),
  rank public.level not null,
  position integer not null check (position > 0),
  title text not null check (length(title) between 1 and 80),
  goal text not null check (length(goal) between 1 and 300),
  focus text[] not null default '{}',
  lessons integer not null default 4 check (lessons between 1 and 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (rank, position) deferrable initially deferred
);
create trigger units_touch before update on public.units
  for each row execute function public.touch_updated_at();

-- Where a set sits on the path: unit and lesson number. A set outside every unit is still a weekly set.
alter table public.sets
  add column unit_id uuid references public.units (id) on delete set null,
  add column unit_lesson integer check (unit_lesson > 0),
  add constraint sets_unit_lesson_pair check ((unit_id is null) = (unit_lesson is null));
-- One live set per lesson (an archived one may be replaced).
create unique index sets_unit_lesson_unique on public.sets (unit_id, unit_lesson)
  where unit_id is not null and status <> 'archived';

-- A set belongs only to a unit of its own rank, in a lesson the unit has.
create or replace function public.check_set_unit()
returns trigger language plpgsql as $$
declare u public.units;
begin
  if new.unit_id is null then
    return new;
  end if;
  select * into u from public.units where id = new.unit_id;
  if u.rank <> new.level then
    raise exception 'set % is %, but unit % is %', new.code, new.level, u.title, u.rank;
  end if;
  if new.unit_lesson > u.lessons then
    raise exception 'unit % has % lessons', u.title, u.lessons;
  end if;
  return new;
end;
$$;
create trigger sets_unit_check before insert or update of unit_id, unit_lesson, level on public.sets
  for each row execute function public.check_set_unit();

alter table public.units enable row level security;
create policy units_read on public.units for select to authenticated using (true);
create policy units_write on public.units for all to authenticated
  using (public.is_set_editor()) with check (public.is_set_editor());

grant select, insert, update, delete on public.units to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.units from anon;
  end if;
end $$;

-- The default curriculum. Lesson counts add up to at least each rank's min_sets; editors change it in the studio.
insert into public.units (rank, position, title, goal, focus) values
  ('n5', 1, 'Hello!', 'Greet people and introduce yourself: your name, where you are from and what you do.',
    '{はじめまして, 〜です／〜じゃないです, の (my / your), さん}'),
  ('n5', 2, 'What is this? Where is it?', 'Ask what things are and where to find them, in a shop, a station or a home.',
    '{これ・それ・あれ, ここ・そこ・どこ, あります・います, いくら}'),
  ('n5', 3, 'My day', 'Talk about your daily routine and when you do things.',
    '{〜ます・〜ません, time + に, を・で, 毎日・よく・ときどき}'),
  ('n5', 4, 'Eating and shopping', 'Order food and drinks and buy things, with numbers and counters.',
    '{〜をください, 〜をお願いします, counters (つ・個・枚), 〜はありますか}'),
  ('n5', 5, 'Going out', 'Say where you go and how you get there, and invite someone along.',
    '{〜へ／に行きます, で (by train), 〜ませんか・〜ましょう, いつ・だれと}'),
  ('n5', 6, 'Last weekend, next weekend', 'Say what you did, how it was and what you want to do.',
    '{〜ました・〜ませんでした, 〜たいです, adjectives in the past, 〜から (because)}'),

  ('n4', 1, 'Please, and may I?', 'Ask people to do things and ask for permission politely.',
    '{〜てください, 〜てもいいですか, 〜てはいけません}'),
  ('n4', 2, 'One thing after another', 'Describe what you do in order and what is happening now.',
    '{〜て、〜て, 〜てから, 〜ています}'),
  ('n4', 3, 'Have you ever…?', 'Talk about your experiences and things you do now and then.',
    '{〜たことがあります, 〜たり〜たりします, 〜前に・〜た後で}'),
  ('n4', 4, 'Talking casually', 'Switch to casual Japanese with friends and give your opinion.',
    '{plain form, 〜と思います, 〜って}'),
  ('n4', 5, 'Plans', 'Talk about your plans and what you are going to do.',
    '{〜つもりです, 〜予定です, 〜（よ）うと思っています}'),
  ('n4', 6, 'Giving and receiving', 'Talk about gifts and favours: who did what for whom.',
    '{あげる・くれる・もらう, 〜てあげる・〜てくれる・〜てもらう}'),
  ('n4', 7, 'If and when', 'Say what happens if or when something happens.',
    '{〜たら, 〜ば, 〜と}'),
  ('n4', 8, 'Reasons and advice', 'Explain reasons, excuse yourself politely and give advice.',
    '{〜ので, 〜し, 〜たほうがいいです, 〜のに}'),

  ('n3', 1, 'What I heard', 'Pass on what you heard or read, and say how things seem.',
    '{〜そうです (hearsay), 〜らしい, 〜ようです・〜みたい}'),
  ('n3', 2, 'It happened to me', 'Talk about things that happened to you, good and bad.',
    '{passive 〜られる, 〜てしまう}'),
  ('n3', 3, 'Make and let', 'Talk about making or letting someone do something.',
    '{causative 〜させる, 〜させてください}'),
  ('n3', 4, 'At work', 'Report, ask and apologise at work in polite Japanese.',
    '{尊敬語・謙譲語 basics, 〜させていただきます}'),
  ('n3', 5, 'Health and feelings', 'Describe how you feel, your symptoms and your worries.',
    '{〜気がする, 〜ようにする, 〜すぎる}'),
  ('n3', 6, 'Trouble on the road', 'Deal with problems when travelling: delays, lost things, changes.',
    '{〜ところ, 〜ばかり, 〜はずです}'),
  ('n3', 7, 'Making choices', 'Compare options and explain which you prefer and why.',
    '{〜より〜のほうが, 〜ほど〜ない, 〜にする}'),
  ('n3', 8, 'Short news', 'Follow short news stories on everyday topics.',
    '{〜によると, 〜について, 〜に対して}'),
  ('n3', 9, 'Changes', 'Talk about how things have changed and are changing.',
    '{〜ようになる, 〜ていく・〜てくる, 〜ことにする・〜ことになる}'),
  ('n3', 10, 'Saying it clearly', 'Give a short talk or opinion with a clear structure.',
    '{まず・次に・最後に, 〜というのは, 〜わけです}'),

  ('n2', 1, 'Small talk at work', 'Make small talk with colleagues and keep a conversation going.', '{〜ものの, 〜にしては}'),
  ('n2', 2, 'Meetings', 'Agree, disagree and make suggestions politely in a meeting.', '{〜わけにはいかない, 〜ことはない}'),
  ('n2', 3, 'Email and messages', 'Read and write polite work emails and messages.', '{〜につき, 〜次第}'),
  ('n2', 4, 'Customers', 'Handle requests and complaints from customers in keigo.', '{〜かねます, 〜ざるを得ない}'),
  ('n2', 5, 'News: society', 'Follow news about society and give your view.', '{〜をめぐって, 〜に違いない}'),
  ('n2', 6, 'News: the economy', 'Follow news about prices, jobs and companies.', '{〜につれて, 〜に伴って}'),
  ('n2', 7, 'Home and paperwork', 'Deal with housing, the city office and contracts.', '{〜に応じて, 〜に限り}'),
  ('n2', 8, 'At the doctor''s', 'Explain symptoms in detail and understand a doctor''s advice.', '{〜っぽい, 〜気味}'),
  ('n2', 9, 'Customs', 'Discuss Japanese customs and compare them with your own.', '{〜からこそ, 〜に比べて}'),
  ('n2', 10, 'Opinions', 'Argue for a view and answer objections.', '{〜とは限らない, 〜というより}'),
  ('n2', 11, 'Telling a story', 'Tell a story with background, feelings and a point.', '{〜をきっかけに, 〜あげく}'),
  ('n2', 12, 'Job interviews', 'Answer interview questions and talk about your career.', '{〜を通じて, 〜うえで}'),
  ('n2', 13, 'Technology', 'Talk about technology and how it changes daily life.', '{〜つつある, 〜一方で}'),
  ('n2', 14, 'The environment', 'Discuss environmental problems and what to do about them.', '{〜ばかりか, 〜べきだ}'),
  ('n2', 15, 'Presentations', 'Give a short presentation and take questions.', '{〜について述べる, 〜をはじめ}'),

  ('n1', 1, 'Formal speech', 'Understand and use the language of speeches and ceremonies.', '{〜をもって, 〜に際して}'),
  ('n1', 2, 'Editorials', 'Read newspaper editorials and sum up their argument.', '{〜に至っては, 〜をよそに}'),
  ('n1', 3, 'Negotiation', 'Negotiate terms and reach an agreement.', '{〜とあれば, 〜いかんによらず}'),
  ('n1', 4, 'Rules and notices', 'Understand official rules, terms and notices.', '{〜に即して, 〜べからず}'),
  ('n1', 5, 'Politics', 'Follow political news and debate.', '{〜ともなると, 〜をものともせず}'),
  ('n1', 6, 'The economy in depth', 'Discuss economic trends and figures.', '{〜を皮切りに, 〜に伴い}'),
  ('n1', 7, 'Science', 'Explain scientific topics in plain Japanese.', '{〜ならではの, 〜に基づいて}'),
  ('n1', 8, 'Literature', 'Read short literary texts and talk about their style.', '{〜んばかり, 〜ものを}'),
  ('n1', 9, 'History', 'Talk about historical events and what they mean today.', '{〜を経て, 〜てからというもの}'),
  ('n1', 10, 'Media and opinion', 'Analyse how the media shape public opinion.', '{〜きらいがある, 〜ずにはおかない}'),
  ('n1', 11, 'Leading a team', 'Give feedback and motivate a team.', '{〜までもない, 〜てしかるべき}'),
  ('n1', 12, 'Crisis and apology', 'Handle a serious problem and apologise formally.', '{〜を禁じ得ない, 〜に堪えない}'),
  ('n1', 13, 'Seminar discussion', 'Take part in an academic discussion.', '{〜とはいえ, 〜にひきかえ}'),
  ('n1', 14, 'Big ideas', 'Discuss values, ethics and identity.', '{〜ゆえに, 〜べくもない}'),
  ('n1', 15, 'Humour and nuance', 'Catch jokes, irony and indirect meaning.', '{〜ともなく, 〜とばかりに}'),
  ('n1', 16, 'Casual and regional speech', 'Understand fast casual speech and common dialects.', '{〜じゃん・〜やん, 〜っす}'),
  ('n1', 17, 'Reports and proposals', 'Write a structured report or proposal.', '{〜に鑑みて, 〜を踏まえて}'),
  ('n1', 18, 'Persuasion', 'Persuade an audience with evidence and rhetoric.', '{〜たりとも, 〜ないまでも}'),
  ('n1', 19, 'Interviews and the media', 'Give and understand interviews.', '{〜なりに, 〜が早いか}'),
  ('n1', 20, 'Your field', 'Talk in depth about your own field of work or study.', '{〜を余儀なくされる, 〜に足る}');
