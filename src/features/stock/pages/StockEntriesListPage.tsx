import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Ban, CalendarClock, ClipboardList, PackagePlus, Search } from 'lucide-react';
import {
  useExpiryAlertDays,
  useStockEntries,
  useVoidStockEntry,
} from '@/features/stock/hooks/useStockEntries';
import type { StockEntryWithProduct } from '@/features/stock/services/stockEntriesService';
import { StockEntriesNavTabs } from '@/features/stock/components/StockEntriesNavTabs';
import { calculateBatchConsumption } from '@/features/stock/utils/entryPricing';
import {
  formatBRL,
  formatBRLUnit,
  formatDateBR,
  formatDateOnlyBR,
  formatQuantity,
  formatUnitLabel,
  getDaysUntilISO,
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
import { ProgressBar } from '@/features/shared/components/ui/ProgressBar';

export function StockEntriesListPage() {
  const [searchParams] = useSearchParams();
  const entriesQuery = useStockEntries();
  const alertDaysQuery = useExpiryAlertDays();
  const voidEntry = useVoidStockEntry();

  const [search, setSearch] = useState(() => searchParams.get('busca') ?? '');
  const [showVoided, setShowVoided] = useState(false);
  const [voidTarget, setVoidTarget] = useState<StockEntryWithProduct | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const alertDays = alertDaysQuery.data ?? 7;
  const entries = useMemo(() => entriesQuery.data ?? [], [entriesQuery.data]);

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (!showVoided && entry.voided_at) return false;
      if (query) {
        const matchesProduct = entry.product_name.toLowerCase().includes(query);
        const matchesCategory = entry.category_name.toLowerCase().includes(query);
        const matchesNote = (entry.note ?? '').toLowerCase().includes(query);
        if (!matchesProduct && !matchesCategory && !matchesNote) return false;
      }
      return true;
    });
  }, [entries, search, showVoided]);

  const handleConfirmVoid = async (note?: string) => {
    if (!voidTarget) return;
    setActionError(null);
    try {
      await voidEntry.mutateAsync({ entryId: voidTarget.id, note });
      setVoidTarget(null);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Não foi possível anular esta entrada.',
      );
      setVoidTarget(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Entradas (Lotes)</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Acompanhe cada compra, quanto já foi usado e a validade.
          </p>
        </div>

        <Link to="/entrada">
          <Button className="w-full sm:w-auto">
            <PackagePlus className="h-4 w-4" aria-hidden="true" />
            <span>Nova entrada</span>
          </Button>
        </Link>
      </div>

      <StockEntriesNavTabs />

      {entriesQuery.error && (
        <Alert variant="destructive" role="alert">
          {entriesQuery.error instanceof Error
            ? entriesQuery.error.message
            : 'Não foi possível carregar os lotes.'}
        </Alert>
      )}

      {actionError && (
        <Alert variant="destructive" role="alert">
          {actionError}
        </Alert>
      )}

      <Card>
        <CardContent className="space-y-3 pt-5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por produto ou observação..."
              aria-label="Buscar lote"
              className="pl-10"
            />
          </div>

          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={showVoided}
              onChange={(event) => setShowVoided(event.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Mostrar entradas anuladas</span>
          </label>
        </CardContent>
      </Card>

      {entriesQuery.isLoading ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Carregando lotes...
          </CardContent>
        </Card>
      ) : entries.length === 0 ? (
        <Card>
          <CardHeader>
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-primary">
              <ClipboardList className="h-6 w-6" aria-hidden="true" />
            </div>
            <CardTitle>Nenhuma entrada registrada ainda</CardTitle>
            <CardDescription>
              Registre sua primeira compra para acompanhar os lotes e o custo do estoque.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/entrada">
              <Button>
                <PackagePlus className="h-4 w-4" aria-hidden="true" />
                <span>Dar primeira entrada</span>
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : filteredEntries.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Nenhum lote encontrado com esses filtros.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredEntries.map((entry) => {
            const isVoided = Boolean(entry.voided_at);
            const canVoid =
              !isVoided && entry.quantity_remaining === entry.quantity_initial;
            const { consumed, consumedPercent } = calculateBatchConsumption(
              entry.quantity_initial,
              entry.quantity_remaining,
            );
            const daysUntilExpiry = entry.expires_at ? getDaysUntilISO(entry.expires_at) : null;
            const isExpired =
              !isVoided && entry.quantity_remaining > 0 && daysUntilExpiry !== null && daysUntilExpiry < 0;
            const isExpiring =
              !isVoided &&
              entry.quantity_remaining > 0 &&
              daysUntilExpiry !== null &&
              daysUntilExpiry >= 0 &&
              daysUntilExpiry <= alertDays;

            return (
              <Card key={entry.id} className={isVoided ? 'opacity-70' : undefined}>
                <CardContent className="space-y-3 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-bold leading-snug text-foreground">
                          {entry.product_name}
                        </h2>
                        {entry.category_name && <Badge variant="muted">{entry.category_name}</Badge>}
                        {isVoided && <Badge variant="destructive">Anulada</Badge>}
                        {isExpired && (
                          <Badge variant="destructive">
                            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                            Vencido
                          </Badge>
                        )}
                        {isExpiring && (
                          <Badge variant="warning">
                            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                            Vence em {daysUntilExpiry}d
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Comprado em {formatDateBR(entry.purchased_at)}
                        {entry.expires_at
                          ? ` • Validade: ${formatDateOnlyBR(entry.expires_at)}`
                          : ' • Sem validade'}
                      </p>
                    </div>

                    <div className="text-right text-sm">
                      <p className="font-bold text-foreground">{formatBRL(entry.total_cost)}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatBRLUnit(entry.unit_cost)} / {formatUnitLabel(entry.unit)}
                      </p>
                    </div>
                  </div>

                  {!isVoided && (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-muted-foreground">
                          Consumido: {formatQuantity(consumed, entry.unit)} ({consumedPercent}%)
                        </span>
                        <span className="font-bold text-foreground">
                          Saldo: {formatQuantity(entry.quantity_remaining, entry.unit)} de{' '}
                          {formatQuantity(entry.quantity_initial, entry.unit)}
                        </span>
                      </div>
                      <ProgressBar
                        value={consumedPercent}
                        label={`Consumo de ${entry.product_name}: ${consumedPercent}%`}
                      />
                    </div>
                  )}

                  {isVoided && (
                    <p className="text-xs font-medium text-muted-foreground">
                      Quantidade original: {formatQuantity(entry.quantity_initial, entry.unit)} •
                      Anulada em {formatDateBR(entry.voided_at!)}
                    </p>
                  )}

                  {entry.note && (
                    <p className="rounded-lg bg-muted/45 px-3 py-2 text-xs text-muted-foreground">
                      {entry.note}
                    </p>
                  )}

                  {canVoid && (
                    <div className="flex justify-end pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setVoidTarget(entry)}
                        className="text-destructive hover:bg-destructive/10"
                      >
                        <Ban className="h-4 w-4" aria-hidden="true" />
                        <span>Anular entrada</span>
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
        open={Boolean(voidTarget)}
        onClose={() => setVoidTarget(null)}
        onConfirm={handleConfirmVoid}
        title="Anular entrada?"
        description={
          voidTarget
            ? `Esta entrada de ${formatQuantity(voidTarget.quantity_initial, voidTarget.unit)} de "${voidTarget.product_name}" será marcada como anulada e sairá do estoque. Só é possível anular porque nada foi consumido.`
            : ''
        }
        confirmLabel="Confirmar anulação"
        variant="destructive"
        showNoteInput
        noteLabel="Motivo da anulação (opcional)"
        notePlaceholder="Ex.: valor ou quantidade digitados errado"
        isPending={voidEntry.isPending}
      />
    </div>
  );
}
