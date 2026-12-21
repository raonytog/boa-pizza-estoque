import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, PackageMinus, Undo2 } from 'lucide-react';
import { useProductsWithStock } from '@/features/products/hooks/useProducts';
import { useReverseMovement, useStockMovements } from '@/features/stock/hooks/useStockMovements';
import type { StockMovementWithProduct } from '@/features/stock/services/stockMovementsService';
import { StockExitsNavTabs } from '@/features/stock/components/StockExitsNavTabs';
import {
  formatMovementReason,
  MOVEMENT_REASONS,
  type MovementReason,
} from '@/features/stock/schemas/exitSchemas';
import {
  formatBRL,
  formatBRLUnit,
  formatDateTimeBR,
  formatQuantity,
  formatUnitLabel,
  getTodaySaoPauloISO,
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
import { ConfirmDialog } from '@/features/shared/components/ui/ConfirmDialog';
import { Input } from '@/features/shared/components/ui/Input';
import { Label } from '@/features/shared/components/ui/Label';
import { Select } from '@/features/shared/components/ui/Select';

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function StockExitsHistoryPage() {
  const productsQuery = useProductsWithStock();
  const reverseMovement = useReverseMovement();

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [productId, setProductId] = useState('');
  const [reason, setReason] = useState<MovementReason | ''>('');

  const [reverseTarget, setReverseTarget] = useState<StockMovementWithProduct | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filters = useMemo(
    () => ({
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      productId: productId || undefined,
      reason: reason || undefined,
    }),
    [startDate, endDate, productId, reason],
  );

  const movementsQuery = useStockMovements(filters);
  const movements = useMemo(() => movementsQuery.data ?? [], [movementsQuery.data]);
  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);

  const applyPreset = (preset: 'all' | 'today' | '7d' | 'month') => {
    const today = getTodaySaoPauloISO();
    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'today') {
      setStartDate(today);
      setEndDate(today);
    } else if (preset === '7d') {
      setStartDate(shiftIsoDate(today, -6));
      setEndDate(today);
    } else {
      setStartDate(`${today.slice(0, 7)}-01`);
      setEndDate(today);
    }
  };

  const handleConfirmReverse = async (note?: string) => {
    if (!reverseTarget) return;
    setActionError(null);
    try {
      await reverseMovement.mutateAsync({ movementId: reverseTarget.id, note });
      setReverseTarget(null);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Não foi possível estornar esta baixa.',
      );
      setReverseTarget(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Histórico de baixas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Consulte saídas por período, produto ou motivo e estorne se precisar.
          </p>
        </div>

        <Link to="/baixa">
          <Button className="w-full sm:w-auto">
            <PackageMinus className="h-4 w-4" aria-hidden="true" />
            <span>Nova baixa</span>
          </Button>
        </Link>
      </div>

      <StockExitsNavTabs />

      {movementsQuery.error && (
        <Alert variant="destructive" role="alert">
          {movementsQuery.error instanceof Error
            ? movementsQuery.error.message
            : 'Não foi possível carregar o histórico.'}
        </Alert>
      )}

      {actionError && (
        <Alert variant="destructive" role="alert">
          {actionError}
        </Alert>
      )}

      <Card>
        <CardContent className="space-y-3 pt-5">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => applyPreset('all')}>
              Todos
            </Button>
            <Button variant="outline" size="sm" onClick={() => applyPreset('today')}>
              Hoje
            </Button>
            <Button variant="outline" size="sm" onClick={() => applyPreset('7d')}>
              7 dias
            </Button>
            <Button variant="outline" size="sm" onClick={() => applyPreset('month')}>
              Este mês
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="hist-start-date">De</Label>
              <Input
                id="hist-start-date"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="hist-end-date">Até</Label>
              <Input
                id="hist-end-date"
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="hist-product">Produto</Label>
              <Select
                id="hist-product"
                value={productId}
                onChange={(event) => setProductId(event.target.value)}
              >
                <option value="">Todos os produtos</option>
                {products.map((item) => (
                  <option key={item.product_id} value={item.product_id}>
                    {item.product_name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="hist-reason">Motivo</Label>
              <Select
                id="hist-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value as MovementReason | '')}
              >
                <option value="">Todos os motivos</option>
                {MOVEMENT_REASONS.map((option) => (
                  <option key={option} value={option}>
                    {formatMovementReason(option)}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {movementsQuery.isLoading ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Carregando histórico...
          </CardContent>
        </Card>
      ) : movements.length === 0 ? (
        <Card>
          <CardHeader>
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-primary">
              <History className="h-6 w-6" aria-hidden="true" />
            </div>
            <CardTitle>Nenhuma baixa encontrada</CardTitle>
            <CardDescription>
              Quando você registrar baixas de uso ou descarte, elas aparecerão aqui.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="space-y-3">
          {movements.map((movement) => {
            const isReversal = Boolean(movement.reversed_of);
            const canReverse = !isReversal && !movement.is_reversed;

            return (
              <Card
                key={movement.id}
                className={movement.is_reversed || isReversal ? 'opacity-80' : undefined}
              >
                <CardContent className="space-y-2.5 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-bold leading-snug text-foreground">
                          {movement.product_name}
                        </h2>
                        {isReversal ? (
                          <Badge variant="success">Estorno</Badge>
                        ) : (
                          <Badge
                            variant={
                              movement.reason === 'vencimento_descarte'
                                ? 'destructive'
                                : movement.reason === 'outro'
                                  ? 'warning'
                                  : 'default'
                            }
                          >
                            {formatMovementReason(movement.reason)}
                          </Badge>
                        )}
                        {movement.is_reversed && <Badge variant="muted">Estornada</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTimeBR(movement.moved_at)}
                      </p>
                    </div>

                    <div className="text-right text-sm">
                      <p className="font-bold text-foreground">
                        {movement.quantity > 0 ? '-' : '+'}
                        {formatQuantity(Math.abs(movement.quantity), movement.unit)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatBRL(Math.abs(movement.total_cost))} (
                        {formatBRLUnit(movement.unit_cost_snapshot)} /{' '}
                        {formatUnitLabel(movement.unit)})
                      </p>
                    </div>
                  </div>

                  {movement.note && (
                    <p className="rounded-lg bg-muted/45 px-3 py-2 text-xs text-muted-foreground">
                      {movement.note}
                    </p>
                  )}

                  {canReverse && (
                    <div className="flex justify-end pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setReverseTarget(movement)}
                        className="text-destructive hover:bg-destructive/10"
                      >
                        <Undo2 className="h-4 w-4" aria-hidden="true" />
                        <span>Estornar</span>
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        onConfirm={handleConfirmReverse}
        title="Estornar esta baixa?"
        description={
          reverseTarget
            ? `${formatQuantity(reverseTarget.quantity, reverseTarget.unit)} de "${reverseTarget.product_name}" será devolvido ao lote de origem. Um registro de estorno ficará salvo no histórico.`
            : ''
        }
        confirmLabel="Confirmar estorno"
        variant="destructive"
        showNoteInput
        noteLabel="Motivo do estorno (opcional)"
        notePlaceholder="Ex.: quantidade lançada errada"
        isPending={reverseMovement.isPending}
      />
    </div>
  );
}
