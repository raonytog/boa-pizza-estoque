-- Permite múltiplos administradores autorizados via public.authorized_users (sem DROP).
-- Mantém cadastro público desligado e RLS estritamente restrita aos usuários autorizados.

create table if not exists public.authorized_users (
  user_id uuid primary key references auth.users(id) on delete restrict,
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table public.authorized_users enable row level security;

revoke all on public.authorized_users from public, anon, authenticated;
grant select on public.authorized_users to authenticated;

create policy "authorized_users_select_self"
  on public.authorized_users
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

insert into public.authorized_users (user_id, email, created_at)
select user_id, email, created_at
from public.allowed_user
on conflict (user_id) do nothing;

create or replace function public.is_allowed_user()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.authorized_users
    where authorized_users.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_allowed_user() from public, anon, authenticated;
grant execute on function public.is_allowed_user() to authenticated;

alter policy "audit_log_select_allowed"
  on public.audit_log
  using ((select public.is_allowed_user()));

alter policy "audit_log_insert_allowed"
  on public.audit_log
  with check (
    (select public.is_allowed_user())
    and user_id = (select auth.uid())
  );
