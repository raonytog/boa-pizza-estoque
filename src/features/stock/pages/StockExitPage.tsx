import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  History,
  Package,
  PackageMinus,
  Search,
  Undo2,
} from 'lucide-react';
import { useProductsWithStock } from '@/features/products/hooks/useProducts';
import { useRegisterExit, useReverseExitGroup } from '@/features/stock/hooks/useStockMovements';
import { StockExitsNavTabs } from '@/features/stock/components/StockExitsNavTabs';
import {
  exitFormSchema,
  formatMovementReason,
  MOVEMENT_REASONS,
  type MovementReason,
} from '@/features/stock/schemas/exitSchemas';
import {
  formatBRL,
  formatQuantity,
  formatUnitLabel,
  parseDecimalInput,
  type ProductUnit,
} from '@/features/shared/lib/format';
import { cn } from '@/features/shared/lib/utils';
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

interface ExitReceipt {
  movementIds: string[];
  productName: string;
  unit: ProductUnit;
  quantity: number;
  totalCost: number;
  batchesAffected: number;
  reason: MovementReason;
  note: string | null;
  undone: boolean;
}

const reasonDescriptions: Record<MovementReason, string> = {
  uso: 'Saída normal para preparo',
  vencimento_descarte: 'Estragou, venceu ou foi descartado',
  outro: 'Quebra, brinde ou outro motivo',
};

export function StockExitPage() {
  const [searchParams] = useSearchParams();
  const initialProductId = searchParams.get('produto') ?? '';
  const initialReasonParam = searchParams.get('motivo');
  const initialReason: MovementReason =
    initialReasonParam === 'vencimento_descarte' || initialReasonParam === 'outro'
      ? initialReasonParam
      : 'uso';

  const productsQuery = useProductsWithStock();
  const registerExit = useRegisterExit();
  const reverseExitGroup = useReverseExitGroup();

  const [productSearch, setProductSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState(initialProductId);
  const [quantityRaw, setQuantityRaw] = useState('');
  const [reason, setReason] = useState<MovementReason>(initialReason);
  const [note, setNote] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ExitReceipt | null>(null);
  const [undoError, setUndoError] = useState<string | null>(null);

  const activeProducts = useMemo(
    () => (productsQuery.data ?? []).filter((item) => item.active),
    [productsQuery.data],
  );

  const selectedProduct = useMemo(
    () => activeProducts.find((item) => item.product_id === selectedProductId) ?? null,
    [activeProducts, selectedProductId],
  );

  const filteredProducts = useMemo(() => {
    const query = productSearch.trim().toLowerCase();
    if (!query) return activeProducts;
    return activeProducts.filter(
      (item) =>
        item.product_name.toLowerCase().includes(query) ||
        item.category_name.toLowerCase().includes(query),
    );
  }, [activeProducts, productSearch]);

  const resetForm = () => {
    setSelectedProductId('');
    setProductSearch('');
    setQuantityRaw('');
    setReason('uso');
    setNote('');
    setFieldErrors({});
    setSubmitError(null);
    setUndoError(null);
    setReceipt(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setFieldErrors({});
    setUndoError(null);

    const parsed = exitFormSchema.safeParse({
      product_id: selectedProductId,
      quantity: quantityRaw,
      reason,
      note,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    const quantity = parseDecimalInput(parsed.data.quantity)!;

    try {
      const result = await registerExit.mutateAsync({
        productId: parsed.data.product_id,
        quantity,
        reason: parsed.data.reason,
        note: parsed.data.note || null,
        source: 'manual',
      });

      setReceipt({
        movementIds: result.movements.map((item) => item.id),
        productName: selectedProduct?.product_name ?? 'Produto',
        unit: selectedProduct?.unit ?? 'unidade',
        quantity: result.totalQuantity,
        totalCost: result.totalCost,
        batchesAffected: result.batchesAffected,
        reason: parsed.data.reason,
        note: parsed.data.note || null,
        undone: false,
      });
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'Não foi possível registrar a baixa.',
      );
    }
  };

  const handleUndo = async () => {
    if (!receipt || receipt.undone) return;
    setUndoError(null);
    try {
      await reverseExitGroup.mutateAsync({
        movementIds: receipt.movementIds,
        note: 'Desfeito logo após o lançamento',
      });
      setReceipt((prev) => (prev ? { ...prev, undone: true } : null));
    } catch (error) {
      setUndoError(
        error instanceof Error ? error.message : 'Não foi possível desfazer esta baixa.',
      );
    }
  };

  if (receipt) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dar baixa</h1>
        </div>

        <StockExitsNavTabs />

        {receipt.undone ? (
          <Card className="border-primary/40">
            <CardHeader>
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <Undo2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <CardTitle>Baixa desfeita!</CardTitle>
              <CardDescription>
                {formatQuantity(receipt.quantity, receipt.unit)} de{' '}
                <strong>{receipt.productName}</strong> voltou para o estoque.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 sm:flex-row">
              <Button onClick={resetForm} className="flex-1">
                <PackageMinus className="h-4 w-4" aria-hidden="true" />
                <span>Nova baixa</span>
              </Button>
              <Link to="/baixas" className="flex-1">
                <Button variant="outline" className="w-full">
                  <History className="h-4 w-4" aria-hidden="true" />
                  <span>Ver histórico</span>
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-success/40">
            <CardHeader>
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-success/15 text-success">
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <CardTitle>Baixa registrada!</CardTitle>
              <CardDescription>
                O sistema já descontou primeiro dos lotes com validade mais próxima.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {undoError && (
                <Alert variant="destructive" role="alert">
                  {undoError}
                </Alert>
              )}

              <dl className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/35 p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Produto</dt>
                  <dd className="font-bold text-foreground">{receipt.productName}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Quantidade</dt>
                  <dd className="font-bold text-foreground">
                    {formatQuantity(receipt.quantity, receipt.unit)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Motivo</dt>
                  <dd className="font-bold text-foreground">
                    {formatMovementReason(receipt.reason)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Custo desta baixa</dt>
                  <dd className="font-bold text-foreground">{formatBRL(receipt.totalCost)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Lotes usados</dt>
                  <dd className="font-bold text-foreground">
                    {receipt.batchesAffected}{' '}
                    {receipt.batchesAffected === 1 ? 'lote' : 'lotes'}
                  </dd>
                </div>
                {receipt.note && (
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">Observação</dt>
                    <dd className="font-medium text-foreground">{receipt.note}</dd>
                  </div>
                )}
              </dl>

              <Button
                variant="outline"
                size="lg"
                onClick={handleUndo}
                disabled={reverseExitGroup.isPending}
                className="w-full border-destructive/40 text-destructive hover:bg-destructive/10"
              >
                <Undo2 className="h-5 w-5" aria-hidden="true" />
                <span>
                  {reverseExitGroup.isPending ? 'Desfazendo...' : 'Desfazer baixa (estornar)'}
                </span>
              </Button>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button onClick={resetForm} className="flex-1">
                  <PackageMinus className="h-4 w-4" aria-hidden="true" />
                  <span>Dar outra baixa</span>
                </Button>
                <Link to="/baixas" className="flex-1">
                  <Button variant="outline" className="w-full">
                    <History className="h-4 w-4" aria-hidden="true" />
                    <span>Ver histórico</span>
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dar baixa</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Registre produtos usados na cozinha ou perdidos/vencidos.
        </p>
      </div>

      <StockExitsNavTabs />

      {productsQuery.error && (
        <Alert variant="destructive" role="alert">
          {productsQuery.error instanceof Error
            ? productsQuery.error.message
            : 'Não foi possível carregar os produtos.'}
        </Alert>
      )}

      {submitError && (
        <Alert variant="destructive" role="alert">
          {submitError}
        </Alert>
      )}

      {!productsQuery.isLoading && activeProducts.length === 0 ? (
        <Card>
          <CardHeader>
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-primary">
              <Package className="h-6 w-6" aria-hidden="true" />
            </div>
            <CardTitle>Nenhum produto ainda. Cadastre o primeiro</CardTitle>
            <CardDescription>
              Para dar baixa no estoque, cadastre e dê entrada nos produtos primeiro.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/produtos">
              <Button>Ir para Produtos</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">1. Escolha o produto</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={productSearch}
                  onChange={(event) => setProductSearch(event.target.value)}
                  placeholder="Buscar produto rápido..."
                  aria-label="Buscar produto para baixa"
                  className="pl-10"
                />
              </div>

              {selectedProduct && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3.5 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-bold text-foreground">{selectedProduct.product_name}</p>
                    <p className="text-xs text-muted-foreground">Estoque disponível agora</p>
                  </div>
                  <p className="text-lg font-bold text-primary">
                    {formatQuantity(selectedProduct.total_quantity, selectedProduct.unit)}
                  </p>
                </div>
              )}

              <div
                role="radiogroup"
                aria-label="Lista de produtos para baixa"
                className="max-h-56 space-y-1.5 overflow-y-auto pr-1"
              >
                {filteredProducts.length === 0 ? (
                  <p className="py-3 text-center text-sm text-muted-foreground">
                    Nenhum produto encontrado.
                  </p>
                ) : (
                  filteredProducts.map((item) => {
                    const selected = item.product_id === selectedProductId;
                    return (
                      <button
                        key={item.product_id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          setSelectedProductId(item.product_id);
                          setSubmitError(null);
                          setFieldErrors((prev) => {
                            const next = { ...prev };
                            delete next.product_id;
                            return next;
                          });
                        }}
                        className={cn(
                          'flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                          selected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card text-foreground hover:bg-muted',
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{item.product_name}</p>
                          <p
                            className={cn(
                              'truncate text-xs',
                              selected ? 'text-primary-foreground/85' : 'text-muted-foreground',
                            )}
                          >
                            {item.category_name}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {item.is_low_stock && !selected && (
                            <Badge variant="warning">Baixo</Badge>
                          )}
                          <span className="text-xs font-bold">
                            {formatQuantity(item.total_quantity, item.unit)}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {fieldErrors.product_id && (
                <p className="text-sm font-medium text-destructive" role="alert">
                  {fieldErrors.product_id}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">2. Quantidade e motivo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="exit-quantity">
                  Quantidade a baixar{' '}
                  {selectedProduct ? `(${formatUnitLabel(selectedProduct.unit)})` : ''}
                </Label>
                <Input
                  id="exit-quantity"
                  inputMode="decimal"
                  placeholder="Ex.: 2"
                  value={quantityRaw}
                  onChange={(event) => {
                    setQuantityRaw(event.target.value);
                    setSubmitError(null);
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.quantity;
                      return next;
                    });
                  }}
                  disabled={registerExit.isPending}
                  aria-invalid={Boolean(fieldErrors.quantity)}
                />
                {fieldErrors.quantity && (
                  <p className="text-sm font-medium text-destructive" role="alert">
                    {fieldErrors.quantity}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label id="exit-reason-label">Motivo da baixa</Label>
                <div
                  role="radiogroup"
                  aria-labelledby="exit-reason-label"
                  className="grid grid-cols-1 gap-2"
                >
                  {MOVEMENT_REASONS.map((option) => {
                    const selected = reason === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={registerExit.isPending}
                        onClick={() => setReason(option)}
                        className={cn(
                          'flex min-h-12 w-full cursor-pointer flex-col items-start justify-center rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                          selected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card text-foreground hover:bg-muted',
                        )}
                      >
                        <span className="text-sm font-bold leading-tight">
                          {formatMovementReason(option)}
                        </span>
                        <span
                          className={cn(
                            'text-xs leading-tight',
                            selected ? 'text-primary-foreground/85' : 'text-muted-foreground',
                          )}
                        >
                          {reasonDescriptions[option]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exit-note">Observação (opcional)</Label>
                <Input
                  id="exit-note"
                  placeholder="Ex.: produção de sexta à noite"
                  maxLength={500}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  disabled={registerExit.isPending}
                />
              </div>
            </CardContent>
          </Card>

          <Button type="submit" size="lg" className="w-full" disabled={registerExit.isPending}>
            <PackageMinus className="h-5 w-5" aria-hidden="true" />
            <span>{registerExit.isPending ? 'Registrando baixa...' : 'Confirmar baixa'}</span>
          </Button>
        </form>
      )}
    </div>
  );
}
