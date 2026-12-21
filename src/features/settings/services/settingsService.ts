import { supabase } from '@/features/shared/lib/supabase';
import type { Tables } from '@/features/shared/types/database.types';

export type AuditLogRow = Tables<'audit_log'>;

export interface AuditLogFilters {
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  action?: 'INSERT' | 'UPDATE' | 'DELETE' | 'PASSWORD_CHANGE' | '';
  tableName?: string;
}

export async function getAppSettings(): Promise<{ expiry_alert_days: number; updated_at: string }> {
  const { data, error } = await supabase
    .from('app_settings')
    .select('expiry_alert_days, updated_at')
    .maybeSingle();

  if (error) {
    throw new Error('Não foi possível carregar as configurações.');
  }

  return {
    expiry_alert_days: data?.expiry_alert_days ?? 7,
    updated_at: data?.updated_at ?? '',
  };
}

export async function updateExpiryAlertDays(days: number): Promise<void> {
  const { error } = await supabase
    .from('app_settings')
    .update({ expiry_alert_days: days })
    .eq('id', true);

  if (error) {
    throw new Error('Não foi possível salvar os dias de alerta de validade.');
  }
}

export async function listAuditLogs(filters: AuditLogFilters = {}): Promise<AuditLogRow[]> {
  let query = supabase
    .from('audit_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (filters.action) {
    query = query.eq('action', filters.action);
  }

  if (filters.tableName) {
    query = query.eq('table_name', filters.tableName);
  }

  if (filters.startDate) {
    query = query.gte('created_at', `${filters.startDate}T00:00:00-03:00`);
  }

  if (filters.endDate) {
    query = query.lte('created_at', `${filters.endDate}T23:59:59-03:00`);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error('Não foi possível carregar o histórico de auditoria.');
  }

  return data ?? [];
}
