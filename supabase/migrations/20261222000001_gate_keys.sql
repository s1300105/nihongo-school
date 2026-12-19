-- The tengu's gate is scored on the server against what it handed out (review of #147, 2026-12-19): each test keeps
-- the right answer of every question as scored (`keys`: the option to pick, or the sentences a build accepts), and
-- a student no longer reads the tests handed out, whose answers were readable before the test was finished. The
-- right answers of a finished test are shown to its student through the server.
alter table public.gate_tests add column keys jsonb not null default '[]';
revoke select on public.gate_tests from authenticated;
