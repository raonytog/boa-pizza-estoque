import { useQuery } from '@tanstack/react-query';
import { dashboardQueryKey } from '@/features/stock/hooks/useStockMovements';
import { fetchDashboardSummary } from '@/features/reports/services/dashboardService';

export function useDashboard() {
  return useQuery({
    queryKey: dashboardQueryKey,
    queryFn: fetchDashboardSummary,
  });
}
