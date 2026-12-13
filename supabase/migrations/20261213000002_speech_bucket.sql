-- Recorded speech for lessons (words, sentences, dialogue lines): a public bucket, since it holds only teaching
-- content. Files are named from their text and voice (apps/web/src/lib/speech.ts) and written by
-- apps/web/scripts/speech.ts with the service key; there are no write policies for anyone else.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public) values ('speech', 'speech', true)
    on conflict (id) do update set public = true;
  end if;
end;
$$;
