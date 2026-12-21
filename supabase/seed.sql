-- Seed EXCLUSIVO para ambiente de desenvolvimento (idempotente).
-- NÃO execute em produção.

insert into public.categories (name, default_alert_threshold, active)
values
  ('Ingredientes', 5.000, true),
  ('Bebidas', 2.000, true),
  ('Limpeza', null, true),
  ('Embalagens', 10.000, true)
on conflict ((lower(trim(name)))) do nothing;

insert into public.products (name, category_id, unit, tracks_expiry, alert_threshold, active)
select v.name, c.id, v.unit::public.product_unit, v.tracks_expiry, v.alert_threshold, true
from (
  values
    ('Queijo Mussarela', 'Ingredientes', 'kg', true, 10.000::numeric(12,3)),
    ('Farinha de Trigo Especial', 'Ingredientes', 'kg', true, 25.000::numeric(12,3)),
    ('Molho de Tomate', 'Ingredientes', 'l', true, null::numeric(12,3)),
    ('Refrigerante 2L', 'Bebidas', 'unidade', true, 6.000::numeric(12,3)),
    ('Detergente Neutro', 'Limpeza', 'l', false, null::numeric(12,3)),
    ('Caixa de Pizza Grande', 'Embalagens', 'unidade', false, 20.000::numeric(12,3))
) as v(name, category_name, unit, tracks_expiry, alert_threshold)
join public.categories c on lower(trim(c.name)) = lower(trim(v.category_name))
on conflict ((lower(trim(name)))) where active = true do nothing;
