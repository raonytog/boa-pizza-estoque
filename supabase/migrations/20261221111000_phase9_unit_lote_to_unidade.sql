-- Fase 9: Trocar a unidade de medida 'lote' por 'unidade' (contagem individual).
-- Preserva integralmente o conceito de lote de compra (stock_entries), validade por entrada
-- e consumo FEFO/FIFO em register_exit. Nenhuma quantidade é recalculada.

alter type public.product_unit rename value 'lote' to 'unidade';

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
    else 'unidade'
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
