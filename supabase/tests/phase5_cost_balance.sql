-- Teste SQL da Fase 5: identidade exata do balancete de custos em R$
-- Garante: Saldo inicial + Compras - Consumo - Perdas = Saldo final

begin;

do $$
declare
  v_admin_id uuid;
  v_intruder_id uuid := '00000000-0000-4000-8000-000000000099';
  v_cat_id uuid;
  v_prod_id uuid;
  v_entry_before uuid;
  v_entry_in uuid;
  v_entry_voided uuid;
  v_mov_rev_id uuid;
  v_report jsonb;
  v_empty jsonb;
  v_opening numeric(14,2);
  v_purchases numeric(14,2);
  v_consumption numeric(14,2);
  v_losses numeric(14,2);
  v_closing numeric(14,2);
begin
  select user_id into v_admin_id from public.allowed_user limit 1;
  if v_admin_id is null then
    raise exception 'FAIL: Nenhum usuário em allowed_user.';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id::text, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  perform set_config('role', 'authenticated', true);

  insert into public.categories (name) values ('TesteBalanceteCat') returning id into v_cat_id;
  insert into public.products (name, category_id, unit, tracks_expiry)
  values ('TesteBalanceteProd', v_cat_id, 'kg', false)
  returning id into v_prod_id;

  -- Usa uma janela isolada em 2030-06-01..2030-06-07? Melhor: janela em 2020-01-10..2020-01-15 para não colidir com dados do dev!
  -- Entrada antes do período (2020-01-05): 10 kg @ R$ 20 = R$ 200,00
  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at)
  values (v_prod_id, 10.000, 10.000, 20.0000, 200.00, '2020-01-05T12:00:00-03:00')
  returning id into v_entry_before;

  -- Baixa antes do período (2020-01-06): 2 kg uso @ R$ 20 = R$ 40,00 (opening esperado = R$ 160,00)
  insert into public.stock_movements (entry_id, product_id, quantity, reason, unit_cost_snapshot, moved_at)
  values (v_entry_before, v_prod_id, 2.000, 'uso', 20.0000, '2020-01-06T12:00:00-03:00');

  -- Entrada no período (2020-01-11): 5 kg @ R$ 30 = R$ 150,00
  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at)
  values (v_prod_id, 5.000, 5.000, 30.0000, 150.00, '2020-01-11T12:00:00-03:00')
  returning id into v_entry_in;

  -- Entrada anulada no período (deve ser IGNORADA)
  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at)
  values (v_prod_id, 4.000, 4.000, 50.0000, 200.00, '2020-01-12T12:00:00-03:00')
  returning id into v_entry_voided;
  perform public.void_entry(v_entry_voided, 'teste anulada');

  -- Consumo no período (2020-01-12): 3 kg uso @ R$ 20 = R$ 60,00
  insert into public.stock_movements (entry_id, product_id, quantity, reason, unit_cost_snapshot, moved_at)
  values (v_entry_before, v_prod_id, 3.000, 'uso', 20.0000, '2020-01-12T12:00:00-03:00');

  -- Perdas no período (2020-01-13): 1 kg vencimento_descarte @ R$ 30 = R$ 30,00 + 0.5 kg outro @ R$ 30 = R$ 15,00 (total perdas = R$ 45,00)
  insert into public.stock_movements (entry_id, product_id, quantity, reason, unit_cost_snapshot, moved_at)
  values (v_entry_in, v_prod_id, 1.000, 'vencimento_descarte', 30.0000, '2020-01-13T12:00:00-03:00');

  insert into public.stock_movements (entry_id, product_id, quantity, reason, unit_cost_snapshot, moved_at)
  values (v_entry_in, v_prod_id, 0.500, 'outro', 30.0000, '2020-01-13T15:00:00-03:00');

  -- Baixa e estorno no período (efeito líquido = 0)
  insert into public.stock_movements (entry_id, product_id, quantity, reason, unit_cost_snapshot, moved_at)
  values (v_entry_in, v_prod_id, 1.000, 'uso', 30.0000, '2020-01-14T10:00:00-03:00')
  returning id into v_mov_rev_id;

  insert into public.stock_movements (entry_id, product_id, quantity, reason, unit_cost_snapshot, moved_at, reversed_of)
  values (v_entry_in, v_prod_id, -1.000, 'uso', 30.0000, '2020-01-14T11:00:00-03:00', v_mov_rev_id);

  v_report := public.get_cost_balance('2020-01-10', '2020-01-15');

  v_opening := (v_report->'summary'->>'opening_balance')::numeric;
  v_purchases := (v_report->'summary'->>'purchases')::numeric;
  v_consumption := (v_report->'summary'->>'consumption')::numeric;
  v_losses := (v_report->'summary'->>'losses')::numeric;
  v_closing := (v_report->'summary'->>'closing_balance')::numeric;

  if v_opening <> 160.00 or v_purchases <> 150.00 or v_consumption <> 60.00 or v_losses <> 45.00 or v_closing <> 205.00 then
    raise exception 'FAIL: Valores incorretos. open=%, pur=%, con=%, loss=%, close=%',
      v_opening, v_purchases, v_consumption, v_losses, v_closing;
  end if;

  if (v_opening + v_purchases - v_consumption - v_losses) <> v_closing then
    raise exception 'FAIL: Identidade contábil violada!';
  end if;

  -- Período vazio (antes de qualquer entrada)
  v_empty := public.get_cost_balance('2019-01-01', '2019-01-03');
  if (v_empty->'summary'->>'closing_balance')::numeric <> 0.00
     or jsonb_array_length(v_empty->'by_product') <> 0
     or jsonb_array_length(v_empty->'daily') <> 3 then
    raise exception 'FAIL: Período vazio tratado incorretamente: %', v_empty;
  end if;

  -- Usuário não autorizado bloqueado
  perform set_config('request.jwt.claims', json_build_object('sub', v_intruder_id::text, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_intruder_id::text, true);

  begin
    perform public.get_cost_balance('2020-01-10', '2020-01-15');
    raise exception 'FAIL: Intruso não deveria executar get_cost_balance.';
  exception when others then
    if sqlerrm <> 'Acesso não autorizado.' then
      raise exception 'FAIL: Erro inesperado para intruso: %', sqlerrm;
    end if;
  end;
end $$;

select 'PASS: Identidade do balancete e segurança da Fase 5 validadas!' as result;

rollback;
