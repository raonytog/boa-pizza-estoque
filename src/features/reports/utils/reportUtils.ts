import {
  formatDateOnlyBR,
  formatUnitLabel,
  getTodaySaoPauloISO,
  type ProductUnit,
} from '@/features/shared/lib/format';

export type ReportPreset = '7d' | '30d' | 'month' | 'custom';

export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface CostBalanceSummary {
  opening_balance: number;
  purchases: number;
  consumption: number;
  losses: number;
  closing_balance: number;
}

export interface CostBalanceDailyRow {
  date: string;
  purchases: number;
  consumption: number;
  losses: number;
}

export interface CostBalanceCategoryRow {
  category_id: string;
  category_name: string;
  purchases: number;
  consumption: number;
  losses: number;
}

export interface CostBalanceProductRow {
  product_id: string;
  product_name: string;
  category_id: string;
  category_name: string;
  unit: ProductUnit;
  quantity_purchased: number;
  value_purchased: number;
  quantity_consumed: number;
  value_consumed: number;
  quantity_losses: number;
  value_losses: number;
  closing_quantity: number;
  closing_value: number;
  consumed_percent: number | null;
}

export interface CostBalanceReport {
  period: {
    start_date: string;
    end_date: string;
  };
  summary: CostBalanceSummary;
  daily: CostBalanceDailyRow[];
  by_category: CostBalanceCategoryRow[];
  by_product: CostBalanceProductRow[];
}

export type ProductSortKey =
  | 'product_name'
  | 'value_purchased'
  | 'value_consumed'
  | 'closing_value'
  | 'consumed_percent';

export type SortDirection = 'asc' | 'desc';

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function getDateRangeForPreset(
  preset: Exclude<ReportPreset, 'custom'>,
  todayIso: string = getTodaySaoPauloISO(),
): DateRange {
  if (preset === '7d') {
    return {
      startDate: shiftIsoDate(todayIso, -6),
      endDate: todayIso,
    };
  }
  if (preset === '30d') {
    return {
      startDate: shiftIsoDate(todayIso, -29),
      endDate: todayIso,
    };
  }
  return {
    startDate: `${todayIso.slice(0, 7)}-01`,
    endDate: todayIso,
  };
}

export function verifyBalanceIdentity(summary: CostBalanceSummary): boolean {
  const toCents = (value: number) => Math.round((value + Number.EPSILON) * 100);
  const expected =
    toCents(summary.opening_balance) +
    toCents(summary.purchases) -
    toCents(summary.consumption) -
    toCents(summary.losses);
  return expected === toCents(summary.closing_balance);
}

export function sortProductRows(
  rows: CostBalanceProductRow[],
  sortKey: ProductSortKey,
  direction: SortDirection,
): CostBalanceProductRow[] {
  const multiplier = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (sortKey === 'product_name') {
      return a.product_name.localeCompare(b.product_name, 'pt-BR') * multiplier;
    }
    if (sortKey === 'consumed_percent') {
      const aVal = a.consumed_percent ?? -1;
      const bVal = b.consumed_percent ?? -1;
      if (aVal === bVal) {
        return a.product_name.localeCompare(b.product_name, 'pt-BR');
      }
      return (aVal - bVal) * multiplier;
    }
    const diff = a[sortKey] - b[sortKey];
    if (diff === 0) {
      return a.product_name.localeCompare(b.product_name, 'pt-BR');
    }
    return diff * multiplier;
  });
}

function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  // Neutraliza injeção de fórmulas em planilhas (Excel/Sheets)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (neutralized.includes(';') || neutralized.includes('"') || neutralized.includes('\n')) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function csvDecimal(value: number, decimals = 2): string {
  return value.toFixed(decimals).replace('.', ',');
}

export function buildReportCsv(report: CostBalanceReport): string {
  const lines: string[] = [];
  const pushRow = (cells: Array<string | number | null | undefined>) => {
    lines.push(cells.map(escapeCsvCell).join(';'));
  };

  pushRow(['Boa Pizza Estoque - Balancete de Custos']);
  pushRow([
    'Período',
    `${formatDateOnlyBR(report.period.start_date)} a ${formatDateOnlyBR(report.period.end_date)}`,
  ]);
  lines.push('');

  pushRow(['BALANCETE DO PERÍODO (R$)']);
  pushRow(['Descrição', 'Valor (R$)']);
  pushRow(['Saldo inicial do estoque', csvDecimal(report.summary.opening_balance)]);
  pushRow(['(+) Compras (entradas)', csvDecimal(report.summary.purchases)]);
  pushRow(['(-) Consumo (uso)', csvDecimal(report.summary.consumption)]);
  pushRow(['(-) Perdas (vencimento/descarte/outros)', csvDecimal(report.summary.losses)]);
  pushRow(['(=) Saldo final do estoque', csvDecimal(report.summary.closing_balance)]);
  lines.push('');

  pushRow(['POR CATEGORIA']);
  pushRow(['Categoria', 'Compras (R$)', 'Consumo (R$)', 'Perdas (R$)']);
  if (report.by_category.length === 0) {
    pushRow(['Sem movimentação no período', '0,00', '0,00', '0,00']);
  } else {
    for (const cat of report.by_category) {
      pushRow([
        cat.category_name,
        csvDecimal(cat.purchases),
        csvDecimal(cat.consumption),
        csvDecimal(cat.losses),
      ]);
    }
  }
  lines.push('');

  pushRow(['POR PRODUTO']);
  pushRow([
    'Produto',
    'Categoria',
    'Unidade',
    'Qtd comprada',
    'Compras (R$)',
    'Qtd consumida',
    'Consumo (R$)',
    'Qtd perdas',
    'Perdas (R$)',
    'Saldo qtd',
    'Saldo (R$)',
    '% consumido das entradas',
  ]);
  if (report.by_product.length === 0) {
    pushRow(['Sem produtos com movimentação ou saldo no período']);
  } else {
    for (const prod of report.by_product) {
      pushRow([
        prod.product_name,
        prod.category_name,
        formatUnitLabel(prod.unit),
        csvDecimal(prod.quantity_purchased, 3),
        csvDecimal(prod.value_purchased),
        csvDecimal(prod.quantity_consumed, 3),
        csvDecimal(prod.value_consumed),
        csvDecimal(prod.quantity_losses, 3),
        csvDecimal(prod.value_losses),
        csvDecimal(prod.closing_quantity, 3),
        csvDecimal(prod.closing_value),
        prod.consumed_percent === null ? '-' : `${csvDecimal(prod.consumed_percent, 1)}%`,
      ]);
    }
  }

  return `\uFEFF${lines.join('\n')}`;
}

export function downloadReportCsv(report: CostBalanceReport): void {
  const csv = buildReportCsv(report);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `boa-pizza-balancete-${report.period.start_date}-a-${report.period.end_date}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
