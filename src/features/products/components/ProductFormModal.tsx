import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  PRODUCT_UNITS,
  productSchema,
  suggestUnitForCategory,
  type ProductFormValues,
} from '@/features/products/schemas/productSchemas';
import { useCreateProduct, useUpdateProduct } from '@/features/products/hooks/useProducts';
import type { CategoryRow, ProductWithStock } from '@/features/products/services/productsService';
import {
  formatNumberInput,
  formatUnitLabel,
  parseDecimalInput,
  type ProductUnit,
} from '@/features/shared/lib/format';
import { cn } from '@/features/shared/lib/utils';
import { Alert } from '@/features/shared/components/ui/Alert';
import { Button } from '@/features/shared/components/ui/Button';
import { Input } from '@/features/shared/components/ui/Input';
import { Label } from '@/features/shared/components/ui/Label';
import { Modal } from '@/features/shared/components/ui/Modal';
import { Select } from '@/features/shared/components/ui/Select';

interface ProductFormModalProps {
  open: boolean;
  onClose: () => void;
  categories: CategoryRow[];
  product: ProductWithStock | null;
}

const unitShortLabels: Record<ProductUnit, { title: string; subtitle: string }> = {
  kg: { title: 'kg', subtitle: 'Quilo' },
  l: { title: 'L', subtitle: 'Litro' },
  unidade: { title: 'Unidade', subtitle: 'Item individual' },
};

function ProductFormBody({
  categories,
  product,
  onClose,
}: {
  categories: CategoryRow[];
  product: ProductWithStock | null;
  onClose: () => void;
}) {
  const isEditing = Boolean(product);
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [unitSuggestedNote, setUnitSuggestedNote] = useState<string | null>(null);

  const activeCategories = categories.filter(
    (category) => category.active || category.id === product?.category_id,
  );

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: product
      ? {
          name: product.product_name,
          category_id: product.category_id,
          unit: product.unit,
          tracks_expiry: product.tracks_expiry,
          alert_threshold:
            product.alert_threshold === null ? '' : formatNumberInput(product.alert_threshold, 3),
        }
      : {
          name: '',
          category_id: '',
          unit: 'kg',
          tracks_expiry: false,
          alert_threshold: '',
        },
  });

  const selectedCategoryId = useWatch({ control, name: 'category_id' });
  const selectedUnit = useWatch({ control, name: 'unit' });
  const tracksExpiry = useWatch({ control, name: 'tracks_expiry' });

  const selectedCategory = categories.find((item) => item.id === selectedCategoryId);

  const handleCategoryChange = (nextCategoryId: string) => {
    setValue('category_id', nextCategoryId, { shouldValidate: true });
    if (!isEditing) {
      const category = categories.find((item) => item.id === nextCategoryId);
      const suggested = category ? suggestUnitForCategory(category.name) : null;
      if (suggested) {
        setValue('unit', suggested, { shouldValidate: true });
        setUnitSuggestedNote(
          'Sugerimos "Litro (L)" para a categoria Bebidas. Você pode alterar se quiser.',
        );
      } else {
        setUnitSuggestedNote(null);
      }
    }
  };

  const onSubmit = async (values: ProductFormValues) => {
    setSubmitError(null);
    const parsedThreshold = values.alert_threshold.trim()
      ? parseDecimalInput(values.alert_threshold)
      : null;

    const payload = {
      name: values.name,
      category_id: values.category_id,
      unit: values.unit,
      tracks_expiry: values.tracks_expiry,
      alert_threshold: parsedThreshold,
    };

    try {
      if (product) {
        await updateProduct.mutateAsync({ id: product.product_id, input: payload });
      } else {
        await createProduct.mutateAsync(payload);
      }
      onClose();
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'Não foi possível salvar o produto.',
      );
    }
  };

  const isPending = createProduct.isPending || updateProduct.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {submitError && (
        <Alert variant="destructive" role="alert">
          {submitError}
        </Alert>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="product-name">Nome do produto</Label>
        <Input
          id="product-name"
          placeholder="Ex.: Queijo Mussarela"
          disabled={isPending}
          aria-invalid={Boolean(errors.name)}
          {...register('name')}
        />
        {errors.name && (
          <p className="text-sm font-medium text-destructive" role="alert">
            {errors.name.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="product-category">Categoria</Label>
        <Select
          id="product-category"
          disabled={isPending}
          aria-invalid={Boolean(errors.category_id)}
          value={selectedCategoryId}
          onChange={(event) => handleCategoryChange(event.target.value)}
        >
          <option value="">Escolha uma categoria</option>
          {activeCategories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
              {!category.active ? ' (inativa)' : ''}
            </option>
          ))}
        </Select>
        {errors.category_id && (
          <p className="text-sm font-medium text-destructive" role="alert">
            {errors.category_id.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label id="product-unit-label">Unidade de medida</Label>
        <div
          role="radiogroup"
          aria-labelledby="product-unit-label"
          className="grid grid-cols-3 gap-2"
        >
          {PRODUCT_UNITS.map((unitOption) => {
            const selected = selectedUnit === unitOption;
            return (
              <button
                key={unitOption}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={isPending}
                onClick={() => {
                  setValue('unit', unitOption, { shouldValidate: true });
                  setUnitSuggestedNote(null);
                }}
                className={cn(
                  'flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  selected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:bg-muted',
                )}
              >
                <span className="text-base font-bold leading-tight">
                  {unitShortLabels[unitOption].title}
                </span>
                <span
                  className={cn(
                    'text-[11px] leading-tight',
                    selected ? 'text-primary-foreground/90' : 'text-muted-foreground',
                  )}
                >
                  {unitShortLabels[unitOption].subtitle}
                </span>
              </button>
            );
          })}
        </div>
        {selectedUnit === 'unidade' && (
          <p className="text-xs text-muted-foreground">
            Para itens vendidos ou usados individualmente (ex.: garrafas, latas, embalagens).
          </p>
        )}
        {unitSuggestedNote && (
          <p className="text-xs font-medium text-primary">{unitSuggestedNote}</p>
        )}
        {errors.unit && (
          <p className="text-sm font-medium text-destructive" role="alert">
            {errors.unit.message}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-border bg-muted/40 p-3.5">
        <label
          htmlFor="product-tracks-expiry"
          className="flex min-h-11 cursor-pointer items-center justify-between gap-3"
        >
          <div>
            <p className="text-sm font-semibold text-foreground">Tem validade?</p>
            <p className="text-xs text-muted-foreground">
              Se marcar, toda entrada pedirá a data de validade.
            </p>
          </div>
          <input
            id="product-tracks-expiry"
            type="checkbox"
            className="h-5 w-5 shrink-0 accent-primary"
            checked={tracksExpiry}
            disabled={isPending}
            onChange={(event) =>
              setValue('tracks_expiry', event.target.checked, { shouldValidate: true })
            }
          />
        </label>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="product-alert-threshold">
          Avisar quando tiver menos de ({formatUnitLabel(selectedUnit)}) — opcional
        </Label>
        <Input
          id="product-alert-threshold"
          inputMode="decimal"
          placeholder="Ex.: 5"
          disabled={isPending}
          aria-invalid={Boolean(errors.alert_threshold)}
          {...register('alert_threshold')}
        />
        {selectedCategory?.default_alert_threshold !== null &&
        selectedCategory?.default_alert_threshold !== undefined ? (
          <p className="text-xs text-muted-foreground">
            Se deixar em branco, usará o padrão da categoria {selectedCategory.name} (
            {formatNumberInput(Number(selectedCategory.default_alert_threshold), 3)}{' '}
            {formatUnitLabel(selectedUnit)}).
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Se deixar em branco, este produto não gerará aviso de estoque baixo.
          </p>
        )}
        {errors.alert_threshold && (
          <p className="text-sm font-medium text-destructive" role="alert">
            {errors.alert_threshold.message}
          </p>
        )}
      </div>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose} disabled={isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Cadastrar produto'}
        </Button>
      </div>
    </form>
  );
}

export function ProductFormModal({ open, onClose, categories, product }: ProductFormModalProps) {
  const isEditing = Boolean(product);
  const formKey = open ? (product?.product_id ?? 'new') : 'closed';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Editar produto' : 'Novo produto'}
      description="Preencha os dados básicos para controlar o estoque deste item."
    >
      {open && (
        <ProductFormBody
          key={formKey}
          categories={categories}
          product={product}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
