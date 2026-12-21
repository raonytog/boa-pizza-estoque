-- Fase 1: Tabela do administrador único (allowed_user) e trilha de auditoria imutável (audit_log)

create table if not exists public.allowed_user (
  id boolean primary key default true check (id = true),
  user_id uuid not null unique references auth.users(id) on delete restrict,
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table public.allowed_user enable row level security;

revoke all on public.allowed_user from public, anon, authenticated;
grant select on public.allowed_user to authenticated;

drop policy if exists "allowed_user_select_self" on public.allowed_user;
create policy "allowed_user_select_self"
  on public.allowed_user
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id),
  action text not null check (char_length(trim(action)) > 0),
  entity_type text not null check (char_length(trim(entity_type)) > 0),
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_log_created_at
  on public.audit_log (created_at desc);

create index if not exists idx_audit_log_entity
  on public.audit_log (entity_type, entity_id);

alter table public.audit_log enable row level security;

revoke all on public.audit_log from public, anon, authenticated;
grant select, insert on public.audit_log to authenticated;

drop policy if exists "audit_log_select_allowed" on public.audit_log;
create policy "audit_log_select_allowed"
  on public.audit_log
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.allowed_user
      where allowed_user.user_id = (select auth.uid())
    )
  );

drop policy if exists "audit_log_insert_allowed" on public.audit_log;
create policy "audit_log_insert_allowed"
  on public.audit_log
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.allowed_user
      where allowed_user.user_id = (select auth.uid())
    )
    and user_id = (select auth.uid())
  );

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is immutable';
end;
$$;

revoke all on function public.prevent_audit_log_mutation() from public, anon, authenticated;

drop trigger if exists trg_audit_log_immutable on public.audit_log;
create trigger trg_audit_log_immutable
  before update or delete on public.audit_log
  for each row
  execute function public.prevent_audit_log_mutation();
