import { describe, expect, it } from 'vitest';
import {
  calculateBatchConsumption,
  recalculateEntryPricing,
} from '@/features/stock/utils/entryPricing';

describe('entryPricing', () => {
  it('calcula preço por unidade ao informar quantidade e valor total', () => {
    const result = recalculateEntryPricing({
      quantityRaw: '10',
      totalCostRaw: '85,00',
      unitCostRaw: '',
      edited: 'total',
      anchor: 'total',
    });
    expect(result.unitCostRaw).toBe('8,5');
    expect(result.anchor).toBe('total');
  });

  it('calcula valor total ao informar quantidade e preço por unidade', () => {
    const result = recalculateEntryPricing({
      quantityRaw: '4',
      totalCostRaw: '',
      unitCostRaw: '32,50',
      edited: 'unit',
      anchor: 'unit',
    });
    expect(result.totalCostRaw).toBe('130');
    expect(result.anchor).toBe('unit');
  });

  it('recalcula o campo dependente quando a quantidade muda', () => {
    const fromTotal = recalculateEntryPricing({
      quantityRaw: '5',
      totalCostRaw: '100',
      unitCostRaw: '10',
      edited: 'quantity',
      anchor: 'total',
    });
    expect(fromTotal.unitCostRaw).toBe('20');

    const fromUnit = recalculateEntryPricing({
      quantityRaw: '5',
      totalCostRaw: '100',
      unitCostRaw: '10',
      edited: 'quantity',
      anchor: 'unit',
    });
    expect(fromUnit.totalCostRaw).toBe('50');
  });

  it('calcula percentual consumido do lote corretamente', () => {
    expect(calculateBatchConsumption(10, 10)).toEqual({ consumed: 0, consumedPercent: 0 });
    expect(calculateBatchConsumption(10, 2.5)).toEqual({ consumed: 7.5, consumedPercent: 75 });
    expect(calculateBatchConsumption(10, 0)).toEqual({ consumed: 10, consumedPercent: 100 });
  });
});
