import { supabase } from '@/features/shared/lib/supabase';
import type { ProductUnit } from '@/features/shared/lib/format';
import type { MovementReason } from '@/features/stock/schemas/exitSchemas';

export interface LowStockAlertItem {
  product_id: string;
  product_name: string;
  category_name: string;
  unit: ProductUnit;
  total_quantity: number;
  effective_alert_threshold: number;
}

export interface ExpiringBatchAlertItem {
  entry_id: string;
  product_id: string;
  product_name: string;
  unit: ProductUnit;
  quantity_remaining: number;
  expires_at: string;
  days_until_expiry: number;
  status: 'vencido' | 'vencendo';
}

export interface RecentMovementItem {
  id: string;
  product_id: string;
  product_name: string;
  unit: ProductUnit;
  quantity: number;
  reason: MovementReason;
  moved_at: string;
  reversed_of: string | null;
}

export interface DashboardSummary {
  totalStockValue: number;
  activeProductsCount: number;
  expiryAlertDays: number;
  lowStockAlerts: LowStockAlertItem[];
  expiringBatches: ExpiringBatchAlertItem[];
  recentMovements: RecentMovementItem[];
}

interface RawRecentMovement {
  id: string;
  product_id: string;
  quantity: number;
  reason: MovementReason;
  moved_at: string;
  reversed_of: string | null;
  products: {
    name: string;
    unit: ProductUnit;
  } | null;
}

export async function fetchDashboardSummary(): Promise<DashboardSummary> {
  const [stockRes, lowRes, expiringRes, settingsRes, movementsRes] = await Promise.all([
    supabase.from('v_product_stock').select('active, total_value'),
    supabase
      .from('v_low_stock_alerts')
      .select('product_id, product_name, category_name, unit, total_quantity, effective_alert_threshold')
      .order('product_name', { ascending: true }),
    supabase
      .from('v_expiring_batches')
      .select(
        'entry_id, product_id, product_name, unit, quantity_remaining, expires_at, days_until_expiry, status',
      )
      .order('expires_at', { ascending: true }),
    supabase.from('app_settings').select('expiry_alert_days').maybeSingle(),
    supabase
      .from('stock_movements')
      .select('id, product_id, quantity, reason, moved_at, reversed_of, products(name, unit)')
      .order('moved_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(6),
  ]);

  if (stockRes.error) {
    throw new Error('Não foi possível carregar o valor total do estoque.');
  }
  if (lowRes.error) {
    throw new Error('Não foi possível carregar os alertas de estoque baixo.');
  }
  if (expiringRes.error) {
    throw new Error('Não foi possível carregar os alertas de validade.');
  }
  if (movementsRes.error) {
    throw new Error('Não foi possível carregar as últimas movimentações.');
  }

  const activeStockRows = (stockRes.data ?? []).filter((row) => row.active);
  const totalStockValue = Math.round(
    activeStockRows.reduce((sum, row) => sum + Number(row.total_value ?? 0), 0) * 100,
  ) / 100;

  const lowStockAlerts: LowStockAlertItem[] = (lowRes.data ?? []).map((row) => ({
    product_id: row.product_id ?? '',
    product_name: row.product_name ?? '',
    category_name: row.category_name ?? '',
    unit: (row.unit ?? 'unidade') as ProductUnit,
    total_quantity: Number(row.total_quantity ?? 0),
    effective_alert_threshold: Number(row.effective_alert_threshold ?? 0),
  }));

  const expiringBatches: ExpiringBatchAlertItem[] = (expiringRes.data ?? []).map((row) => ({
    entry_id: row.entry_id ?? '',
    product_id: row.product_id ?? '',
    product_name: row.product_name ?? '',
    unit: (row.unit ?? 'unidade') as ProductUnit,
    quantity_remaining: Number(row.quantity_remaining ?? 0),
    expires_at: row.expires_at ?? '',
    days_until_expiry: Number(row.days_until_expiry ?? 0),
    status: row.status === 'vencido' ? 'vencido' : 'vencendo',
  }));

  const recentMovements: RecentMovementItem[] = (
    (movementsRes.data ?? []) as unknown as RawRecentMovement[]
  ).map((row) => ({
    id: row.id,
    product_id: row.product_id,
    product_name: row.products?.name ?? 'Produto',
    unit: (row.products?.unit ?? 'unidade') as ProductUnit,
    quantity: Number(row.quantity),
    reason: row.reason,
    moved_at: row.moved_at,
    reversed_of: row.reversed_of,
  }));

  return {
    totalStockValue,
    activeProductsCount: activeStockRows.length,
    expiryAlertDays: settingsRes.data?.expiry_alert_days ?? 7,
    lowStockAlerts,
    expiringBatches,
    recentMovements,
  };
}
