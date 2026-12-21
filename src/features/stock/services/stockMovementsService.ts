import { supabase } from '@/features/shared/lib/supabase';
import type { ProductUnit } from '@/features/shared/lib/format';
import {
  createStockExitEngine,
  type ExitCommand,
  type StockExitGateway,
  type StockMovementRow,
} from '@/features/stock/domain/exitEngine';
import type { MovementReason } from '@/features/stock/schemas/exitSchemas';

export interface StockMovementFilters {
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  productId?: string;
  reason?: MovementReason | '';
}

export interface StockMovementWithProduct {
  id: string;
  entry_id: string;
  product_id: string;
  product_name: string;
  unit: ProductUnit;
  quantity: number;
  reason: MovementReason;
  unit_cost_snapshot: number;
  total_cost: number;
  moved_at: string;
  note: string | null;
  reversed_of: string | null;
  is_reversed: boolean;
  created_at: string;
}

function mapMovementError(error: { code?: string; message?: string }, fallback: string): Error {
  const msg = (error.message ?? '').trim();

  // Preserva mensagens em português vindas diretamente das funções SQL do banco
  if (
    msg.startsWith('Só há ') ||
    msg.includes('estoque') ||
    msg.includes('não encontrada') ||
    msg.includes('não encontrado') ||
    msg.includes('já foi estornada') ||
    msg.includes('estornar um estorno') ||
    msg.includes('entrada cancelada') ||
    msg.includes('maior que zero') ||
    msg.includes('inativo') ||
    msg.includes('não autorizado')
  ) {
    return new Error(msg);
  }

  if (error.code === '42501') {
    return new Error('Você não tem permissão para realizar esta ação.');
  }

  return new Error(fallback);
}

const supabaseStockExitGateway: StockExitGateway = {
  async registerExit(command: ExitCommand): Promise<StockMovementRow[]> {
    const { data, error } = await supabase.rpc('register_exit', {
      p_product_id: command.productId,
      p_quantity: command.quantity,
      p_reason: command.reason,
      p_note: command.note ?? undefined,
    });

    if (error) {
      throw mapMovementError(error, 'Não foi possível registrar a baixa.');
    }

    return data ?? [];
  },

  async reverseMovement(movementId: string, note?: string | null): Promise<StockMovementRow> {
    const { data, error } = await supabase.rpc('reverse_movement', {
      p_movement_id: movementId,
      p_note: note ?? undefined,
    });

    if (error || !data) {
      throw mapMovementError(error ?? {}, 'Não foi possível estornar a baixa.');
    }

    return data;
  },
};

export const stockExitEngine = createStockExitEngine(supabaseStockExitGateway);

interface RawMovementWithJoin {
  id: string;
  entry_id: string;
  product_id: string;
  quantity: number;
  reason: MovementReason;
  unit_cost_snapshot: number;
  moved_at: string;
  note: string | null;
  reversed_of: string | null;
  created_at: string;
  products: {
    name: string;
    unit: ProductUnit;
  } | null;
}

export async function listStockMovements(
  filters: StockMovementFilters = {},
): Promise<StockMovementWithProduct[]> {
  let query = supabase
    .from('stock_movements')
    .select(
      'id, entry_id, product_id, quantity, reason, unit_cost_snapshot, moved_at, note, reversed_of, created_at, products(name, unit)',
    )
    .order('moved_at', { ascending: false })
    .order('created_at', { ascending: false });

  if (filters.productId) {
    query = query.eq('product_id', filters.productId);
  }

  if (filters.reason) {
    query = query.eq('reason', filters.reason);
  }

  if (filters.startDate) {
    query = query.gte('moved_at', `${filters.startDate}T00:00:00-03:00`);
  }

  if (filters.endDate) {
    query = query.lte('moved_at', `${filters.endDate}T23:59:59-03:00`);
  }

  const { data, error } = await query;

  if (error) {
    throw mapMovementError(error, 'Não foi possível carregar o histórico de baixas.');
  }

  const rows = (data ?? []) as unknown as RawMovementWithJoin[];
  const reversedIds = new Set<string>();
  for (const row of rows) {
    if (row.reversed_of) {
      reversedIds.add(row.reversed_of);
    }
  }

  return rows.map((row) => {
    const qty = Number(row.quantity);
    const unitCost = Number(row.unit_cost_snapshot);
    return {
      id: row.id,
      entry_id: row.entry_id,
      product_id: row.product_id,
      product_name: row.products?.name ?? 'Produto',
      unit: (row.products?.unit ?? 'unidade') as ProductUnit,
      quantity: qty,
      reason: row.reason,
      unit_cost_snapshot: unitCost,
      total_cost: Math.round(qty * unitCost * 100) / 100,
      moved_at: row.moved_at,
      note: row.note,
      reversed_of: row.reversed_of,
      is_reversed: reversedIds.has(row.id),
      created_at: row.created_at,
    };
  });
}
