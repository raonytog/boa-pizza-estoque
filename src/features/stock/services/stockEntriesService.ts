import { supabase } from '@/features/shared/lib/supabase';
import type { ProductUnit } from '@/features/shared/lib/format';
import type { Tables } from '@/features/shared/types/database.types';

export interface StockEntryInput {
  product_id: string;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  purchased_at: string; // YYYY-MM-DD
  expires_at: string | null; // YYYY-MM-DD
  note: string | null;
}

export interface StockEntryWithProduct {
  id: string;
  product_id: string;
  product_name: string;
  category_name: string;
  unit: ProductUnit;
  tracks_expiry: boolean;
  quantity_initial: number;
  quantity_remaining: number;
  unit_cost: number;
  total_cost: number;
  purchased_at: string;
  expires_at: string | null;
  note: string | null;
  voided_at: string | null;
  created_at: string;
}

function mapStockError(error: { code?: string; message?: string }, fallback: string): Error {
  const msg = error.message ?? '';
  if (msg.includes('Data de validade é obrigatória')) {
    return new Error('Data de validade é obrigatória para este produto.');
  }
  if (msg.includes('já foi consumido')) {
    return new Error('Não é possível anular esta entrada porque o lote já foi consumido.');
  }
  if (msg.includes('já está cancelada')) {
    return new Error('Esta entrada já foi anulada.');
  }
  if (error.code === '42501') {
    return new Error('Você não tem permissão para realizar esta ação.');
  }
  return new Error(fallback);
}

export async function createStockEntry(input: StockEntryInput): Promise<Tables<'stock_entries'>> {
  const purchasedAtIso = `${input.purchased_at}T12:00:00-03:00`;

  const { data, error } = await supabase
    .from('stock_entries')
    .insert({
      product_id: input.product_id,
      quantity_initial: input.quantity,
      quantity_remaining: input.quantity,
      unit_cost: input.unit_cost,
      total_cost: input.total_cost,
      purchased_at: purchasedAtIso,
      expires_at: input.expires_at,
      note: input.note,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw mapStockError(error ?? {}, 'Não foi possível registrar a entrada.');
  }

  return data;
}

interface RawEntryWithJoin {
  id: string;
  product_id: string;
  quantity_initial: number;
  quantity_remaining: number;
  unit_cost: number;
  total_cost: number;
  purchased_at: string;
  expires_at: string | null;
  note: string | null;
  voided_at: string | null;
  created_at: string;
  products: {
    name: string;
    unit: ProductUnit;
    tracks_expiry: boolean;
    categories: { name: string } | null;
  } | null;
}

export async function listStockEntries(): Promise<StockEntryWithProduct[]> {
  const { data, error } = await supabase
    .from('stock_entries')
    .select(
      'id, product_id, quantity_initial, quantity_remaining, unit_cost, total_cost, purchased_at, expires_at, note, voided_at, created_at, products(name, unit, tracks_expiry, categories(name))',
    )
    .order('purchased_at', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw mapStockError(error, 'Não foi possível carregar as entradas.');
  }

  return ((data ?? []) as unknown as RawEntryWithJoin[]).map((row) => ({
    id: row.id,
    product_id: row.product_id,
    product_name: row.products?.name ?? 'Produto',
    category_name: row.products?.categories?.name ?? '',
    unit: (row.products?.unit ?? 'unidade') as ProductUnit,
    tracks_expiry: Boolean(row.products?.tracks_expiry),
    quantity_initial: Number(row.quantity_initial),
    quantity_remaining: Number(row.quantity_remaining),
    unit_cost: Number(row.unit_cost),
    total_cost: Number(row.total_cost),
    purchased_at: row.purchased_at,
    expires_at: row.expires_at,
    note: row.note,
    voided_at: row.voided_at,
    created_at: row.created_at,
  }));
}

export async function voidStockEntry(entryId: string, note?: string): Promise<void> {
  const { error } = await supabase.rpc('void_entry', {
    p_entry_id: entryId,
    p_note: note,
  });

  if (error) {
    throw mapStockError(error, 'Não foi possível anular a entrada.');
  }
}

export async function getExpiryAlertDays(): Promise<number> {
  const { data, error } = await supabase
    .from('app_settings')
    .select('expiry_alert_days')
    .maybeSingle();

  if (error || !data) {
    return 7;
  }

  return data.expiry_alert_days;
}
