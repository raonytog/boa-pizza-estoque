-- ============================================================================
-- SCRIPT EXCLUSIVO DO DESENVOLVEDOR: Limpar dados de teste/demonstração
-- ============================================================================
-- Objetivo: deixar o banco de dados completamente limpo para entrega ao cliente,
--           SEM apagar a conta do administrador nem o vínculo em allowed_user.
--
-- O que este script APAGA:
--   - public.stock_movements (baixas e estornos)
--   - public.stock_entries   (lotes de entrada)
--   - public.products        (produtos)
--   - public.categories      (categorias)
--   - public.audit_log       (registros de auditoria gerados durante os testes)
--
-- O que este script PRESERVA:
--   - auth.users             (conta do administrador)
--   - public.allowed_user    (autorização do administrador único)
--   - public.app_settings    (redefinido para expiry_alert_days = 7)
--
-- ATENÇÃO: operação IRREVERSÍVEL. Execute SOMENTE no SQL Editor do Supabase
-- (como owner/postgres) quando quiser zerar o ambiente para entrega.
-- ============================================================================

begin;

delete from public.stock_movements;
delete from public.stock_entries;
delete from public.products;
delete from public.categories;

-- audit_log é imutável por trigger em uso normal; desabilita apenas nesta transação.
alter table public.audit_log disable trigger trg_audit_log_immutable;
delete from public.audit_log;
alter table public.audit_log enable trigger trg_audit_log_immutable;

update public.app_settings
set expiry_alert_days = 7
where id = true;

commit;

-- Verificação pós-limpeza (esperado: tudo 0, allowed_user = 1, expiry_alert_days = 7)
select
  (select count(*) from public.categories) as categories,
  (select count(*) from public.products) as products,
  (select count(*) from public.stock_entries) as stock_entries,
  (select count(*) from public.stock_movements) as stock_movements,
  (select count(*) from public.audit_log) as audit_log,
  (select count(*) from public.allowed_user) as allowed_user,
  (select expiry_alert_days from public.app_settings where id = true) as expiry_alert_days;
