import { describe, expect, it } from 'vitest';
import { exitFormSchema, formatMovementReason } from '@/features/stock/schemas/exitSchemas';

describe('exitSchemas', () => {
  it('formata motivos em português claro', () => {
    expect(formatMovementReason('uso')).toBe('Uso na cozinha');
    expect(formatMovementReason('vencimento_descarte')).toBe('Vencimento / descarte');
    expect(formatMovementReason('outro')).toBe('Outro');
  });

  it('valida baixa válida com decimal pt-BR', () => {
    const result = exitFormSchema.safeParse({
      product_id: 'prod-1',
      quantity: '2,5',
      reason: 'uso',
      note: 'Sexta à noite',
    });
    expect(result.success).toBe(true);
  });

  it('rejeita quantidade zero ou negativa e produto vazio', () => {
    expect(
      exitFormSchema.safeParse({
        product_id: '',
        quantity: '0',
        reason: 'uso',
        note: '',
      }).success,
    ).toBe(false);
    expect(
      exitFormSchema.safeParse({
        product_id: 'prod-1',
        quantity: '-1',
        reason: 'uso',
        note: '',
      }).success,
    ).toBe(false);
  });
});
