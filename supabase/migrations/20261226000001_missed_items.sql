-- The mark of an item a student answered wrong (docs/ゲームと学び方.md, 河童のノート): Kappa's notebook takes four of its
-- twelve pages from these. The mark goes once the item has been answered right on two different days in a row
-- (apps/web/src/lib/memory.ts, markAfter). Written by the server with the rest of the memory.
alter table public.item_memory
  add column missed_right smallint check (missed_right between 0 and 1), -- days answered right since; null: not marked
  add column missed_on date;                                             -- the student's day of the mistake, or of the last right answer counted

-- What was answered wrong the last time it came up starts out marked.
update public.item_memory
   set missed_right = 0, missed_on = public.local_day(student_id, coalesce(last_review_at, updated_at))
 where last_grade = 1;
