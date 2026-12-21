-- Correção da Fase 2: reverse_movement sem FOR UPDATE em stock_movements (imutável) e índice FK em audit_log.user_id

create index if not exists idx_audit_log_user_id
  on public.audit_log (user_id);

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
  where id = p_movement_id;

  if not found then
    raise exception 'Movimentação não encontrada.';
  end if;

  if v_orig.reversed_of is not null then
    raise exception 'Não é possível estornar um estorno.';
  end if;

  -- Trava o lote pai para serializar estornos/baixas/cancelamentos concorrentes no mesmo lote
  select *
    into v_entry
  from public.stock_entries
  where id = v_orig.entry_id
  for update;

  if not found then
    raise exception 'Lote de entrada não encontrado.';
  end if;

  if exists (
    select 1
    from public.stock_movements m
    where m.reversed_of = p_movement_id
  ) then
    raise exception 'Esta movimentação já foi estornada.';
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
