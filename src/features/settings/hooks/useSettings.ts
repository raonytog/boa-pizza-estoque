import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dashboardQueryKey } from '@/features/stock/hooks/useStockMovements';
import { expiryAlertDaysQueryKey } from '@/features/stock/hooks/useStockEntries';
import {
  getAppSettings,
  listAuditLogs,
  updateExpiryAlertDays,
  type AuditLogFilters,
} from '@/features/settings/services/settingsService';

export const appSettingsQueryKey = ['app_settings'] as const;
export const auditLogsQueryKey = ['audit_log'] as const;

export function useAppSettings() {
  return useQuery({
    queryKey: appSettingsQueryKey,
    queryFn: getAppSettings,
  });
}

export function useUpdateExpiryAlertDays() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (days: number) => updateExpiryAlertDays(days),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appSettingsQueryKey });
      queryClient.invalidateQueries({ queryKey: expiryAlertDaysQueryKey });
      queryClient.invalidateQueries({ queryKey: dashboardQueryKey });
      queryClient.invalidateQueries({ queryKey: auditLogsQueryKey });
    },
  });
}

export function useAuditLogs(filters: AuditLogFilters) {
  return useQuery({
    queryKey: [...auditLogsQueryKey, filters],
    queryFn: () => listAuditLogs(filters),
  });
}
