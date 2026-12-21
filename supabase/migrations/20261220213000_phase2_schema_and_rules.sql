-- Fase 2: Schema completo de estoque, regras de negócio atômicas, views de alerta e auditoria

-- 1. Evoluir audit_log (criada na Fase 1) para o contrato final da Fase 2
alter table public.audit_log rename column entity_type to table_name;
alter table public.audit_log rename column entity_id to record_id;
alter table public.audit_log rename column details to new_data;
alter table public.audit_log alter column new_data drop not null;
alter table public.audit_log alter column new_data drop default;
alter table public.audit_log add column if not exists old_data jsonb;

-- 2. Função auxiliar de autorização (usada em RLS e RPCs)
create or replace function public.is_allowed_user()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.allowed_user
    where allowed_user.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_allowed_user() from public, anon, authenticated;
grant execute on function public.is_allowed_user() to authenticated;

-- 3. Enums de domínio
create type public.product_unit as enum ('kg', 'l', 'lote');
create type public.movement_reason as enum ('uso', 'vencimento_descarte', 'outro');

-- 4. Tabelas de negócio
create table if not exists public.app_settings (
  id boolean primary key default true check (id = true),
  expiry_alert_days integer not null default 7 check (expiry_alert_days >= 1 and expiry_alert_days <= 365),
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id, expiry_alert_days)
values (true, 7)
on conflict (id) do nothing;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 100),
  default_alert_threshold numeric(12,3) null check (default_alert_threshold is null or default_alert_threshold >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_categories_name_unique
  on public.categories (lower(trim(name)));

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  category_id uuid not null references public.categories(id) on delete restrict,
  unit public.product_unit not null,
  tracks_expiry boolean not null default false,
  alert_threshold numeric(12,3) null check (alert_threshold is null or alert_threshold >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_category_id
  on public.products (category_id);

create unique index if not exists idx_products_active_name_unique
  on public.products (lower(trim(name)))
  where active = true;

create table if not exists public.stock_entries (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  quantity_initial numeric(12,3) not null check (quantity_initial > 0),
  quantity_remaining numeric(12,3) not null check (quantity_remaining >= 0 and quantity_remaining <= quantity_initial),
  unit_cost numeric(12,4) not null check (unit_cost >= 0),
  total_cost numeric(12,2) not null check (total_cost >= 0),
  purchased_at timestamptz not null default now(),
  expires_at date null,
  note text null check (note is null or char_length(note) <= 500),
  voided_at timestamptz null,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists idx_stock_entries_fifo
  on public.stock_entries (product_id, expires_at asc nulls last, purchased_at asc, created_at asc, id asc)
  where voided_at is null and quantity_remaining > 0;

create index if not exists idx_stock_entries_expires_at
  on public.stock_entries (expires_at)
  where voided_at is null and quantity_remaining > 0 and expires_at is not null;

create index if not exists idx_stock_entries_purchased_at
  on public.stock_entries (purchased_at desc);

create index if not exists idx_stock_entries_created_by
  on public.stock_entries (created_by);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.stock_entries(id) on delete restrict,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity numeric(12,3) not null check ((reversed_of is null and quantity > 0) or (reversed_of is not null and quantity < 0)),
  reason public.movement_reason not null,
  unit_cost_snapshot numeric(12,4) not null check (unit_cost_snapshot >= 0),
  moved_at timestamptz not null default now(),
  note text null check (note is null or char_length(note) <= 500),
  reversed_of uuid null references public.stock_movements(id) on delete restrict,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists idx_stock_movements_product_moved
  on public.stock_movements (product_id, moved_at desc);

create index if not exists idx_stock_movements_entry_id
  on public.stock_movements (entry_id);

create unique index if not exists idx_stock_movements_reversed_of_unique
  on public.stock_movements (reversed_of)
  where reversed_of is not null;

create index if not exists idx_stock_movements_created_by
  on public.stock_movements (created_by);

-- 5. RLS e privilégios mínimos (restrito exclusivamente a allowed_user)
alter table public.app_settings enable row level security;
revoke all on public.app_settings from public, anon, authenticated;
grant select, update on public.app_settings to authenticated;

create policy "app_settings_select_allowed"
  on public.app_settings for select to authenticated
  using ((select public.is_allowed_user()));

create policy "app_settings_update_allowed"
  on public.app_settings for update to authenticated
  using ((select public.is_allowed_user()))
  with check ((select public.is_allowed_user()));

alter table public.categories enable row level security;
revoke all on public.categories from public, anon, authenticated;
grant select, insert, update on public.categories to authenticated;

create policy "categories_select_allowed"
  on public.categories for select to authenticated
  using ((select public.is_allowed_user()));

create policy "categories_insert_allowed"
  on public.categories for insert to authenticated
  with check ((select public.is_allowed_user()));

create policy "categories_update_allowed"
  on public.categories for update to authenticated
  using ((select public.is_allowed_user()))
  with check ((select public.is_allowed_user()));

alter table public.products enable row level security;
revoke all on public.products from public, anon, authenticated;
grant select, insert, update on public.products to authenticated;

create policy "products_select_allowed"
  on public.products for select to authenticated
  using ((select public.is_allowed_user()));

create policy "products_insert_allowed"
  on public.products for insert to authenticated
  with check ((select public.is_allowed_user()));

create policy "products_update_allowed"
  on public.products for update to authenticated
  using ((select public.is_allowed_user()))
  with check ((select public.is_allowed_user()));

alter table public.stock_entries enable row level security;
revoke all on public.stock_entries from public, anon, authenticated;
grant select, insert, update on public.stock_entries to authenticated;

create policy "stock_entries_select_allowed"
  on public.stock_entries for select to authenticated
  using ((select public.is_allowed_user()));

create policy "stock_entries_insert_allowed"
  on public.stock_entries for insert to authenticated
  with check ((select public.is_allowed_user()));

create policy "stock_entries_update_allowed"
  on public.stock_entries for update to authenticated
  using ((select public.is_allowed_user()))
  with check ((select public.is_allowed_user()));

alter table public.stock_movements enable row level security;
revoke all on public.stock_movements from public, anon, authenticated;
grant select, insert on public.stock_movements to authenticated;

create policy "stock_movements_select_allowed"
  on public.stock_movements for select to authenticated
  using ((select public.is_allowed_user()));

create policy "stock_movements_insert_allowed"
  on public.stock_movements for insert to authenticated
  with check ((select public.is_allowed_user()));

-- 6. Triggers de updated_at, validação e auditoria
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

create trigger trg_app_settings_updated_at
  before update on public.app_settings
  for each row execute function public.set_updated_at();

create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

create or replace function public.validate_stock_entry()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_tracks_expiry boolean;
begin
  select p.tracks_expiry
    into v_tracks_expiry
  from public.products p
  where p.id = new.product_id;

  if v_tracks_expiry is null then
    raise exception 'Produto não encontrado.';
  end if;

  if v_tracks_expiry and new.expires_at is null then
    raise exception 'Data de validade é obrigatória para este produto.';
  end if;

  if new.voided_at is not null and new.quantity_remaining <> 0 then
    raise exception 'Entrada cancelada deve ter saldo restante igual a zero.';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_stock_entry() from public, anon, authenticated;

create trigger trg_validate_stock_entry
  before insert or update on public.stock_entries
  for each row execute function public.validate_stock_entry();

create or replace function public.audit_trigger_fn()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_log (
    user_id,
    action,
    table_name,
    record_id,
    old_data,
    new_data
  )
  values (
    auth.uid(),
    tg_op,
    tg_table_name,
    case when tg_op = 'DELETE' then old.id::text else new.id::text end,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.audit_trigger_fn() from public, anon, authenticated;

create trigger trg_audit_app_settings
  after insert or update or delete on public.app_settings
  for each row execute function public.audit_trigger_fn();

create trigger trg_audit_categories
  after insert or update or delete on public.categories
  for each row execute function public.audit_trigger_fn();

create trigger trg_audit_products
  after insert or update or delete on public.products
  for each row execute function public.audit_trigger_fn();

create trigger trg_audit_stock_entries
  after insert or update or delete on public.stock_entries
  for each row execute function public.audit_trigger_fn();

create trigger trg_audit_stock_movements
  after insert or update or delete on public.stock_movements
  for each row execute function public.audit_trigger_fn();

-- 7. Funções de negócio atômicas (RPCs)
create or replace function public.register_exit(
  p_product_id uuid,
  p_quantity numeric,
  p_reason public.movement_reason,
  p_note text default null
)
returns setof public.stock_movements
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_product public.products%rowtype;
  v_entry public.stock_entries%rowtype;
  v_available numeric(12,3) := 0;
  v_remaining numeric(12,3);
  v_take numeric(12,3);
  v_unit_label text;
  v_movement public.stock_movements%rowtype;
begin
  if not (select public.is_allowed_user()) then
    raise exception 'Acesso não autorizado.';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'A quantidade da baixa deve ser maior que zero.';
  end if;

  if p_reason is null then
    raise exception 'Informe o motivo da baixa.';
  end if;

  select *
    into v_product
  from public.products
  where id = p_product_id
  for update;

  if not found then
    raise exception 'Produto não encontrado.';
  end if;

  if not v_product.active then
    raise exception 'Este produto está inativo e não pode receber baixas.';
  end if;

  v_unit_label := case v_product.unit
    when 'kg' then 'kg'
    when 'l' then 'L'
    else 'lote'
  end;

  -- Trava os lotes elegíveis em ordem de menor validade (depois mais antigo)
  perform 1
  from public.stock_entries se
  where se.product_id = p_product_id
    and se.voided_at is null
    and se.quantity_remaining > 0
  order by se.expires_at asc nulls last, se.purchased_at asc, se.created_at asc, se.id asc
  for update;

  select coalesce(sum(se.quantity_remaining), 0)::numeric(12,3)
    into v_available
  from public.stock_entries se
  where se.product_id = p_product_id
    and se.voided_at is null
    and se.quantity_remaining > 0;

  if v_available < p_quantity then
    raise exception 'Só há % % em estoque.', trim_scale(v_available), v_unit_label;
  end if;

  v_remaining := p_quantity;

  for v_entry in
    select *
    from public.stock_entries se
    where se.product_id = p_product_id
      and se.voided_at is null
      and se.quantity_remaining > 0
    order by se.expires_at asc nulls last, se.purchased_at asc, se.created_at asc, se.id asc
  loop
    exit when v_remaining <= 0;

    v_take := least(v_remaining, v_entry.quantity_remaining);

    update public.stock_entries
    set quantity_remaining = quantity_remaining - v_take
    where id = v_entry.id;

    insert into public.stock_movements (
      entry_id,
      product_id,
      quantity,
      reason,
      unit_cost_snapshot,
      moved_at,
      note,
      created_by
    )
    values (
      v_entry.id,
      p_product_id,
      v_take,
      p_reason,
      v_entry.unit_cost,
      now(),
      nullif(trim(coalesce(p_note, '')), ''),
      auth.uid()
    )
    returning * into v_movement;

    return next v_movement;

    v_remaining := v_remaining - v_take;
  end loop;

  return;
end;
$$;

revoke all on function public.register_exit(uuid, numeric, public.movement_reason, text) from public, anon, authenticated;
grant execute on function public.register_exit(uuid, numeric, public.movement_reason, text) to authenticated;

create or replace function public.reverse_movement(
  p_movement_id uuid,
  p_note text default null
)
returns public.stock_movements
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_orig public.stock_movements%rowtype;
  v_entry public.stock_entries%rowtype;
  v_reversal public.stock_movements%rowtype;
begin
  if not (select public.is_allowed_user()) then
    raise exception 'Acesso não autorizado.';
  end if;

  select *
    into v_orig
  from public.stock_movements
  where id = p_movement_id
  for update;

  if not found then
    raise exception 'Movimentação não encontrada.';
  end if;

  if v_orig.reversed_of is not null then
    raise exception 'Não é possível estornar um estorno.';
  end if;

  if exists (
    select 1
    from public.stock_movements m
    where m.reversed_of = p_movement_id
  ) then
    raise exception 'Esta movimentação já foi estornada.';
  end if;

  select *
    into v_entry
  from public.stock_entries
  where id = v_orig.entry_id
  for update;

  if not found then
    raise exception 'Lote de entrada não encontrado.';
  end if;

  if v_entry.voided_at is not null then
    raise exception 'Não é possível estornar movimentação de uma entrada cancelada.';
  end if;

  if v_entry.quantity_remaining + v_orig.quantity > v_entry.quantity_initial then
    raise exception 'O estorno ultrapassaria a quantidade inicial do lote.';
  end if;

  update public.stock_entries
  set quantity_remaining = quantity_remaining + v_orig.quantity
  where id = v_entry.id;

  insert into public.stock_movements (
    entry_id,
    product_id,
    quantity,
    reason,
    unit_cost_snapshot,
    moved_at,
    note,
    reversed_of,
    created_by
  )
  values (
    v_orig.entry_id,
    v_orig.product_id,
    -v_orig.quantity,
    v_orig.reason,
    v_orig.unit_cost_snapshot,
    now(),
    coalesce(nullif(trim(coalesce(p_note, '')), ''), 'Estorno da movimentação'),
    v_orig.id,
    auth.uid()
  )
  returning * into v_reversal;

  return v_reversal;
end;
$$;

revoke all on function public.reverse_movement(uuid, text) from public, anon, authenticated;
grant execute on function public.reverse_movement(uuid, text) to authenticated;

create or replace function public.void_entry(
  p_entry_id uuid,
  p_note text default null
)
returns public.stock_entries
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_entry public.stock_entries%rowtype;
  v_has_active_movements boolean;
  v_clean_note text;
begin
  if not (select public.is_allowed_user()) then
    raise exception 'Acesso não autorizado.';
  end if;

  select *
    into v_entry
  from public.stock_entries
  where id = p_entry_id
  for update;

  if not found then
    raise exception 'Entrada de estoque não encontrada.';
  end if;

  if v_entry.voided_at is not null then
    raise exception 'Esta entrada já está cancelada.';
  end if;

  select exists (
    select 1
    from public.stock_movements m
    where m.entry_id = p_entry_id
      and m.reversed_of is null
      and not exists (
        select 1
        from public.stock_movements r
        where r.reversed_of = m.id
      )
  )
    into v_has_active_movements;

  if v_entry.quantity_remaining <> v_entry.quantity_initial or v_has_active_movements then
    raise exception 'Não é possível cancelar esta entrada porque o lote já foi consumido.';
  end if;

  v_clean_note := nullif(trim(coalesce(p_note, '')), '');

  update public.stock_entries
  set voided_at = now(),
      quantity_remaining = 0,
      note = case
        when v_clean_note is null then note
        when note is null or trim(note) = '' then 'Cancelada: ' || v_clean_note
        else left(note || ' | Cancelada: ' || v_clean_note, 500)
      end
  where id = p_entry_id
  returning * into v_entry;

  return v_entry;
end;
$$;

revoke all on function public.void_entry(uuid, text) from public, anon, authenticated;
grant execute on function public.void_entry(uuid, text) to authenticated;

-- 8. Views de consulta (security_invoker = true para respeitar RLS)
create or replace view public.v_product_stock
with (security_invoker = true) as
select
  p.id as product_id,
  p.name as product_name,
  p.category_id,
  c.name as category_name,
  p.unit,
  p.tracks_expiry,
  p.active,
  coalesce(sum(se.quantity_remaining), 0)::numeric(12,3) as total_quantity,
  round(coalesce(sum(se.quantity_remaining * se.unit_cost), 0), 2)::numeric(12,2) as total_value,
  case
    when coalesce(sum(se.quantity_remaining), 0) > 0
      then round(sum(se.quantity_remaining * se.unit_cost) / sum(se.quantity_remaining), 4)::numeric(12,4)
    else 0::numeric(12,4)
  end as weighted_avg_unit_cost,
  coalesce(p.alert_threshold, c.default_alert_threshold) as effective_alert_threshold,
  (
    coalesce(p.alert_threshold, c.default_alert_threshold) is not null
    and coalesce(sum(se.quantity_remaining), 0) < coalesce(p.alert_threshold, c.default_alert_threshold)
  ) as is_low_stock,
  min(se.expires_at) as next_expiry_date
from public.products p
join public.categories c on c.id = p.category_id
left join public.stock_entries se
  on se.product_id = p.id
 and se.voided_at is null
 and se.quantity_remaining > 0
group by p.id, p.name, p.category_id, c.name, p.unit, p.tracks_expiry, p.active, p.alert_threshold, c.default_alert_threshold;

revoke all on public.v_product_stock from public, anon, authenticated;
grant select on public.v_product_stock to authenticated;

create or replace view public.v_low_stock_alerts
with (security_invoker = true) as
select *
from public.v_product_stock
where active = true
  and is_low_stock = true;

revoke all on public.v_low_stock_alerts from public, anon, authenticated;
grant select on public.v_low_stock_alerts to authenticated;

create or replace view public.v_expiring_batches
with (security_invoker = true) as
select
  se.id as entry_id,
  se.product_id,
  p.name as product_name,
  c.name as category_name,
  p.unit,
  se.quantity_initial,
  se.quantity_remaining,
  se.unit_cost,
  round(se.quantity_remaining * se.unit_cost, 2)::numeric(12,2) as remaining_value,
  se.purchased_at,
  se.expires_at,
  (se.expires_at - (now() at time zone 'America/Sao_Paulo')::date) as days_until_expiry,
  case
    when se.expires_at < (now() at time zone 'America/Sao_Paulo')::date then 'vencido'
    else 'vencendo'
  end as status
from public.stock_entries se
join public.products p on p.id = se.product_id
join public.categories c on c.id = p.category_id
cross join public.app_settings s
where se.voided_at is null
  and se.quantity_remaining > 0
  and se.expires_at is not null
  and se.expires_at <= ((now() at time zone 'America/Sao_Paulo')::date + s.expiry_alert_days)
order by se.expires_at asc, se.purchased_at asc;

revoke all on public.v_expiring_batches from public, anon, authenticated;
grant select on public.v_expiring_batches to authenticated;
