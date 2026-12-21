-- Script de dados de demonstração para validar todas as telas do Boa Pizza Estoque.
-- Pode ser executado no SQL Editor do Supabase (dev ou homologação/pré-entrega).
-- Para limpar tudo antes de entregar ao cliente, execute: supabase/scripts/reset_demo_data.sql
--
-- ATENÇÃO:
-- - Requer um administrador já cadastrado em public.allowed_user.
-- - Aborta se já houver lotes em public.stock_entries (evita duplicar lançamentos).

do $$
declare
  v_admin_id uuid;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;

  v_cat_ingredientes uuid;
  v_cat_bebidas uuid;
  v_cat_embalagens uuid;
  v_cat_limpeza uuid;

  v_p_mussarela uuid;
  v_p_farinha uuid;
  v_p_calabresa uuid;
  v_p_molho uuid;
  v_p_presunto uuid;
  v_p_refri uuid;
  v_p_caixa uuid;
  v_p_detergente uuid;

  v_e_mussarela_a uuid;
  v_e_farinha_a uuid;
  v_e_calabresa_a uuid;
  v_e_molho_a uuid;
  v_e_presunto_a uuid;
  v_e_refri_a uuid;
  v_e_caixa_a uuid;
  v_e_detergente_a uuid;
begin
  select user_id into v_admin_id from public.allowed_user limit 1;
  if v_admin_id is null then
    raise exception 'Nenhum administrador encontrado em public.allowed_user. Execute create_admin.sql antes.';
  end if;

  if exists (select 1 from public.stock_entries) then
    raise exception 'Já existem lotes em public.stock_entries. Para evitar duplicação, execute reset_demo_data.sql antes de repopular.';
  end if;

  -- 1. Categorias
  insert into public.categories (name, default_alert_threshold, active)
  values
    ('Ingredientes', 5.000, true),
    ('Bebidas', 2.000, true),
    ('Embalagens', 10.000, true),
    ('Limpeza', null, true)
  on conflict ((lower(trim(name)))) do update set active = true;

  select id into v_cat_ingredientes from public.categories where lower(trim(name)) = 'ingredientes';
  select id into v_cat_bebidas from public.categories where lower(trim(name)) = 'bebidas';
  select id into v_cat_embalagens from public.categories where lower(trim(name)) = 'embalagens';
  select id into v_cat_limpeza from public.categories where lower(trim(name)) = 'limpeza';

  -- 2. Produtos (8 itens distribuídos nas 4 categorias)
  insert into public.products (name, category_id, unit, tracks_expiry, alert_threshold, active)
  values
    ('Queijo Mussarela', v_cat_ingredientes, 'kg', true, 10.000, true),
    ('Farinha de Trigo Especial', v_cat_ingredientes, 'kg', true, 20.000, true),
    ('Calabresa Fatiada', v_cat_ingredientes, 'kg', true, 6.000, true),
    ('Molho de Tomate', v_cat_ingredientes, 'l', true, null, true),
    ('Presunto', v_cat_ingredientes, 'kg', true, 4.000, true),
    ('Refrigerante 2L', v_cat_bebidas, 'unidade', true, 6.000, true),
    ('Caixa de Pizza Grande', v_cat_embalagens, 'unidade', false, 25.000, true),
    ('Detergente Neutro', v_cat_limpeza, 'l', false, null, true)
  on conflict ((lower(trim(name)))) where active = true do nothing;

  select id into v_p_mussarela from public.products where lower(trim(name)) = 'queijo mussarela' and active = true;
  select id into v_p_farinha from public.products where lower(trim(name)) = 'farinha de trigo especial' and active = true;
  select id into v_p_calabresa from public.products where lower(trim(name)) = 'calabresa fatiada' and active = true;
  select id into v_p_molho from public.products where lower(trim(name)) = 'molho de tomate' and active = true;
  select id into v_p_presunto from public.products where lower(trim(name)) = 'presunto' and active = true;
  select id into v_p_refri from public.products where lower(trim(name)) = 'refrigerante 2l' and active = true;
  select id into v_p_caixa from public.products where lower(trim(name)) = 'caixa de pizza grande' and active = true;
  select id into v_p_detergente from public.products where lower(trim(name)) = 'detergente neutro' and active = true;

  -- 3. Lotes de entrada (datas em America/Sao_Paulo ao meio-dia)
  --    Inclui: 1 lote vencido, 2 vencendo em breve, 1 esgotado (100%) e 3 intactos (0% para testar anulação)

  -- Queijo Mussarela (total final: 12.5 kg | alerta: 10 kg -> OK)
  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at, note, created_by)
  values (v_p_mussarela, 12.000, 2.500, 36.0000, 432.00, ((v_today - 10)::timestamp + interval '10 hours') at time zone 'America/Sao_Paulo', v_today + 3, 'Lote promocional Laticínio Serra', v_admin_id)
  returning id into v_e_mussarela_a;

  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at, note, created_by)
  values (v_p_mussarela, 10.000, 10.000, 38.5000, 385.00, ((v_today - 2)::timestamp + interval '11 hours') at time zone 'America/Sao_Paulo', v_today + 25, 'Reposição semanal - lote fechado', v_admin_id);

  -- Farinha de Trigo Especial (total final: 25 kg | alerta: 20 kg -> OK)
  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at, note, created_by)
  values (v_p_farinha, 25.000, 0.000, 5.2000, 130.00, ((v_today - 9)::timestamp + interval '09 hours') at time zone 'America/Sao_Paulo', v_today + 60, 'Saco 25 kg - já finalizado', v_admin_id)
  returning id into v_e_farinha_a;

  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at, note, created_by)
  values (v_p_farinha, 25.000, 25.000, 5.4000, 135.00, ((v_today - 1)::timestamp + interval '10 hours') at time zone 'America/Sao_Paulo', v_today + 90, 'Saco 25 kg - fechado', v_admin_id);

  -- Calabresa Fatiada (total final: 3.5 kg | alerta: 6 kg -> ESTOQUE BAIXO #1)
  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at, note, created_by)
  values (v_p_calabresa, 8.000, 3.500, 28.0000, 224.00, ((v_today - 8)::timestamp + interval '10 hours') at time zone 'America/Sao_Paulo', v_today + 18, 'Compra frigorífico local', v_admin_id)
  returning id into v_e_calabresa_a;

  -- Molho de Tomate (total final: 6 L | alerta herdado da categoria Ingredientes: 5 L -> OK)
  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at, note, created_by)
  values (v_p_molho, 10.000, 6.000, 9.5000, 95.00, ((v_today - 10)::timestamp + interval '14 hours') at time zone 'America/Sao_Paulo', v_today + 5, 'Sachês industriais 2L', v_admin_id)
  returning id into v_e_molho_a;

  -- Presunto (total final: 5 kg | alerta: 4 kg -> OK | Batch A VENCIDO com saldo!)
  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at, note, created_by)
  values (v_p_presunto, 5.000, 1.000, 24.0000, 120.00, ((v_today - 9)::timestamp + interval '11 hours') at time zone 'America/Sao_Paulo', v_today - 1, 'Conferir descarte do saldo vencido', v_admin_id)
  returning id into v_e_presunto_a;

  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at, note, created_by)
  values (v_p_presunto, 4.000, 4.000, 25.0000, 100.00, ((v_today - 1)::timestamp + interval '15 hours') at time zone 'America/Sao_Paulo', v_today + 14, 'Lote novo - fechado', v_admin_id);

  -- Refrigerante 2L (total final: 7 unidades | alerta: 6 unidades -> OK)
  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at, note, created_by)
  values (v_p_refri, 12.000, 7.000, 8.0000, 96.00, ((v_today - 8)::timestamp + interval '13 hours') at time zone 'America/Sao_Paulo', v_today + 45, 'Fardos sortidos Coca/Guaraná', v_admin_id)
  returning id into v_e_refri_a;

  -- Caixa de Pizza Grande (total final: 18 unidades | alerta: 25 unidades -> ESTOQUE BAIXO #2)
  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at, note, created_by)
  values (v_p_caixa, 40.000, 18.000, 2.5000, 100.00, ((v_today - 10)::timestamp + interval '16 hours') at time zone 'America/Sao_Paulo', null, 'Pacotes papelão oitavada 35cm', v_admin_id)
  returning id into v_e_caixa_a;

  -- Detergente Neutro (total final: 4.5 L | sem alerta)
  insert into public.stock_entries (product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at, note, created_by)
  values (v_p_detergente, 6.000, 4.500, 6.5000, 39.00, ((v_today - 5)::timestamp + interval '10 hours') at time zone 'America/Sao_Paulo', null, 'Galão cozinha', v_admin_id)
  returning id into v_e_detergente_a;

  -- 4. Movimentações de baixa (soma exata = quantity_initial - quantity_remaining de cada lote)
  insert into public.stock_movements (entry_id, product_id, quantity, reason, unit_cost_snapshot, moved_at, note, created_by)
  values
    -- Antes da janela de 7 dias (compõem o Saldo Inicial do balancete = R$ 856,00)
    (v_e_mussarela_a, v_p_mussarela, 6.000, 'uso', 36.0000, ((v_today - 8)::timestamp + interval '19 hours') at time zone 'America/Sao_Paulo', 'Produção fim de semana', v_admin_id),
    (v_e_caixa_a,     v_p_caixa,    10.000, 'uso',  2.5000, ((v_today - 8)::timestamp + interval '22 hours') at time zone 'America/Sao_Paulo', 'Entregas delivery', v_admin_id),
    (v_e_farinha_a,   v_p_farinha,  10.000, 'uso',  5.2000, ((v_today - 7)::timestamp + interval '18 hours') at time zone 'America/Sao_Paulo', 'Massas do dia', v_admin_id),
    (v_e_presunto_a,  v_p_presunto,  2.000, 'uso', 24.0000, ((v_today - 7)::timestamp + interval '20 hours') at time zone 'America/Sao_Paulo', 'Pizzas e lanches', v_admin_id),

    -- Dentro da janela de 7 dias (todos os dias têm atividade)
    (v_e_molho_a,     v_p_molho,     2.000, 'uso',  9.5000, ((v_today - 6)::timestamp + interval '18 hours') at time zone 'America/Sao_Paulo', 'Preparo do balcão', v_admin_id),

    (v_e_mussarela_a, v_p_mussarela, 2.000, 'uso', 36.0000, ((v_today - 5)::timestamp + interval '19 hours') at time zone 'America/Sao_Paulo', 'Noite de terça', v_admin_id),
    (v_e_calabresa_a, v_p_calabresa, 2.500, 'uso', 28.0000, ((v_today - 5)::timestamp + interval '20 hours') at time zone 'America/Sao_Paulo', 'Calabresa e portuguesa', v_admin_id),
    (v_e_refri_a,     v_p_refri,     2.000, 'uso',  8.0000, ((v_today - 5)::timestamp + interval '21 hours') at time zone 'America/Sao_Paulo', 'Venda no salão', v_admin_id),

    (v_e_farinha_a,   v_p_farinha,   8.000, 'uso',  5.2000, ((v_today - 4)::timestamp + interval '17 hours') at time zone 'America/Sao_Paulo', 'Massas da semana', v_admin_id),
    (v_e_presunto_a,  v_p_presunto,  1.500, 'uso', 24.0000, ((v_today - 4)::timestamp + interval '19 hours') at time zone 'America/Sao_Paulo', 'X-tudo e mista', v_admin_id),
    (v_e_caixa_a,     v_p_caixa,     6.000, 'uso',  2.5000, ((v_today - 4)::timestamp + interval '22 hours') at time zone 'America/Sao_Paulo', 'Saídas delivery', v_admin_id),

    (v_e_mussarela_a, v_p_mussarela, 1.500, 'uso', 36.0000, ((v_today - 3)::timestamp + interval '19 hours') at time zone 'America/Sao_Paulo', 'Serviço noturno', v_admin_id),
    (v_e_molho_a,     v_p_molho,     2.000, 'uso',  9.5000, ((v_today - 3)::timestamp + interval '18 hours') at time zone 'America/Sao_Paulo', 'Reforço de molho', v_admin_id),
    (v_e_detergente_a,v_p_detergente,1.000, 'uso',  6.5000, ((v_today - 3)::timestamp + interval '23 hours') at time zone 'America/Sao_Paulo', 'Limpeza de fechamento', v_admin_id),

    (v_e_calabresa_a, v_p_calabresa, 2.000, 'uso', 28.0000, ((v_today - 2)::timestamp + interval '20 hours') at time zone 'America/Sao_Paulo', 'Movimento forte de sexta', v_admin_id),
    (v_e_refri_a,     v_p_refri,     2.000, 'uso',  8.0000, ((v_today - 2)::timestamp + interval '21 hours') at time zone 'America/Sao_Paulo', 'Combos com pizza grande', v_admin_id),

    (v_e_farinha_a,   v_p_farinha,   7.000, 'uso',  5.2000, ((v_today - 1)::timestamp + interval '17 hours') at time zone 'America/Sao_Paulo', 'Finalização do saco anterior', v_admin_id),
    (v_e_caixa_a,     v_p_caixa,     6.000, 'uso',  2.5000, ((v_today - 1)::timestamp + interval '22 hours') at time zone 'America/Sao_Paulo', 'Entregas de sábado', v_admin_id),
    (v_e_detergente_a,v_p_detergente,0.500, 'outro',6.5000, ((v_today - 1)::timestamp + interval '14 hours') at time zone 'America/Sao_Paulo', 'Vazamento na tampa', v_admin_id),

    (v_e_refri_a,     v_p_refri,     1.000, 'uso',  8.0000, ((v_today)::timestamp + interval '12 hours') at time zone 'America/Sao_Paulo', 'Almoço', v_admin_id),
    (v_e_presunto_a,  v_p_presunto,  0.500, 'vencimento_descarte', 24.0000, ((v_today)::timestamp + interval '09 hours') at time zone 'America/Sao_Paulo', 'Sobra fora da validade descartada', v_admin_id);
end $$;
