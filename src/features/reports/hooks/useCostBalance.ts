import { useQuery } from '@tanstack/react-query';
import { fetchCostBalanceReport } from '@/features/reports/services/reportsService';
import type { DateRange } from '@/features/reports/utils/reportUtils';

export function useCostBalance(period: DateRange | null) {
  return useQuery({
    queryKey: ['cost_balance', period?.startDate, period?.endDate],
    queryFn: () => fetchCostBalanceReport(period!.startDate, period!.endDate),
    enabled: Boolean(period),
    staleTime: 0,
  });
}
