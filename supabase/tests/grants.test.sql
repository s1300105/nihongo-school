-- The API roles can reach the tables (row level security still applies), except where narrowed.
begin;
select plan(9);
select ok(has_table_privilege('authenticated', 'public.sets', 'SELECT'), 'signed-in users can query sets (RLS decides which rows)');
select ok(has_table_privilege('service_role', 'public.vocab', 'INSERT'), 'the server can write vocab');
select ok(has_table_privilege('service_role', 'public.login_links', 'INSERT'), 'the server can write sign-in requests');
select ok(not has_table_privilege('authenticated', 'public.login_links', 'SELECT'), 'signed-in users cannot read sign-in requests');
select ok(not has_table_privilege('anon', 'public.profiles', 'SELECT'), 'visitors cannot read tables');
select ok(not has_table_privilege('authenticated', 'public.cards', 'UPDATE'), 'cards are not updatable as a whole');
select ok(has_column_privilege('authenticated', 'public.cards', 'due_at', 'UPDATE'), 'but the review schedule columns are');
select ok(not has_table_privilege('authenticated', 'public.substitutions', 'UPDATE'), 'substitutions change only through functions');
select ok((select bool_and(c.relrowsecurity) from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r'), 'every table has row level security');
select * from finish();
rollback;
