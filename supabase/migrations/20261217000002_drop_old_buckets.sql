-- The old system's storage buckets (set audio and PDFs, lesson recordings, practice audio) hold nothing and
-- nothing uses them. On Supabase they were deleted through the Storage API (direct deletes from the storage
-- tables are refused there); this removes them where SQL may, so a new database does not have them either.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    begin
      delete from storage.buckets b
      where b.id in ('set-audio', 'set-pdf', 'recordings', 'practice-audio')
        and not exists (select 1 from storage.objects o where o.bucket_id = b.id);
    exception when others then
      raise notice 'old buckets left to the Storage API: %', sqlerrm;
    end;
  end if;
end $$;
