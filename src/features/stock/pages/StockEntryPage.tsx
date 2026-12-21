import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ClipboardList, Package, PackagePlus, Search } from 'lucide-react';
import { useProductsWithStock } from '@/features/products/hooks/useProducts';
import { useCreateStockEntry } from '@/features/stock/hooks/useStockEntries';
import { StockEntriesNavTabs } from '@/features/stock/components/StockEntriesNavTabs';
import { createEntrySchema } from '@/features/stock/schemas/entrySchemas';
import {
  recalculateEntryPricing,
  type PriceAnchor,
  type PriceFieldEdited,
} from '@/features/stock/utils/entryPricing';
import {
  formatBRL,
  formatBRLUnit,
  formatDateOnlyBR,
  formatQuantity,
  formatUnitLabel,
  getTodaySaoPauloISO,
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

interface EntryReceipt {
  productName: string;
  quantity: number;
  unit: ProductUnit;
  totalCost: number;
  unitCost: number;
  purchasedAt: string;
  expiresAt: string | null;
  note: string | null;
}

export function StockEntryPage() {
  const [searchParams] = useSearchParams();
  const initialProductId = searchParams.get('produto') ?? '';

  const productsQuery = useProductsWithStock();
  const createEntry = useCreateStockEntry();

  const [productSearch, setProductSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState(initialProductId);
  const [quantityRaw, setQuantityRaw] = useState('');
  const [totalCostRaw, setTotalCostRaw] = useState('');
  const [unitCostRaw, setUnitCostRaw] = useState('');
  const [priceAnchor, setPriceAnchor] = useState<PriceAnchor>('total');
  const [purchasedAt, setPurchasedAt] = useState(() => getTodaySaoPauloISO());
  const [expiresAt, setExpiresAt] = useState('');
  const [note, setNote] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<EntryReceipt | null>(null);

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

  const handlePricingChange = (
    field: PriceFieldEdited,
    nextValue: string,
  ) => {
    const result = recalculateEntryPricing({
      quantityRaw: field === 'quantity' ? nextValue : quantityRaw,
      totalCostRaw: field === 'total' ? nextValue : totalCostRaw,
      unitCostRaw: field === 'unit' ? nextValue : unitCostRaw,
      edited: field,
      anchor: priceAnchor,
    });
    setQuantityRaw(result.quantityRaw);
    setTotalCostRaw(result.totalCostRaw);
    setUnitCostRaw(result.unitCostRaw);
    setPriceAnchor(result.anchor);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.quantity;
      delete next.total_cost;
      delete next.unit_cost;
      return next;
    });
  };

  const resetForm = () => {
    setSelectedProductId('');
    setProductSearch('');
    setQuantityRaw('');
    setTotalCostRaw('');
    setUnitCostRaw('');
    setPriceAnchor('total');
    setPurchasedAt(getTodaySaoPauloISO());
    setExpiresAt('');
    setNote('');
    setFieldErrors({});
    setSubmitError(null);
    setReceipt(null);
  };

  const parsedQty = parseDecimalInput(quantityRaw);
  const parsedTotal = parseDecimalInput(totalCostRaw);
  const parsedUnit = parseDecimalInput(unitCostRaw);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const schema = createEntrySchema(Boolean(selectedProduct?.tracks_expiry));
    const parsed = schema.safeParse({
      product_id: selectedProductId,
      quantity: quantityRaw,
      total_cost: totalCostRaw,
      unit_cost: unitCostRaw,
      purchased_at: purchasedAt,
      expires_at: expiresAt,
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
    const totalCost = parseDecimalInput(parsed.data.total_cost)!;
    const unitCost = parseDecimalInput(parsed.data.unit_cost)!;

    try {
      await createEntry.mutateAsync({
        product_id: parsed.data.product_id,
        quantity,
        total_cost: Math.round(totalCost * 100) / 100,
        unit_cost: Math.round(unitCost * 10000) / 10000,
        purchased_at: parsed.data.purchased_at,
        expires_at: parsed.data.expires_at ? parsed.data.expires_at : null,
        note: parsed.data.note ? parsed.data.note : null,
      });

      setReceipt({
        productName: selectedProduct?.product_name ?? 'Produto',
        quantity,
        unit: selectedProduct?.unit ?? 'unidade',
        totalCost: Math.round(totalCost * 100) / 100,
        unitCost: Math.round(unitCost * 10000) / 10000,
        purchasedAt: parsed.data.purchased_at,
        expiresAt: parsed.data.expires_at || null,
        note: parsed.data.note || null,
      });
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'Não foi possível registrar a entrada.',
      );
    }
  };

  if (receipt) {
    return (
      <div className="space-y-5">
        <StockEntriesNavTabs />

        <Card className="border-success/40">
          <CardHeader>
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-success/15 text-success">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </div>
            <CardTitle>Entrada registrada com sucesso!</CardTitle>
            <CardDescription>O lote já foi somado ao estoque atual.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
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
                <dt className="text-muted-foreground">Valor total pago</dt>
                <dd className="font-bold text-foreground">{formatBRL(receipt.totalCost)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">
                  Preço por {formatUnitLabel(receipt.unit)}
                </dt>
                <dd className="font-bold text-foreground">{formatBRLUnit(receipt.unitCost)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Data da compra</dt>
                <dd className="font-bold text-foreground">
                  {formatDateOnlyBR(receipt.purchasedAt)}
                </dd>
              </div>
              {receipt.expiresAt && (
                <div>
                  <dt className="text-muted-foreground">Validade</dt>
                  <dd className="font-bold text-foreground">
                    {formatDateOnlyBR(receipt.expiresAt)}
                  </dd>
                </div>
              )}
              {receipt.note && (
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">Observação</dt>
                  <dd className="font-medium text-foreground">{receipt.note}</dd>
                </div>
              )}
            </dl>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button onClick={resetForm} className="flex-1">
                <PackagePlus className="h-4 w-4" aria-hidden="true" />
                <span>Registrar outra entrada</span>
              </Button>
              <Link to="/entradas" className="flex-1">
                <Button variant="outline" className="w-full">
                  <ClipboardList className="h-4 w-4" aria-hidden="true" />
                  <span>Ver lotes registrados</span>
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Entrada de mercadoria</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Registre o que chegou de compra e o valor pago.
        </p>
      </div>

      <StockEntriesNavTabs />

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
              Para dar entrada de mercadoria, cadastre pelo menos um produto ativo antes.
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
                  aria-label="Buscar produto para entrada"
                  className="pl-10"
                />
              </div>

              {selectedProduct && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3.5 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="font-bold text-foreground">
                      Selecionado: {selectedProduct.product_name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Estoque atual:{' '}
                      {formatQuantity(selectedProduct.total_quantity, selectedProduct.unit)}
                      {selectedProduct.tracks_expiry ? ' • Exige validade' : ''}
                    </p>
                  </div>
                  <Badge variant="default">{formatUnitLabel(selectedProduct.unit)}</Badge>
                </div>
              )}

              <div
                role="radiogroup"
                aria-label="Lista de produtos"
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
                          setFieldErrors((prev) => {
                            const next = { ...prev };
                            delete next.product_id;
                            delete next.expires_at;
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
                            {item.category_name} • Saldo:{' '}
                            {formatQuantity(item.total_quantity, item.unit)}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-semibold">
                          {formatUnitLabel(item.unit)}
                        </span>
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
              <CardTitle className="text-lg">2. Quantidade e custo</CardTitle>
              <CardDescription>
                Digite o valor total pago <strong>ou</strong> o preço por unidade — o outro campo é
                calculado sozinho.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="entry-quantity">
                  Quantidade comprada{' '}
                  {selectedProduct ? `(${formatUnitLabel(selectedProduct.unit)})` : ''}
                </Label>
                <Input
                  id="entry-quantity"
                  inputMode="decimal"
                  placeholder="Ex.: 10"
                  value={quantityRaw}
                  onChange={(event) => handlePricingChange('quantity', event.target.value)}
                  disabled={createEntry.isPending}
                  aria-invalid={Boolean(fieldErrors.quantity)}
                />
                {selectedProduct?.unit === 'unidade' && (
                  <p className="rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-xs text-foreground">
                    Comprou em fardo/caixa? Informe o total de itens individuais (ex.: fardo com 6 =
                    quantidade 6).
                  </p>
                )}
                {fieldErrors.quantity && (
                  <p className="text-sm font-medium text-destructive" role="alert">
                    {fieldErrors.quantity}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="entry-total-cost">Valor total pago (R$)</Label>
                  <Input
                    id="entry-total-cost"
                    inputMode="decimal"
                    placeholder="Ex.: 85,00"
                    value={totalCostRaw}
                    onChange={(event) => handlePricingChange('total', event.target.value)}
                    disabled={createEntry.isPending}
                    aria-invalid={Boolean(fieldErrors.total_cost)}
                  />
                  {fieldErrors.total_cost && (
                    <p className="text-sm font-medium text-destructive" role="alert">
                      {fieldErrors.total_cost}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="entry-unit-cost">
                    Preço por {selectedProduct ? formatUnitLabel(selectedProduct.unit) : 'unidade'}{' '}
                    (R$)
                  </Label>
                  <Input
                    id="entry-unit-cost"
                    inputMode="decimal"
                    placeholder="Ex.: 8,50"
                    value={unitCostRaw}
                    onChange={(event) => handlePricingChange('unit', event.target.value)}
                    disabled={createEntry.isPending}
                    aria-invalid={Boolean(fieldErrors.unit_cost)}
                  />
                  {fieldErrors.unit_cost && (
                    <p className="text-sm font-medium text-destructive" role="alert">
                      {fieldErrors.unit_cost}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">3. Datas e observação</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="entry-purchased-at">Data da compra</Label>
                  <Input
                    id="entry-purchased-at"
                    type="date"
                    value={purchasedAt}
                    onChange={(event) => {
                      setPurchasedAt(event.target.value);
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.purchased_at;
                        return next;
                      });
                    }}
                    disabled={createEntry.isPending}
                    aria-invalid={Boolean(fieldErrors.purchased_at)}
                  />
                  {fieldErrors.purchased_at && (
                    <p className="text-sm font-medium text-destructive" role="alert">
                      {fieldErrors.purchased_at}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="entry-expires-at">
                    Validade{' '}
                    {selectedProduct?.tracks_expiry ? (
                      <span className="text-destructive">(obrigatória)</span>
                    ) : (
                      <span className="text-muted-foreground">(opcional)</span>
                    )}
                  </Label>
                  <Input
                    id="entry-expires-at"
                    type="date"
                    value={expiresAt}
                    onChange={(event) => {
                      setExpiresAt(event.target.value);
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.expires_at;
                        return next;
                      });
                    }}
                    disabled={createEntry.isPending}
                    aria-invalid={Boolean(fieldErrors.expires_at)}
                  />
                  {fieldErrors.expires_at && (
                    <p className="text-sm font-medium text-destructive" role="alert">
                      {fieldErrors.expires_at}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="entry-note">Observação (opcional)</Label>
                <Input
                  id="entry-note"
                  placeholder="Ex.: compra no mercado central, marca X"
                  maxLength={500}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  disabled={createEntry.isPending}
                />
                {fieldErrors.note && (
                  <p className="text-sm font-medium text-destructive" role="alert">
                    {fieldErrors.note}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {selectedProduct && parsedQty !== null && parsedQty > 0 && parsedTotal !== null && (
            <Card className="border-primary/35 bg-primary/5">
              <CardContent className="space-y-1 p-4 text-sm">
                <p className="font-bold text-foreground">Resumo da entrada</p>
                <p className="text-muted-foreground">
                  <strong className="text-foreground">
                    {formatQuantity(parsedQty, selectedProduct.unit)}
                  </strong>{' '}
                  de <strong className="text-foreground">{selectedProduct.product_name}</strong> por{' '}
                  <strong className="text-foreground">{formatBRL(parsedTotal)}</strong>
                  {parsedUnit !== null
                    ? ` (${formatBRLUnit(parsedUnit)} / ${formatUnitLabel(selectedProduct.unit)})`
                    : ''}
                  .
                </p>
              </CardContent>
            </Card>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={createEntry.isPending}>
            <PackagePlus className="h-5 w-5" aria-hidden="true" />
            <span>{createEntry.isPending ? 'Registrando...' : 'Confirmar entrada'}</span>
          </Button>
        </form>
      )}
    </div>
  );
}
