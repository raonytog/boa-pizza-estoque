-- Testes SQL de aceitação da Fase 2 (executados em transação com ROLLBACK ao final).
-- Cobre:
--   1. Estoque negativo bloqueado (CHECK e register_exit com erro claro em pt-BR)
--   2. Validade obrigatória quando products.tracks_expiry = true
--   3. Consumo FEFO (menor validade) e depois FIFO (mais antigo), 1 movimento por lote e unit_cost_snapshot exato
--   4. void_entry bloqueado em lote consumido, reverse_movement restaura saldo e bloqueia duplo estorno
--   5. Views: v_product_stock, v_low_stock_alerts e v_expiring_batches
--   6. Triggers de auditoria e imutabilidade de audit_log
--   7. RLS bloqueando usuário anônimo e usuário autenticado fora de allowed_user

begin;

do $$
declare
  v_admin_id uuid;
  v_intruder_id uuid := '00000000-0000-4000-8000-000000000099';
  v_cat_with_threshold uuid;
  v_cat_no_threshold uuid;
  v_prod_expiry uuid;
  v_prod_no_alert uuid;
  v_prod_cat_alert uuid;
  v_entry_old_later uuid;
  v_entry_new_sooner uuid;
  v_entry_expired uuid;
  v_entry_unconsumed uuid;
  v_movements_count integer;
  v_first_mov record;
  v_second_mov record;
  v_rev record;
  v_stock record;
  v_audit_before bigint;
  v_audit_after bigint;
  v_row_count integer;
  v_err text;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  select user_id into v_admin_id from public.allowed_user limit 1;
  if v_admin_id is null then
    raise exception 'FAIL: Nenhum usuário em allowed_user para executar os testes.';
  end if;

  select count(*) into v_audit_before from public.audit_log;

  -- Simula sessão JWT do administrador permitido
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id::text, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  perform set_config('role', 'authenticated', true);

  -- Cria categorias e produtos de teste
  insert into public.categories (name, default_alert_threshold)
  values ('TesteCatComLimite', 8.000)
  returning id into v_cat_with_threshold;

  insert into public.categories (name, default_alert_threshold)
  values ('TesteCatSemLimite', null)
  returning id into v_cat_no_threshold;

  insert into public.products (name, category_id, unit, tracks_expiry, alert_threshold)
  values ('Teste Queijo FEFO', v_cat_with_threshold, 'kg', true, 12.000)
  returning id into v_prod_expiry;

  insert into public.products (name, category_id, unit, tracks_expiry, alert_threshold)
  values ('Teste Herda Categoria', v_cat_with_threshold, 'kg', false, null)
  returning id into v_prod_cat_alert;

  insert into public.products (name, category_id, unit, tracks_expiry, alert_threshold)
  values ('Teste Sem Alerta', v_cat_no_threshold, 'lote', false, null)
  returning id into v_prod_no_alert;

  -- Teste 1: validade obrigatória quando tracks_expiry = true
  begin
    insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, expires_at)
    values (v_prod_expiry, 5, 5, 30.0000, 150.00, null);
    raise exception 'FAIL: Deveria exigir expires_at quando tracks_expiry = true.';
  exception when others then
    if sqlerrm not like '%Data de validade é obrigatória%' then
      raise exception 'FAIL: Mensagem inesperada para validade obrigatória: %', sqlerrm;
    end if;
  end;

  -- Teste 2: CHECK bloqueando quantity_remaining < 0
  begin
    insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, expires_at)
    values (v_prod_expiry, 5, -1, 30.0000, 150.00, v_today + 30);
    raise exception 'FAIL: Deveria bloquear quantity_remaining negativo.';
  exception when check_violation then
    null;
  end;

  -- Cria 3 lotes: um vencido (1 kg), um vencendo em 3 dias (4 kg, R$ 40/kg), um vencendo em 20 dias (6 kg, R$ 30/kg)
  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at)
  values (v_prod_expiry, 1.000, 1.000, 20.0000, 20.00, now() - interval '15 days', v_today - 2)
  returning id into v_entry_expired;

  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at)
  values (v_prod_expiry, 6.000, 6.000, 30.0000, 180.00, now() - interval '10 days', v_today + 20)
  returning id into v_entry_old_later;

  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at)
  values (v_prod_expiry, 4.000, 4.000, 40.0000, 160.00, now() - interval '1 day', v_today + 3)
  returning id into v_entry_new_sooner;

  -- Verifica views de validade (vencido + vencendo em 7 dias)
  select count(*) into v_row_count
  from public.v_expiring_batches
  where product_id = v_prod_expiry and status = 'vencido';
  if v_row_count <> 1 then
    raise exception 'FAIL: Esperado 1 lote vencido, obteve %', v_row_count;
  end if;

  select count(*) into v_row_count
  from public.v_expiring_batches
  where product_id = v_prod_expiry and status = 'vencendo';
  if v_row_count <> 1 then
    raise exception 'FAIL: Esperado 1 lote vencendo em 7 dias, obteve %', v_row_count;
  end if;

  -- Verifica view de estoque atual e alerta baixo (11 kg < 12 kg)
  select * into v_stock from public.v_product_stock where product_id = v_prod_expiry;
  if v_stock.total_quantity <> 11.000 or v_stock.total_value <> 360.00 or not v_stock.is_low_stock then
    raise exception 'FAIL: v_product_stock incorreta: qty=%, val=%, low=%', v_stock.total_quantity, v_stock.total_value, v_stock.is_low_stock;
  end if;

  -- Produto sem limite próprio herda da categoria (0 < 8 -> alerta)
  select * into v_stock from public.v_low_stock_alerts where product_id = v_prod_cat_alert;
  if not found or v_stock.effective_alert_threshold <> 8.000 then
    raise exception 'FAIL: Produto deveria herdar limite da categoria.';
  end if;

  -- Produto sem limite e categoria sem limite -> não alerta
  select count(*) into v_row_count from public.v_low_stock_alerts where product_id = v_prod_no_alert;
  if v_row_count <> 0 then
    raise exception 'FAIL: Produto sem limite (nem categoria) não deveria alertar.';
  end if;

  -- Teste 3: register_exit além do estoque retorna erro claro em pt-BR
  begin
    perform * from public.register_exit(v_prod_expiry, 20.000, 'uso', 'excesso');
    raise exception 'FAIL: Deveria recusar baixa maior que o estoque.';
  exception when others then
    v_err := sqlerrm;
    if v_err <> 'Só há 11 kg em estoque.' then
      raise exception 'FAIL: Mensagem de falta de estoque inesperada: %', v_err;
    end if;
  end;

  -- Teste 4: baixa FEFO de 3 kg consome vencido (1 kg @ R$20) + vencendo em 3 dias (2 kg @ R$40), sem tocar no de 20 dias
  create temp table tmp_movs on commit drop as
  select * from public.register_exit(v_prod_expiry, 3.000, 'uso', 'consumo teste');

  select count(*) into v_movements_count from tmp_movs;
  if v_movements_count <> 2 then
    raise exception 'FAIL: Esperados 2 movimentos (1 por lote), obteve %', v_movements_count;
  end if;

  select * into v_first_mov from tmp_movs where entry_id = v_entry_expired;
  if not found or v_first_mov.quantity <> 1.000 or v_first_mov.unit_cost_snapshot <> 20.0000 then
    raise exception 'FAIL: Primeiro lote consumido deveria ser o vencido (1 kg @ 20).';
  end if;

  select * into v_second_mov from tmp_movs where entry_id = v_entry_new_sooner;
  if not found or v_second_mov.quantity <> 2.000 or v_second_mov.unit_cost_snapshot <> 40.0000 then
    raise exception 'FAIL: Segundo lote consumido deveria ser o de menor validade (2 kg @ 40).';
  end if;

  -- Teste 5: void_entry bloqueado em lote consumido
  begin
    perform public.void_entry(v_entry_new_sooner, 'tentativa indevida');
    raise exception 'FAIL: Deveria bloquear cancelamento de lote consumido.';
  exception when others then
    if sqlerrm not like '%já foi consumido%' then
      raise exception 'FAIL: Mensagem inesperada em void_entry: %', sqlerrm;
    end if;
  end;

  -- Teste 6: reverse_movement restaura saldo e bloqueia duplo estorno
  select * into v_rev from public.reverse_movement(v_second_mov.id, 'erro de lancamento');
  if v_rev.quantity <> -2.000 or v_rev.reversed_of <> v_second_mov.id then
    raise exception 'FAIL: Estorno criado com dados incorretos.';
  end if;

  select total_quantity into v_stock from public.v_product_stock where product_id = v_prod_expiry;
  if v_stock.total_quantity <> 10.000 then
    raise exception 'FAIL: Saldo após estorno deveria ser 10 kg, obteve %', v_stock.total_quantity;
  end if;

  begin
    perform public.reverse_movement(v_second_mov.id, 'segundo estorno');
    raise exception 'FAIL: Não deveria permitir duplo estorno.';
  exception when others then
    if sqlerrm not like '%já foi estornada%' then
      raise exception 'FAIL: Mensagem inesperada no duplo estorno: %', sqlerrm;
    end if;
  end;

  -- Teste 7: void_entry permitido em lote não consumido
  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, expires_at)
  values (v_prod_expiry, 2.000, 2.000, 35.0000, 70.00, v_today + 30)
  returning id into v_entry_unconsumed;

  perform public.void_entry(v_entry_unconsumed, 'digitado errado');
  select count(*) into v_row_count
  from public.stock_entries
  where id = v_entry_unconsumed and voided_at is not null and quantity_remaining = 0;
  if v_row_count <> 1 then
    raise exception 'FAIL: void_entry não marcou voided_at e quantity_remaining = 0.';
  end if;

  -- Teste 8: auditoria gravou eventos e é imutável
  select count(*) into v_audit_after from public.audit_log;
  if v_audit_after <= v_audit_before then
    raise exception 'FAIL: Triggers de auditoria não registraram eventos.';
  end if;

  begin
    update public.audit_log set action = 'HACK' where table_name = 'products';
    raise exception 'FAIL: UPDATE em audit_log deveria ser bloqueado.';
  exception when insufficient_privilege or raise_exception then
    null;
  end;

  -- Teste 9: RLS bloqueia usuário autenticado FORA de allowed_user
  perform set_config('request.jwt.claims', json_build_object('sub', v_intruder_id::text, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_intruder_id::text, true);

  select count(*) into v_row_count from public.products;
  if v_row_count <> 0 then
    raise exception 'FAIL: Usuário fora de allowed_user viu % produtos.', v_row_count;
  end if;

  select count(*) into v_row_count from public.categories;
  if v_row_count <> 0 then
    raise exception 'FAIL: Usuário fora de allowed_user viu % categorias.', v_row_count;
  end if;

  begin
    perform * from public.register_exit(v_prod_expiry, 1.000, 'uso', 'intruso');
    raise exception 'FAIL: Usuário fora de allowed_user não deveria executar register_exit.';
  exception when others then
    if sqlerrm <> 'Acesso não autorizado.' then
      raise exception 'FAIL: Erro inesperado para intruso em register_exit: %', sqlerrm;
    end if;
  end;

  -- Teste 10: RLS/GRANT bloqueia papel anon
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('role', 'anon', true);

  begin
    perform count(*) from public.products;
    raise exception 'FAIL: Papel anon não deveria ter permissão SELECT em products.';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform * from public.register_exit(v_prod_expiry, 1.000, 'uso', 'anon');
    raise exception 'FAIL: Papel anon não deveria executar register_exit.';
  exception when insufficient_privilege then
    null;
  end;

  raise notice 'PASS: Todos os testes SQL da Fase 2 passaram!';
end $$;

rollback;
