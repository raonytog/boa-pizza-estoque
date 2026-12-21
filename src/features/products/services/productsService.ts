import { supabase } from '@/features/shared/lib/supabase';
import type { Tables } from '@/features/shared/types/database.types';
import type { ProductUnit } from '@/features/shared/lib/format';

export type CategoryRow = Tables<'categories'>;

export interface ProductWithStock {
  product_id: string;
  product_name: string;
  category_id: string;
  category_name: string;
  unit: ProductUnit;
  tracks_expiry: boolean;
  active: boolean;
  alert_threshold: number | null;
  effective_alert_threshold: number | null;
  total_quantity: number;
  total_value: number;
  weighted_avg_unit_cost: number;
  is_low_stock: boolean;
  next_expiry_date: string | null;
}

export interface CategoryInput {
  name: string;
  default_alert_threshold: number | null;
}

export interface ProductInput {
  name: string;
  category_id: string;
  unit: ProductUnit;
  tracks_expiry: boolean;
  alert_threshold: number | null;
}

function mapDbError(error: { code?: string; message?: string }, fallback: string): Error {
  if (error.code === '23505') {
    if (error.message?.includes('categories')) {
      return new Error('Já existe uma categoria com esse nome.');
    }
    if (error.message?.includes('products')) {
      return new Error('Já existe um produto ativo com esse nome.');
    }
    return new Error('Já existe um registro com esses dados.');
  }
  if (error.code === '42501') {
    return new Error('Você não tem permissão para realizar esta ação.');
  }
  return new Error(fallback);
}

export async function listCategories(): Promise<CategoryRow[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('active', { ascending: false })
    .order('name', { ascending: true });

  if (error) {
    throw mapDbError(error, 'Não foi possível carregar as categorias.');
  }

  return data ?? [];
}

export async function createCategory(input: CategoryInput): Promise<CategoryRow> {
  const { data, error } = await supabase
    .from('categories')
    .insert({
      name: input.name.trim(),
      default_alert_threshold: input.default_alert_threshold,
      active: true,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw mapDbError(error ?? {}, 'Não foi possível cadastrar a categoria.');
  }

  return data;
}

export async function updateCategory(id: string, input: CategoryInput): Promise<CategoryRow> {
  const { data, error } = await supabase
    .from('categories')
    .update({
      name: input.name.trim(),
      default_alert_threshold: input.default_alert_threshold,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    throw mapDbError(error ?? {}, 'Não foi possível atualizar a categoria.');
  }

  return data;
}

export async function setCategoryActive(id: string, active: boolean): Promise<CategoryRow> {
  const { data, error } = await supabase
    .from('categories')
    .update({ active })
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    throw mapDbError(
      error ?? {},
      active ? 'Não foi possível reativar a categoria.' : 'Não foi possível desativar a categoria.',
    );
  }

  return data;
}

export async function listProductsWithStock(): Promise<ProductWithStock[]> {
  const [stockRes, productsRes] = await Promise.all([
    supabase
      .from('v_product_stock')
      .select('*')
      .order('active', { ascending: false })
      .order('product_name', { ascending: true }),
    supabase.from('products').select('id, alert_threshold'),
  ]);

  if (stockRes.error) {
    throw mapDbError(stockRes.error, 'Não foi possível carregar os produtos.');
  }

  if (productsRes.error) {
    throw mapDbError(productsRes.error, 'Não foi possível carregar os limites de alerta.');
  }

  const thresholdById = new Map<string, number | null>(
    (productsRes.data ?? []).map((row) => [
      row.id,
      row.alert_threshold === null ? null : Number(row.alert_threshold),
    ]),
  );

  return (stockRes.data ?? []).map((row) => ({
    product_id: row.product_id ?? '',
    product_name: row.product_name ?? '',
    category_id: row.category_id ?? '',
    category_name: row.category_name ?? '',
    unit: (row.unit ?? 'unidade') as ProductUnit,
    tracks_expiry: Boolean(row.tracks_expiry),
    active: Boolean(row.active),
    alert_threshold: thresholdById.get(row.product_id ?? '') ?? null,
    effective_alert_threshold:
      row.effective_alert_threshold === null ? null : Number(row.effective_alert_threshold),
    total_quantity: Number(row.total_quantity ?? 0),
    total_value: Number(row.total_value ?? 0),
    weighted_avg_unit_cost: Number(row.weighted_avg_unit_cost ?? 0),
    is_low_stock: Boolean(row.is_low_stock),
    next_expiry_date: row.next_expiry_date,
  }));
}

export async function createProduct(input: ProductInput): Promise<Tables<'products'>> {
  const { data, error } = await supabase
    .from('products')
    .insert({
      name: input.name.trim(),
      category_id: input.category_id,
      unit: input.unit,
      tracks_expiry: input.tracks_expiry,
      alert_threshold: input.alert_threshold,
      active: true,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw mapDbError(error ?? {}, 'Não foi possível cadastrar o produto.');
  }

  return data;
}

export async function updateProduct(id: string, input: ProductInput): Promise<Tables<'products'>> {
  const { data, error } = await supabase
    .from('products')
    .update({
      name: input.name.trim(),
      category_id: input.category_id,
      unit: input.unit,
      tracks_expiry: input.tracks_expiry,
      alert_threshold: input.alert_threshold,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    throw mapDbError(error ?? {}, 'Não foi possível atualizar o produto.');
  }

  return data;
}

export async function setProductActive(id: string, active: boolean): Promise<Tables<'products'>> {
  const { data, error } = await supabase
    .from('products')
    .update({ active })
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    throw mapDbError(
      error ?? {},
      active ? 'Não foi possível reativar o produto.' : 'Não foi possível desativar o produto.',
    );
  }

  return data;
}
