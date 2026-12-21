import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  History,
  PackageMinus,
  PackagePlus,
  Wallet,
} from 'lucide-react';
import { useDashboard } from '@/features/reports/hooks/useDashboard';
import { formatMovementReason } from '@/features/stock/schemas/exitSchemas';
import {
  formatBRL,
  formatDateOnlyBR,
  formatDateTimeBR,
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

export function DashboardPage() {
  const { data, isLoading, error } = useDashboard();

  const expiredCount =
    data?.expiringBatches.filter((batch) => batch.status === 'vencido').length ?? 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Início</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Resumo rápido e alertas do estoque da Boa Pizza.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link to="/entrada" className="block">
          <Button size="lg" variant="default" className="w-full justify-start gap-3">
            <PackagePlus className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Entrada de mercadoria</span>
          </Button>
        </Link>
        <Link to="/baixa" className="block">
          <Button size="lg" variant="accent" className="w-full justify-start gap-3">
            <PackageMinus className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Dar baixa</span>
          </Button>
        </Link>
      </div>

      {error && (
        <Alert variant="destructive" role="alert">
          {error instanceof Error ? error.message : 'Não foi possível carregar o painel.'}
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3.5 p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Wallet className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Valor em estoque</p>
              <p className="truncate text-xl font-bold text-foreground">
                {isLoading ? '...' : formatBRL(data?.totalStockValue ?? 0)}
              </p>
              <p className="text-xs text-muted-foreground">
                {data?.activeProductsCount ?? 0} produto(s) ativo(s)
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className={(data?.lowStockAlerts.length ?? 0) > 0 ? 'border-accent/50' : undefined}>
          <CardContent className="flex items-center gap-3.5 p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Estoque baixo</p>
              <p className="text-xl font-bold text-foreground">
                {isLoading ? '...' : (data?.lowStockAlerts.length ?? 0)}
              </p>
              <p className="text-xs text-muted-foreground">abaixo do limite</p>
            </div>
          </CardContent>
        </Card>

        <Card className={(data?.expiringBatches.length ?? 0) > 0 ? 'border-destructive/40' : undefined}>
          <CardContent className="flex items-center gap-3.5 p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <CalendarClock className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">
                Validade ({data?.expiryAlertDays ?? 7}d)
              </p>
              <p className="text-xl font-bold text-foreground">
                {isLoading ? '...' : (data?.expiringBatches.length ?? 0)}
              </p>
              <p className="text-xs text-muted-foreground">
                {expiredCount > 0 ? `${expiredCount} vencido(s)` : 'nenhum vencido'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-lg">Itens com estoque baixo</CardTitle>
            <Badge variant={(data?.lowStockAlerts.length ?? 0) > 0 ? 'warning' : 'success'}>
              {data?.lowStockAlerts.length ?? 0}
            </Badge>
          </div>
          <CardDescription>Toque em um item para registrar uma nova compra.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-3 text-sm text-muted-foreground">Carregando alertas...</p>
          ) : (data?.lowStockAlerts.length ?? 0) === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">
              Tudo certo! Nenhum item abaixo do limite.
            </p>
          ) : (
            <ul className="space-y-2">
              {data!.lowStockAlerts.map((item) => (
                <li key={item.product_id}>
                  <Link
                    to={`/entrada?produto=${item.product_id}`}
                    className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-foreground">
                        {item.product_name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Saldo: {formatQuantity(item.total_quantity, item.unit)} • Limite:{' '}
                        {formatQuantity(item.effective_alert_threshold, item.unit)}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-lg">
              Lotes vencidos e vencendo em {data?.expiryAlertDays ?? 7} dias
            </CardTitle>
            <Badge variant={(data?.expiringBatches.length ?? 0) > 0 ? 'destructive' : 'success'}>
              {data?.expiringBatches.length ?? 0}
            </Badge>
          </div>
          <CardDescription>Toque em um lote para abrir em Entradas.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-3 text-sm text-muted-foreground">Carregando validades...</p>
          ) : (data?.expiringBatches.length ?? 0) === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">
              Nenhum lote vencido ou vencendo nos próximos {data?.expiryAlertDays ?? 7} dias.
            </p>
          ) : (
            <ul className="space-y-2">
              {data!.expiringBatches.map((batch) => (
                <li key={batch.entry_id}>
                  <Link
                    to={`/entradas?busca=${encodeURIComponent(batch.product_name)}`}
                    className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-foreground">
                          {batch.product_name}
                        </p>
                        <Badge variant={batch.status === 'vencido' ? 'destructive' : 'warning'}>
                          {batch.status === 'vencido'
                            ? 'Vencido'
                            : `Vence em ${batch.days_until_expiry}d`}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatQuantity(batch.quantity_remaining, batch.unit)} • Validade:{' '}
                        {formatDateOnlyBR(batch.expires_at)}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" aria-hidden="true" />
              <CardTitle className="text-lg">Últimas movimentações</CardTitle>
            </div>
            <Link
              to="/baixas"
              className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              Ver todas
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-3 text-sm text-muted-foreground">Carregando movimentações...</p>
          ) : (data?.recentMovements.length ?? 0) === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">Nenhuma movimentação ainda.</p>
          ) : (
            <ul className="space-y-2">
              {data!.recentMovements.map((mov) => {
                const isReversal = Boolean(mov.reversed_of);
                return (
                  <li
                    key={mov.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-foreground">{mov.product_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {isReversal ? 'Estorno' : formatMovementReason(mov.reason)} •{' '}
                        {formatDateTimeBR(mov.moved_at)}
                      </p>
                    </div>
                    <Badge variant={isReversal ? 'success' : 'muted'}>
                      {mov.quantity > 0 ? '-' : '+'}
                      {formatQuantity(Math.abs(mov.quantity), mov.unit)}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
