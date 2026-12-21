-- Fase 5: Função SQL get_cost_balance para balancete e relatórios sob demanda

create or replace function public.get_cost_balance(
  p_start_date date,
  p_end_date date
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_start_ts timestamptz;
  v_end_excl_ts timestamptz;
  v_opening_entries numeric(14,2) := 0;
  v_opening_movements numeric(14,2) := 0;
  v_opening_balance numeric(14,2) := 0;
  v_purchases numeric(14,2) := 0;
  v_consumption numeric(14,2) := 0;
  v_losses numeric(14,2) := 0;
  v_closing_entries numeric(14,2) := 0;
  v_closing_movements numeric(14,2) := 0;
  v_closing_balance numeric(14,2) := 0;
  v_daily jsonb := '[]'::jsonb;
  v_by_category jsonb := '[]'::jsonb;
  v_by_product jsonb := '[]'::jsonb;
begin
  if not (select public.is_allowed_user()) then
    raise exception 'Acesso não autorizado.';
  end if;

  if p_start_date is null or p_end_date is null or p_start_date > p_end_date then
    raise exception 'A data inicial deve ser menor ou igual à data final.';
  end if;

  v_start_ts := (p_start_date::timestamp at time zone 'America/Sao_Paulo');
  v_end_excl_ts := ((p_end_date + 1)::timestamp at time zone 'America/Sao_Paulo');

  -- Totais acumulados antes do início do período
  select coalesce(sum(se.total_cost), 0)::numeric(14,2)
    into v_opening_entries
  from public.stock_entries se
  where se.voided_at is null
    and se.purchased_at < v_start_ts;

  select coalesce(sum(round(sm.quantity * sm.unit_cost_snapshot, 2)), 0)::numeric(14,2)
    into v_opening_movements
  from public.stock_movements sm
  join public.stock_entries se on se.id = sm.entry_id
  where se.voided_at is null
    and sm.moved_at < v_start_ts;

  v_opening_balance := v_opening_entries - v_opening_movements;

  -- Movimentação dentro do período
  select coalesce(sum(se.total_cost), 0)::numeric(14,2)
    into v_purchases
  from public.stock_entries se
  where se.voided_at is null
    and se.purchased_at >= v_start_ts
    and se.purchased_at < v_end_excl_ts;

  select coalesce(sum(round(sm.quantity * sm.unit_cost_snapshot, 2)), 0)::numeric(14,2)
    into v_consumption
  from public.stock_movements sm
  join public.stock_entries se on se.id = sm.entry_id
  where se.voided_at is null
    and sm.moved_at >= v_start_ts
    and sm.moved_at < v_end_excl_ts
    and sm.reason = 'uso';

  select coalesce(sum(round(sm.quantity * sm.unit_cost_snapshot, 2)), 0)::numeric(14,2)
    into v_losses
  from public.stock_movements sm
  join public.stock_entries se on se.id = sm.entry_id
  where se.voided_at is null
    and sm.moved_at >= v_start_ts
    and sm.moved_at < v_end_excl_ts
    and sm.reason in ('vencimento_descarte', 'outro');

  -- Totais acumulados até o final do período (inclusive)
  select coalesce(sum(se.total_cost), 0)::numeric(14,2)
    into v_closing_entries
  from public.stock_entries se
  where se.voided_at is null
    and se.purchased_at < v_end_excl_ts;

  select coalesce(sum(round(sm.quantity * sm.unit_cost_snapshot, 2)), 0)::numeric(14,2)
    into v_closing_movements
  from public.stock_movements sm
  join public.stock_entries se on se.id = sm.entry_id
  where se.voided_at is null
    and sm.moved_at < v_end_excl_ts;

  v_closing_balance := v_closing_entries - v_closing_movements;

  -- Série diária (compras x consumo x perdas)
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'date', d.day::text,
        'purchases', coalesce(ep.purchases, 0)::numeric(14,2),
        'consumption', coalesce(mp.consumption, 0)::numeric(14,2),
        'losses', coalesce(mp.losses, 0)::numeric(14,2)
      )
      order by d.day asc
    ),
    '[]'::jsonb
  )
    into v_daily
  from generate_series(p_start_date, p_end_date, interval '1 day') as g(day_ts)
  cross join lateral (select g.day_ts::date as day) d
  left join (
    select
      (se.purchased_at at time zone 'America/Sao_Paulo')::date as day,
      sum(se.total_cost)::numeric(14,2) as purchases
    from public.stock_entries se
    where se.voided_at is null
      and se.purchased_at >= v_start_ts
      and se.purchased_at < v_end_excl_ts
    group by 1
  ) ep on ep.day = d.day
  left join (
    select
      (sm.moved_at at time zone 'America/Sao_Paulo')::date as day,
      sum(
        case when sm.reason = 'uso' then round(sm.quantity * sm.unit_cost_snapshot, 2) else 0 end
      )::numeric(14,2) as consumption,
      sum(
        case when sm.reason in ('vencimento_descarte', 'outro') then round(sm.quantity * sm.unit_cost_snapshot, 2) else 0 end
      )::numeric(14,2) as losses
    from public.stock_movements sm
    join public.stock_entries se on se.id = sm.entry_id
    where se.voided_at is null
      and sm.moved_at >= v_start_ts
      and sm.moved_at < v_end_excl_ts
    group by 1
  ) mp on mp.day = d.day;

  -- Quebra por categoria no período
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'category_id', cat.category_id,
        'category_name', cat.category_name,
        'purchases', cat.purchases,
        'consumption', cat.consumption,
        'losses', cat.losses
      )
      order by cat.consumption desc, cat.category_name asc
    ),
    '[]'::jsonb
  )
    into v_by_category
  from (
    select
      c.id as category_id,
      c.name as category_name,
      coalesce(sum(pe.purchases), 0)::numeric(14,2) as purchases,
      coalesce(sum(pm.consumption), 0)::numeric(14,2) as consumption,
      coalesce(sum(pm.losses), 0)::numeric(14,2) as losses
    from public.categories c
    join public.products p on p.category_id = c.id
    left join (
      select se.product_id, sum(se.total_cost)::numeric(14,2) as purchases
      from public.stock_entries se
      where se.voided_at is null
        and se.purchased_at >= v_start_ts
        and se.purchased_at < v_end_excl_ts
      group by se.product_id
    ) pe on pe.product_id = p.id
    left join (
      select
        sm.product_id,
        sum(
          case when sm.reason = 'uso' then round(sm.quantity * sm.unit_cost_snapshot, 2) else 0 end
        )::numeric(14,2) as consumption,
        sum(
          case when sm.reason in ('vencimento_descarte', 'outro') then round(sm.quantity * sm.unit_cost_snapshot, 2) else 0 end
        )::numeric(14,2) as losses
      from public.stock_movements sm
      join public.stock_entries se on se.id = sm.entry_id
      where se.voided_at is null
        and sm.moved_at >= v_start_ts
        and sm.moved_at < v_end_excl_ts
      group by sm.product_id
    ) pm on pm.product_id = p.id
    group by c.id, c.name
    having coalesce(sum(pe.purchases), 0) <> 0
        or coalesce(sum(pm.consumption), 0) <> 0
        or coalesce(sum(pm.losses), 0) <> 0
  ) cat;

  -- Quebra por produto (entradas, saídas, saldo final na data e % consumido)
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'product_id', prod.product_id,
        'product_name', prod.product_name,
        'category_id', prod.category_id,
        'category_name', prod.category_name,
        'unit', prod.unit,
        'quantity_purchased', prod.quantity_purchased,
        'value_purchased', prod.value_purchased,
        'quantity_consumed', prod.quantity_consumed,
        'value_consumed', prod.value_consumed,
        'quantity_losses', prod.quantity_losses,
        'value_losses', prod.value_losses,
        'closing_quantity', prod.closing_quantity,
        'closing_value', prod.closing_value,
        'consumed_percent', case
          when prod.quantity_purchased > 0
            then round((prod.quantity_consumed / prod.quantity_purchased) * 100, 1)
          else null
        end
      )
      order by prod.value_consumed desc, prod.product_name asc
    ),
    '[]'::jsonb
  )
    into v_by_product
  from (
    select
      p.id as product_id,
      p.name as product_name,
      c.id as category_id,
      c.name as category_name,
      p.unit,
      coalesce(pe.qty, 0)::numeric(14,3) as quantity_purchased,
      coalesce(pe.val, 0)::numeric(14,2) as value_purchased,
      coalesce(pm.qty_uso, 0)::numeric(14,3) as quantity_consumed,
      coalesce(pm.val_uso, 0)::numeric(14,2) as value_consumed,
      coalesce(pm.qty_loss, 0)::numeric(14,3) as quantity_losses,
      coalesce(pm.val_loss, 0)::numeric(14,2) as value_losses,
      (coalesce(ce.qty, 0) - coalesce(cm.qty, 0))::numeric(14,3) as closing_quantity,
      (coalesce(ce.val, 0) - coalesce(cm.val, 0))::numeric(14,2) as closing_value
    from public.products p
    join public.categories c on c.id = p.category_id
    left join (
      select
        se.product_id,
        sum(se.quantity_initial)::numeric(14,3) as qty,
        sum(se.total_cost)::numeric(14,2) as val
      from public.stock_entries se
      where se.voided_at is null
        and se.purchased_at >= v_start_ts
        and se.purchased_at < v_end_excl_ts
      group by se.product_id
    ) pe on pe.product_id = p.id
    left join (
      select
        sm.product_id,
        sum(case when sm.reason = 'uso' then sm.quantity else 0 end)::numeric(14,3) as qty_uso,
        sum(
          case when sm.reason = 'uso' then round(sm.quantity * sm.unit_cost_snapshot, 2) else 0 end
        )::numeric(14,2) as val_uso,
        sum(
          case when sm.reason in ('vencimento_descarte', 'outro') then sm.quantity else 0 end
        )::numeric(14,3) as qty_loss,
        sum(
          case when sm.reason in ('vencimento_descarte', 'outro') then round(sm.quantity * sm.unit_cost_snapshot, 2) else 0 end
        )::numeric(14,2) as val_loss
      from public.stock_movements sm
      join public.stock_entries se on se.id = sm.entry_id
      where se.voided_at is null
        and sm.moved_at >= v_start_ts
        and sm.moved_at < v_end_excl_ts
      group by sm.product_id
    ) pm on pm.product_id = p.id
    left join (
      select
        se.product_id,
        sum(se.quantity_initial)::numeric(14,3) as qty,
        sum(se.total_cost)::numeric(14,2) as val
      from public.stock_entries se
      where se.voided_at is null
        and se.purchased_at < v_end_excl_ts
      group by se.product_id
    ) ce on ce.product_id = p.id
    left join (
      select
        sm.product_id,
        sum(sm.quantity)::numeric(14,3) as qty,
        sum(round(sm.quantity * sm.unit_cost_snapshot, 2))::numeric(14,2) as val
      from public.stock_movements sm
      join public.stock_entries se on se.id = sm.entry_id
      where se.voided_at is null
        and sm.moved_at < v_end_excl_ts
      group by sm.product_id
    ) cm on cm.product_id = p.id
    where coalesce(pe.qty, 0) <> 0
       or coalesce(pm.qty_uso, 0) <> 0
       or coalesce(pm.qty_loss, 0) <> 0
       or (coalesce(ce.qty, 0) - coalesce(cm.qty, 0)) <> 0
  ) prod;

  return jsonb_build_object(
    'period', jsonb_build_object(
      'start_date', p_start_date::text,
      'end_date', p_end_date::text
    ),
    'summary', jsonb_build_object(
      'opening_balance', v_opening_balance,
      'purchases', v_purchases,
      'consumption', v_consumption,
      'losses', v_losses,
      'closing_balance', v_closing_balance
    ),
    'daily', v_daily,
    'by_category', v_by_category,
    'by_product', v_by_product
  );
end;
$$;

revoke all on function public.get_cost_balance(date, date) from public, anon, authenticated;
grant execute on function public.get_cost_balance(date, date) to authenticated;
