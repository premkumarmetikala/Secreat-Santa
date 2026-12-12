create table public.exchanges(code text primary key, body jsonb not null, rev integer not null default 0);
alter table public.exchanges enable row level security;
revoke all on public.exchanges from anon, authenticated;
grant select,insert,update,delete on public.exchanges to service_role;
