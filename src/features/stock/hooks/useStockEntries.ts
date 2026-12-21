import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { productsQueryKey } from '@/features/products/hooks/useProducts';
import {
  createStockEntry,
  getExpiryAlertDays,
  listStockEntries,
  voidStockEntry,
  type StockEntryInput,
} from '@/features/stock/services/stockEntriesService';

export const stockEntriesQueryKey = ['stock_entries'] as const;
export const expiryAlertDaysQueryKey = ['app_settings', 'expiry_alert_days'] as const;

export function useStockEntries() {
  return useQuery({
    queryKey: stockEntriesQueryKey,
    queryFn: listStockEntries,
  });
}

export function useExpiryAlertDays() {
  return useQuery({
    queryKey: expiryAlertDaysQueryKey,
    queryFn: getExpiryAlertDays,
    staleTime: 5 * 60_000,
  });
}

export function useCreateStockEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: StockEntryInput) => createStockEntry(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: stockEntriesQueryKey });
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useVoidStockEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ entryId, note }: { entryId: string; note?: string }) =>
      voidStockEntry(entryId, note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: stockEntriesQueryKey });
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}
