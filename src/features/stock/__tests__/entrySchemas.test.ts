import { describe, expect, it } from 'vitest';
import { createEntrySchema } from '@/features/stock/schemas/entrySchemas';

describe('entrySchemas', () => {
  it('exige data de validade quando o produto controla validade', () => {
    const schema = createEntrySchema(true);
    const result = schema.safeParse({
      product_id: 'prod-1',
      quantity: '10',
      total_cost: '85,00',
      unit_cost: '8,50',
      purchased_at: '2026-12-20',
      expires_at: '',
      note: '',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain('validade é obrigatória');
    }
  });

  it('permite validade vazia quando o produto não controla validade', () => {
    const schema = createEntrySchema(false);
    const result = schema.safeParse({
      product_id: 'prod-1',
      quantity: '20',
      total_cost: '40',
      unit_cost: '2',
      purchased_at: '2026-12-20',
      expires_at: '',
      note: 'Caixa grande',
    });
    expect(result.success).toBe(true);
  });

  it('rejeita quantidade zero ou negativa', () => {
    const schema = createEntrySchema(false);
    expect(
      schema.safeParse({
        product_id: 'prod-1',
        quantity: '0',
        total_cost: '10',
        unit_cost: '10',
        purchased_at: '2026-12-20',
        expires_at: '',
        note: '',
      }).success,
    ).toBe(false);
  });
});
