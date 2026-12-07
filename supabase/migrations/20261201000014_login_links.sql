-- Signing in on one device from an email link opened on another (e.g. ask on the computer, tap the
-- link on the phone). The computer holds a secret (only its hash is stored); the phone, once signed
-- in as the same email, approves by typing the number the computer shows. Only the server (service
-- role) reads or writes this table.
create table public.login_links (
  id uuid primary key default gen_random_uuid(),
  secret_hash text not null,
  email text not null,
  code text not null check (code ~ '^[0-9]{2}$'),
  next text not null default '/home',
  device text,                       -- short description of the asking browser, shown on the phone
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes',
  failed_attempts smallint not null default 0,
  approved_by uuid references auth.users (id) on delete cascade,
  approved_at timestamptz,
  consumed_at timestamptz
);
create index login_links_email_idx on public.login_links (lower(email), created_at desc);

alter table public.login_links enable row level security;
-- No policies: browsers never read this table directly.
revoke all on public.login_links from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.login_links from anon, authenticated;
  end if;
end $$;

-- Old requests are of no use after they expire.
create or replace function public.purge_login_links()
returns void language sql security definer set search_path = public as $$
  delete from public.login_links where expires_at < now() - interval '1 day';
$$;
revoke all on function public.purge_login_links() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.purge_login_links() from anon, authenticated;
  end if;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('purge-login-links', '17 3 * * *', 'select public.purge_login_links()');
  end if;
end $$;
