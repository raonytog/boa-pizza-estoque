import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Download,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import { useCostBalance } from '@/features/reports/hooks/useCostBalance';
import {
  downloadReportCsv,
  getDateRangeForPreset,
  sortProductRows,
  type DateRange,
  type ProductSortKey,
  type ReportPreset,
  type SortDirection,
} from '@/features/reports/utils/reportUtils';
import {
  formatBRL,
  formatDateOnlyBR,
  formatQuantity,
} from '@/features/shared/lib/format';
import { Alert } from '@/features/shared/components/ui/Alert';
import { Badge } from '@/features/shared/components/ui/Badge';
import { Button } from '@/features/shared/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/features/shared/components/ui/Card';
import { Input } from '@/features/shared/components/ui/Input';
import { Label } from '@/features/shared/components/ui/Label';
import { Select } from '@/features/shared/components/ui/Select';

const PIE_COLORS = ['#744126', '#b84321', '#d2a167', '#3f6212', '#9d5836', '#664938'];

const PRESET_OPTIONS: Array<{ value: ReportPreset; label: string }> = [
  { value: '7d', label: 'Últimos 7 dias' },
  { value: '30d', label: 'Últimos 30 dias' },
  { value: 'month', label: 'Mês atual' },
  { value: 'custom', label: 'Personalizado' },
];

function formatShortDay(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  if (!m || !d) return isoDate;
  return `${d}/${m}`;
}

function formatAxisBRL(value: number): string {
  if (value >= 1000) return `R$${(value / 1000).toFixed(1)}k`;
  return `R$${Math.round(value)}`;
}

export function ReportsPage() {
  const initialRange = useMemo(() => getDateRangeForPreset('7d'), []);
  const [preset, setPreset] = useState<ReportPreset>('7d');
  const [draftStart, setDraftStart] = useState(initialRange.startDate);
  const [draftEnd, setDraftEnd] = useState(initialRange.endDate);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Só busca no banco quando o usuário clica em "Gerar relatório"
  const [requestedPeriod, setRequestedPeriod] = useState<DateRange | null>(null);

  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortKey, setSortKey] = useState<ProductSortKey>('value_consumed');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const reportQuery = useCostBalance(requestedPeriod);
  const report = reportQuery.data ?? null;

  const handlePresetChange = (nextPreset: ReportPreset) => {
    setPreset(nextPreset);
    setValidationError(null);
    if (nextPreset !== 'custom') {
      const range = getDateRangeForPreset(nextPreset);
      setDraftStart(range.startDate);
      setDraftEnd(range.endDate);
    }
  };

  const handleGenerate = (event: React.FormEvent) => {
    event.preventDefault();
    setValidationError(null);
    if (!draftStart || !draftEnd) {
      setValidationError('Informe a data inicial e a data final.');
      return;
    }
    if (draftStart > draftEnd) {
      setValidationError('A data inicial deve ser menor ou igual à data final.');
      return;
    }
    setCategoryFilter('');
    if (
      requestedPeriod &&
      requestedPeriod.startDate === draftStart &&
      requestedPeriod.endDate === draftEnd
    ) {
      reportQuery.refetch();
      return;
    }
    setRequestedPeriod({ startDate: draftStart, endDate: draftEnd });
  };

  const handleToggleSort = (key: ProductSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'product_name' ? 'asc' : 'desc');
    }
  };

  const dailyChartData = useMemo(
    () =>
      (report?.daily ?? []).map((item) => ({
        ...item,
        label: formatShortDay(item.date),
      })),
    [report],
  );

  const hasDailyActivity = useMemo(
    () => dailyChartData.some((d) => d.purchases > 0 || d.consumption > 0 || d.losses > 0),
    [dailyChartData],
  );

  const pieData = useMemo(
    () =>
      (report?.by_category ?? [])
        .filter((cat) => cat.consumption > 0)
        .map((cat) => ({
          name: cat.category_name,
          value: cat.consumption,
        })),
    [report],
  );

  const totalPieConsumption = useMemo(
    () => pieData.reduce((sum, item) => sum + item.value, 0),
    [pieData],
  );

  const filteredProducts = useMemo(() => {
    const base = report?.by_product ?? [];
    const byCat = categoryFilter
      ? base.filter((row) => row.category_id === categoryFilter)
      : base;
    return sortProductRows(byCat, sortKey, sortDir);
  }, [report, categoryFilter, sortKey, sortDir]);

  const isPeriodCompletelyEmpty =
    report !== null &&
    report.summary.opening_balance === 0 &&
    report.summary.purchases === 0 &&
    report.summary.consumption === 0 &&
    report.summary.losses === 0 &&
    report.summary.closing_balance === 0 &&
    report.by_product.length === 0;

  const renderSortIcon = (key: ProductSortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'asc' ? (
      <ArrowUp className="inline h-3.5 w-3.5" aria-hidden="true" />
    ) : (
      <ArrowDown className="inline h-3.5 w-3.5" aria-hidden="true" />
    );
  };

  return (
    <div className="space-y-5">
      <div className="print:hidden">
        <h1 className="text-2xl font-bold tracking-tight">Relatórios</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gere o balancete de custos sob demanda para o período que quiser.
        </p>
      </div>

      {/* Seletor de período (oculto na impressão) */}
      <Card className="print:hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Escolha o período</CardTitle>
          <CardDescription>
            O relatório só é calculado quando você tocar em &ldquo;Gerar relatório&rdquo;.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PRESET_OPTIONS.map((option) => (
                <Button
                  key={option.value}
                  variant={preset === option.value ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => handlePresetChange(option.value)}
                  aria-pressed={preset === option.value}
                  className="px-2.5"
                >
                  {option.label}
                </Button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="report-start">De</Label>
                <Input
                  id="report-start"
                  type="date"
                  value={draftStart}
                  onChange={(event) => {
                    setPreset('custom');
                    setDraftStart(event.target.value);
                    setValidationError(null);
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="report-end">Até</Label>
                <Input
                  id="report-end"
                  type="date"
                  value={draftEnd}
                  onChange={(event) => {
                    setPreset('custom');
                    setDraftEnd(event.target.value);
                    setValidationError(null);
                  }}
                />
              </div>
            </div>

            {validationError && (
              <Alert variant="destructive" role="alert">
                {validationError}
              </Alert>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={reportQuery.isFetching}>
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
              <span>{reportQuery.isFetching ? 'Gerando...' : 'Gerar relatório'}</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      {reportQuery.error && (
        <Alert variant="destructive" role="alert">
          {reportQuery.error instanceof Error
            ? reportQuery.error.message
            : 'Não foi possível gerar o relatório.'}
        </Alert>
      )}

      {!requestedPeriod && !report && (
        <Card className="print:hidden">
          <CardHeader>
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-primary">
              <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
            </div>
            <CardTitle>Pronto para gerar</CardTitle>
            <CardDescription>
              Selecione o período acima e clique em <strong>Gerar relatório</strong> para ver o
              balancete em R$, os gráficos e a tabela por produto.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {report && (
        <div className="space-y-5">
          {/* Cabeçalho visível apenas na impressão / PDF */}
          <div className="hidden items-center gap-3 border-b border-black/20 pb-3 print:flex">
            <img
              src="/brand/logo.png"
              alt="Logo Boa Pizza"
              width={48}
              height={48}
              className="h-12 w-12 rounded-full object-cover"
            />
            <div>
              <h1 className="text-xl font-bold text-black">
                Boa Pizza Estoque — Balancete de Custos
              </h1>
              <p className="text-sm text-black/75">
                Período: {formatDateOnlyBR(report.period.start_date)} a{' '}
                {formatDateOnlyBR(report.period.end_date)}
              </p>
            </div>
          </div>

          {/* Barra de ações (exportar / imprimir) */}
          <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
            <p className="text-sm font-medium text-muted-foreground">
              Período:{' '}
              <strong className="text-foreground">
                {formatDateOnlyBR(report.period.start_date)} a{' '}
                {formatDateOnlyBR(report.period.end_date)}
              </strong>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => downloadReportCsv(report)}>
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Exportar CSV</span>
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>Imprimir / PDF</span>
              </Button>
            </div>
          </div>

          {isPeriodCompletelyEmpty && (
            <Alert variant="info">
              Nenhuma movimentação nem saldo registrado neste período. Todos os valores estão
              zerados.
            </Alert>
          )}

          {/* Balancete do período em R$ */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Balancete do período (R$)</CardTitle>
              <CardDescription>
                Saldo inicial + Compras − Consumo − Perdas = Saldo final
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3.5 py-2.5">
                <span className="text-muted-foreground">Saldo inicial do estoque</span>
                <span className="font-bold text-foreground">
                  {formatBRL(report.summary.opening_balance)}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border bg-success/10 px-3.5 py-2.5">
                <span className="font-medium text-foreground">(+) Compras (entradas)</span>
                <span className="font-bold text-success">
                  {formatBRL(report.summary.purchases)}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3.5 py-2.5">
                <span className="font-medium text-foreground">(-) Consumo (uso)</span>
                <span className="font-bold text-primary">
                  {formatBRL(report.summary.consumption)}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border bg-destructive/10 px-3.5 py-2.5">
                <span className="font-medium text-foreground">
                  (-) Perdas (vencimento/descarte/outros)
                </span>
                <span className="font-bold text-destructive">
                  {formatBRL(report.summary.losses)}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border-2 border-primary bg-primary/10 px-3.5 py-3 text-base">
                <span className="font-bold text-foreground">(=) Saldo final do estoque</span>
                <span className="font-bold text-primary">
                  {formatBRL(report.summary.closing_balance)}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Gráficos */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Compras × Consumo por dia</CardTitle>
              </CardHeader>
              <CardContent>
                {!hasDailyActivity ? (
                  <p className="py-12 text-center text-sm text-muted-foreground">
                    Sem compras ou consumo neste período.
                  </p>
                ) : (
                  <div className="h-[260px] w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={dailyChartData}
                        margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11 }}
                          interval={dailyChartData.length > 14 ? 'preserveStartEnd' : 0}
                        />
                        <YAxis tickFormatter={formatAxisBRL} tick={{ fontSize: 11 }} width={52} />
                        <Tooltip
                          formatter={(value) => formatBRL(Number(value ?? 0))}
                          labelFormatter={(label) => `Dia ${String(label ?? '')}`}
                        />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar
                          dataKey="purchases"
                          name="Compras"
                          fill="#3f6212"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="consumption"
                          name="Consumo"
                          fill="#744126"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Custo consumido por categoria</CardTitle>
              </CardHeader>
              <CardContent>
                {pieData.length === 0 ? (
                  <p className="py-12 text-center text-sm text-muted-foreground">
                    Nenhum consumo registrado neste período.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="h-[220px] w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius="52%"
                            outerRadius="82%"
                            paddingAngle={2}
                          >
                            {pieData.map((entry, idx) => (
                              <Cell
                                key={entry.name}
                                fill={PIE_COLORS[idx % PIE_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value) => formatBRL(Number(value ?? 0))} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    <ul className="space-y-1.5 text-sm">
                      {pieData.map((item, idx) => {
                        const pct =
                          totalPieConsumption > 0
                            ? Math.round((item.value / totalPieConsumption) * 100)
                            : 0;
                        return (
                          <li key={item.name} className="flex items-center justify-between gap-2">
                            <span className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-3 w-3 shrink-0 rounded-full"
                                style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                                aria-hidden="true"
                              />
                              <span className="truncate font-medium text-foreground">
                                {item.name}
                              </span>
                            </span>
                            <span className="shrink-0 text-xs font-bold text-foreground">
                              {formatBRL(item.value)} ({pct}%)
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Detalhamento por categoria */}
          {report.by_category.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Resumo por categoria</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {report.by_category.map((cat) => (
                    <div
                      key={cat.category_id}
                      className="space-y-1 rounded-xl border border-border bg-muted/25 p-3.5 text-sm"
                    >
                      <p className="font-bold text-foreground">{cat.category_name}</p>
                      <p className="text-xs text-muted-foreground">
                        Compras: <strong className="text-foreground">{formatBRL(cat.purchases)}</strong>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Consumo: <strong className="text-foreground">{formatBRL(cat.consumption)}</strong>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Perdas: <strong className="text-foreground">{formatBRL(cat.losses)}</strong>
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Tabela por produto (cards no celular, tabela no desktop e impressão) */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-lg">Detalhamento por produto</CardTitle>
                  <CardDescription>{filteredProducts.length} item(ns)</CardDescription>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 print:hidden">
                  <Select
                    value={categoryFilter}
                    onChange={(event) => setCategoryFilter(event.target.value)}
                    aria-label="Filtrar tabela por categoria"
                  >
                    <option value="">Todas as categorias</option>
                    {report.by_category.map((cat) => (
                      <option key={cat.category_id} value={cat.category_id}>
                        {cat.category_name}
                      </option>
                    ))}
                  </Select>

                  <Select
                    value={`${sortKey}:${sortDir}`}
                    onChange={(event) => {
                      const [nextKey, nextDir] = event.target.value.split(':') as [
                        ProductSortKey,
                        SortDirection,
                      ];
                      setSortKey(nextKey);
                      setSortDir(nextDir);
                    }}
                    aria-label="Ordenar produtos"
                  >
                    <option value="value_consumed:desc">Maior consumo (R$)</option>
                    <option value="value_consumed:asc">Menor consumo (R$)</option>
                    <option value="value_purchased:desc">Maior compra (R$)</option>
                    <option value="closing_value:desc">Maior saldo (R$)</option>
                    <option value="consumed_percent:desc">Maior % consumido</option>
                    <option value="product_name:asc">Nome (A-Z)</option>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filteredProducts.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Nenhum produto com movimentação ou saldo neste período.
                </p>
              ) : (
                <>
                  {/* Celular: cartões empilhados sem rolagem horizontal */}
                  <div className="space-y-3 md:hidden print:hidden">
                    {filteredProducts.map((row) => (
                      <div
                        key={row.product_id}
                        className="space-y-2 rounded-xl border border-border bg-card p-3.5 text-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-bold text-foreground">{row.product_name}</p>
                            <Badge variant="muted">{row.category_name}</Badge>
                          </div>
                          <span className="text-xs font-bold text-primary">
                            {row.consumed_percent === null
                              ? 'Sem compras no período'
                              : `${row.consumed_percent.toFixed(1).replace('.', ',')}% consumido`}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                          <div>
                            <p className="text-muted-foreground">Comprado</p>
                            <p className="font-bold text-foreground">
                              {formatQuantity(row.quantity_purchased, row.unit)}
                            </p>
                            <p className="text-muted-foreground">
                              {formatBRL(row.value_purchased)}
                            </p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Consumido</p>
                            <p className="font-bold text-foreground">
                              {formatQuantity(row.quantity_consumed, row.unit)}
                            </p>
                            <p className="text-muted-foreground">
                              {formatBRL(row.value_consumed)}
                            </p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Saldo</p>
                            <p className="font-bold text-foreground">
                              {formatQuantity(row.closing_quantity, row.unit)}
                            </p>
                            <p className="text-muted-foreground">
                              {formatBRL(row.closing_value)}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop e Impressão: tabela ordenável */}
                  <div className="hidden overflow-x-auto md:block print:block">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-border text-xs font-semibold text-muted-foreground">
                          <th className="py-2.5 pr-3">
                            <button
                              type="button"
                              onClick={() => handleToggleSort('product_name')}
                              className="cursor-pointer hover:text-foreground"
                            >
                              Produto {renderSortIcon('product_name')}
                            </button>
                          </th>
                          <th className="py-2.5 pr-3">Categoria</th>
                          <th className="py-2.5 pr-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleSort('value_purchased')}
                              className="cursor-pointer hover:text-foreground"
                            >
                              Comprado {renderSortIcon('value_purchased')}
                            </button>
                          </th>
                          <th className="py-2.5 pr-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleSort('value_consumed')}
                              className="cursor-pointer hover:text-foreground"
                            >
                              Consumido {renderSortIcon('value_consumed')}
                            </button>
                          </th>
                          <th className="py-2.5 pr-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleSort('closing_value')}
                              className="cursor-pointer hover:text-foreground"
                            >
                              Saldo {renderSortIcon('closing_value')}
                            </button>
                          </th>
                          <th className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleSort('consumed_percent')}
                              className="cursor-pointer hover:text-foreground"
                            >
                              % consumido {renderSortIcon('consumed_percent')}
                            </button>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredProducts.map((row) => (
                          <tr key={row.product_id}>
                            <td className="py-2.5 pr-3 font-semibold text-foreground">
                              {row.product_name}
                            </td>
                            <td className="py-2.5 pr-3 text-muted-foreground">
                              {row.category_name}
                            </td>
                            <td className="py-2.5 pr-3 text-right">
                              <div className="font-medium text-foreground">
                                {formatQuantity(row.quantity_purchased, row.unit)}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {formatBRL(row.value_purchased)}
                              </div>
                            </td>
                            <td className="py-2.5 pr-3 text-right">
                              <div className="font-medium text-foreground">
                                {formatQuantity(row.quantity_consumed, row.unit)}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {formatBRL(row.value_consumed)}
                              </div>
                            </td>
                            <td className="py-2.5 pr-3 text-right">
                              <div className="font-medium text-foreground">
                                {formatQuantity(row.closing_quantity, row.unit)}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {formatBRL(row.closing_value)}
                              </div>
                            </td>
                            <td className="py-2.5 text-right font-semibold text-foreground">
                              {row.consumed_percent === null
                                ? '—'
                                : `${row.consumed_percent.toFixed(1).replace('.', ',')}%`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
