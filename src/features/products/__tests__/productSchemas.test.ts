import { describe, expect, it } from 'vitest';
import {
  categorySchema,
  productSchema,
  suggestUnitForCategory,
} from '@/features/products/schemas/productSchemas';

describe('productSchemas', () => {
  it('sugere litro (l) quando a categoria for Bebidas', () => {
    expect(suggestUnitForCategory('Bebidas')).toBe('l');
    expect(suggestUnitForCategory('bebidas geladas')).toBe('l');
    expect(suggestUnitForCategory('Ingredientes')).toBeNull();
  });

  it('valida categoria com limite padrão opcional', () => {
    expect(categorySchema.safeParse({ name: 'Molhos', default_alert_threshold: '' }).success).toBe(
      true,
    );
    expect(
      categorySchema.safeParse({ name: 'Molhos', default_alert_threshold: '5,5' }).success,
    ).toBe(true);
    expect(
      categorySchema.safeParse({ name: 'Molhos', default_alert_threshold: '-1' }).success,
    ).toBe(false);
  });

  it('valida produto obrigatório e rejeita nome vazio ou sem categoria', () => {
    const bad = productSchema.safeParse({
      name: '',
      category_id: '',
      unit: 'kg',
      tracks_expiry: true,
      alert_threshold: '',
    });
    expect(bad.success).toBe(false);

    const good = productSchema.safeParse({
      name: 'Queijo Mussarela',
      category_id: 'cat-1',
      unit: 'kg',
      tracks_expiry: true,
      alert_threshold: '10,5',
    });
    expect(good.success).toBe(true);
  });
});
