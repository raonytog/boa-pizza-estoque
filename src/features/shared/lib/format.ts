import type { Enums } from '@/features/shared/types/database.types';

export type ProductUnit = Enums<'product_unit'>;

const TIME_ZONE = 'America/Sao_Paulo';

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const currencyUnitFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

const quantityFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3,
});

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const isoDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function formatBRL(value: number): string {
  return currencyFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatBRLUnit(value: number): string {
  return currencyUnitFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatUnitLabel(unit: ProductUnit): string {
  if (unit === 'kg') return 'kg';
  if (unit === 'l') return 'L';
  return 'lote';
}

export function formatUnitFullLabel(unit: ProductUnit): string {
  if (unit === 'kg') return 'Quilo (kg)';
  if (unit === 'l') return 'Litro (L)';
  return 'Lote (pacote, caixa ou un.)';
}

export function formatQuantity(value: number, unit: ProductUnit): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${quantityFormatter.format(safe)} ${formatUnitLabel(unit)}`;
}

export function parseDecimalInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Suporta formatos pt-BR (1.234,56 ou 12,5) e padrão ponto (12.50)
  const hasComma = trimmed.includes(',');
  const normalized = hasComma
    ? trimmed.replace(/\./g, '').replace(',', '.')
    : trimmed;

  if (!/^-?\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatNumberInput(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '';
  const rounded = Number(value.toFixed(maxDecimals));
  return rounded.toString().replace('.', ',');
}

export function getTodaySaoPauloISO(): string {
  return isoDateFormatter.format(new Date());
}

export function formatDateOnlyBR(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return isoDate;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

export function formatDateBR(date: Date | string): string {
  const parsed = typeof date === 'string' ? new Date(date) : date;
  return dateFormatter.format(parsed);
}

export function formatDateTimeBR(date: Date | string): string {
  const parsed = typeof date === 'string' ? new Date(date) : date;
  return dateTimeFormatter.format(parsed);
}

export function getDaysUntilISO(targetIsoDate: string): number {
  const todayIso = getTodaySaoPauloISO();
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(targetIsoDate.trim());
  if (!match) return 0;
  const [, y, m, d] = match;
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const targetUtc = Date.UTC(Number(y), Number(m) - 1, Number(d));
  return Math.round((targetUtc - todayUtc) / 86_400_000);
}
