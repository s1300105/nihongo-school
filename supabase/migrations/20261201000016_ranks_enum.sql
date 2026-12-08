-- Ranks follow the JLPT: N5 (first) to N1 (last). The course levels become ranks:
-- intro → n5, beginner → n4, intermediate → n3, and n2 and n1 are added.
-- (New enum values can be used only after this transaction commits, so the rank tables are in the next migration.)
alter type public.level rename value 'intro' to 'n5';
alter type public.level rename value 'beginner' to 'n4';
alter type public.level rename value 'intermediate' to 'n3';
alter type public.level add value if not exists 'n2';
alter type public.level add value if not exists 'n1';
