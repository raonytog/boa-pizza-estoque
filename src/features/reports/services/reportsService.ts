import { supabase } from '@/features/shared/lib/supabase';
import type { ProductUnit } from '@/features/shared/lib/format';
import type { CostBalanceReport } from '@/features/reports/utils/reportUtils';

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function fetchCostBalanceReport(
  startDate: string,
  endDate: string,
): Promise<CostBalanceReport> {
  const { data, error } = await supabase.rpc('get_cost_balance', {
    p_start_date: startDate,
    p_end_date: endDate,
  });

  if (error || !data) {
    const msg = error?.message ?? '';
    if (msg.includes('data inicial') || msg.includes('não autorizado')) {
      throw new Error(msg);
    }
    throw new Error('Não foi possível gerar o balancete para este período.');
  }

  const raw = data as unknown as {
    period?: { start_date?: string; end_date?: string };
    summary?: Record<string, unknown>;
    daily?: Array<Record<string, unknown>>;
    by_category?: Array<Record<string, unknown>>;
    by_product?: Array<Record<string, unknown>>;
  };

  return {
    period: {
      start_date: String(raw.period?.start_date ?? startDate),
      end_date: String(raw.period?.end_date ?? endDate),
    },
    summary: {
      opening_balance: toNumber(raw.summary?.opening_balance),
      purchases: toNumber(raw.summary?.purchases),
      consumption: toNumber(raw.summary?.consumption),
      losses: toNumber(raw.summary?.losses),
      closing_balance: toNumber(raw.summary?.closing_balance),
    },
    daily: (raw.daily ?? []).map((item) => ({
      date: String(item.date ?? ''),
      purchases: toNumber(item.purchases),
      consumption: toNumber(item.consumption),
      losses: toNumber(item.losses),
    })),
    by_category: (raw.by_category ?? []).map((item) => ({
      category_id: String(item.category_id ?? ''),
      category_name: String(item.category_name ?? ''),
      purchases: toNumber(item.purchases),
      consumption: toNumber(item.consumption),
      losses: toNumber(item.losses),
    })),
    by_product: (raw.by_product ?? []).map((item) => ({
      product_id: String(item.product_id ?? ''),
      product_name: String(item.product_name ?? ''),
      category_id: String(item.category_id ?? ''),
      category_name: String(item.category_name ?? ''),
      unit: (item.unit ?? 'unidade') as ProductUnit,
      quantity_purchased: toNumber(item.quantity_purchased),
      value_purchased: toNumber(item.value_purchased),
      quantity_consumed: toNumber(item.quantity_consumed),
      value_consumed: toNumber(item.value_consumed),
      quantity_losses: toNumber(item.quantity_losses),
      value_losses: toNumber(item.value_losses),
      closing_quantity: toNumber(item.closing_quantity),
      closing_value: toNumber(item.closing_value),
      consumed_percent:
        item.consumed_percent === null || item.consumed_percent === undefined
          ? null
          : toNumber(item.consumed_percent),
    })),
  };
}
