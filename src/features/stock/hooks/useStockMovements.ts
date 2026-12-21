import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { productsQueryKey } from '@/features/products/hooks/useProducts';
import { stockEntriesQueryKey } from '@/features/stock/hooks/useStockEntries';
import type { ExitCommand } from '@/features/stock/domain/exitEngine';
import {
  listStockMovements,
  stockExitEngine,
  type StockMovementFilters,
} from '@/features/stock/services/stockMovementsService';

export const stockMovementsQueryKey = ['stock_movements'] as const;
export const dashboardQueryKey = ['dashboard'] as const;

function invalidateStockQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: stockMovementsQueryKey });
  queryClient.invalidateQueries({ queryKey: stockEntriesQueryKey });
  queryClient.invalidateQueries({ queryKey: productsQueryKey });
  queryClient.invalidateQueries({ queryKey: dashboardQueryKey });
}

export function useStockMovements(filters: StockMovementFilters = {}) {
  return useQuery({
    queryKey: [...stockMovementsQueryKey, filters],
    queryFn: () => listStockMovements(filters),
  });
}

export function useRegisterExit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: ExitCommand) => stockExitEngine.executeExit(command),
    onSuccess: () => invalidateStockQueries(queryClient),
  });
}

export function useReverseMovement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ movementId, note }: { movementId: string; note?: string | null }) =>
      stockExitEngine.reverseExit(movementId, note),
    onSuccess: () => invalidateStockQueries(queryClient),
  });
}

export function useReverseExitGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ movementIds, note }: { movementIds: string[]; note?: string | null }) =>
      stockExitEngine.reverseExitGroup(movementIds, note),
    onSuccess: () => invalidateStockQueries(queryClient),
  });
}
