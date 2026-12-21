import { describe, expect, it } from 'vitest';
import {
  buildReportCsv,
  getDateRangeForPreset,
  sortProductRows,
  verifyBalanceIdentity,
  type CostBalanceProductRow,
  type CostBalanceReport,
} from '@/features/reports/utils/reportUtils';

const sampleProducts: CostBalanceProductRow[] = [
  {
    product_id: 'p1',
    product_name: 'Queijo Mussarela',
    category_id: 'c1',
    category_name: 'Ingredientes',
    unit: 'kg',
    quantity_purchased: 10,
    value_purchased: 300,
    quantity_consumed: 6,
    value_consumed: 180,
    quantity_losses: 1,
    value_losses: 30,
    closing_quantity: 3,
    closing_value: 90,
    consumed_percent: 60,
  },
  {
    product_id: 'p2',
    product_name: 'Refrigerante 2L',
    category_id: 'c2',
    category_name: 'Bebidas',
    unit: 'unidade',
    quantity_purchased: 0,
    value_purchased: 0,
    quantity_consumed: 2,
    value_consumed: 40,
    quantity_losses: 0,
    value_losses: 0,
    closing_quantity: 4,
    closing_value: 80,
    consumed_percent: null,
  },
];

describe('reportUtils', () => {
  it('calcula corretamente os presets de período', () => {
    expect(getDateRangeForPreset('7d', '2026-12-20')).toEqual({
      startDate: '2026-12-14',
      endDate: '2026-12-20',
    });
    expect(getDateRangeForPreset('30d', '2026-12-20')).toEqual({
      startDate: '2026-11-21',
      endDate: '2026-12-20',
    });
    expect(getDateRangeForPreset('month', '2026-12-20')).toEqual({
      startDate: '2026-12-01',
      endDate: '2026-12-20',
    });
  });

  it('valida a identidade contábil Saldo inicial + Compras - Consumo - Perdas = Saldo final', () => {
    expect(
      verifyBalanceIdentity({
        opening_balance: 160,
        purchases: 150,
        consumption: 60,
        losses: 45,
        closing_balance: 205,
      }),
    ).toBe(true);

    expect(
      verifyBalanceIdentity({
        opening_balance: 0,
        purchases: 0,
        consumption: 0,
        losses: 0,
        closing_balance: 0,
      }),
    ).toBe(true);

    expect(
      verifyBalanceIdentity({
        opening_balance: 100,
        purchases: 50,
        consumption: 20,
        losses: 10,
        closing_balance: 119.99,
      }),
    ).toBe(false);
  });

  it('ordena produtos corretamente incluindo valores nulos de % consumido', () => {
    const byName = sortProductRows(sampleProducts, 'product_name', 'asc');
    expect(byName.map((r) => r.product_id)).toEqual(['p1', 'p2']);

    const byPctDesc = sortProductRows(sampleProducts, 'consumed_percent', 'desc');
    expect(byPctDesc.map((r) => r.product_id)).toEqual(['p1', 'p2']);

    const byConsumedAsc = sortProductRows(sampleProducts, 'value_consumed', 'asc');
    expect(byConsumedAsc.map((r) => r.product_id)).toEqual(['p2', 'p1']);
  });

  it('gera CSV com BOM UTF-8, formato pt-BR e proteção contra injeção de fórmulas', () => {
    const report: CostBalanceReport = {
      period: { start_date: '2026-12-14', end_date: '2026-12-20' },
      summary: {
        opening_balance: 160,
        purchases: 300,
        consumption: 220,
        losses: 30,
        closing_balance: 210,
      },
      daily: [],
      by_category: [
        { category_id: 'c1', category_name: '=HACK', purchases: 300, consumption: 180, losses: 30 },
      ],
      by_product: sampleProducts,
    };

    const csv = buildReportCsv(report);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('14/12/2026 a 20/12/2026');
    expect(csv).toContain('Saldo inicial do estoque;160,00');
    expect(csv).toContain("'=HACK;300,00;180,00;30,00");
    expect(csv).toContain('Queijo Mussarela;Ingredientes;kg;10,000;300,00;6,000;180,00');
    expect(csv).toContain('60,0%');
  });
});
