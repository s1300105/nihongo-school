-- Cross-device sign-in requests are invisible to browsers.
begin;
select plan(2);
insert into public.login_links (secret_hash, email, code) values ('x', 'a@example.com', '42');
select tests.login(tests.create_user('a'));
select throws_ok($$ select * from public.login_links $$, '42501', null, 'signed-in users cannot read sign-in requests');
select tests.logout();
set local role anon;
select throws_ok($$ insert into public.login_links (secret_hash, email, code) values ('y', 'b@example.com', '11') $$,
                 '42501', null, 'visitors cannot create them directly');
reset role;
select * from finish();
rollback;
