\set mia '\'567412f7-45d4-453e-b3c6-50d00db66614\''
delete from rank_history where student_id = :mia and reason = 'test';
delete from notifications where kind in ('rank_test_passed', 'rank_promoted');
delete from rank_test_attempts where student_id = :mia;
alter table students disable trigger students_rank_history;
update students set level = 'n5' where id = :mia;
alter table students enable trigger students_rank_history;
-- Also clears the sign-in requests the capture made.
delete from login_links;
