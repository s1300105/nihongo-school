-- Test-only helpers, loaded by scripts/db-test.sh after the migrations.
create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

-- Creates a user through auth.users (so handle_new_user runs) and grants extra roles.
create function tests.create_user(p_name text, p_roles public.app_role[] default '{}')
returns uuid language plpgsql security definer as $$
declare v_id uuid := gen_random_uuid(); r public.app_role;
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values (v_id, p_name || '@example.test', jsonb_build_object('display_name', p_name));
  foreach r in array p_roles loop
    insert into public.user_roles (user_id, role) values (v_id, r) on conflict do nothing;
    if r in ('teacher', 'lead_teacher') then
      insert into public.teachers (id) values (v_id) on conflict do nothing;
    end if;
  end loop;
  return v_id;
end;
$$;

-- Acts as the given user (role authenticated) until tests.logout() or the end of the transaction.
create function tests.login(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

create function tests.login_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
end;
$$;

create function tests.logout() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end;
$$;

grant execute on all functions in schema tests to anon, authenticated, service_role;
