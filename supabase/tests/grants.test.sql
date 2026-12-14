-- The API roles can reach the tables (row level security still applies), except where narrowed.
begin;
select plan(8);
select ok(has_table_privilege('authenticated', 'public.syllabus_content', 'SELECT'), 'signed-in users can query lesson content (RLS decides which rows)');
select ok(has_table_privilege('service_role', 'public.vocab', 'INSERT'), 'the server can write vocab');
select ok(has_table_privilege('service_role', 'public.login_links', 'INSERT'), 'the server can write sign-in requests');
select ok(not has_table_privilege('authenticated', 'public.login_links', 'SELECT'), 'signed-in users cannot read sign-in requests');
select ok(not has_table_privilege('anon', 'public.profiles', 'SELECT'), 'visitors cannot read tables');
select ok(not has_table_privilege('authenticated', 'public.item_memory', 'UPDATE'), 'memory is not writable by a student');
select ok(has_function_privilege('authenticated', 'public.admin_students()', 'EXECUTE') and not has_function_privilege('anon', 'public.admin_students()', 'EXECUTE'),
          'the admin functions are callable when signed in (they check the role), not by visitors');
select ok((select bool_and(c.relrowsecurity) from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r'), 'every table has row level security');
select * from finish();
rollback;
