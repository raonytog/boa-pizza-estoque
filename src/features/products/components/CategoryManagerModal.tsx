import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Power } from 'lucide-react';
import {
  categorySchema,
  type CategoryFormValues,
} from '@/features/products/schemas/productSchemas';
import {
  useCreateCategory,
  useToggleCategoryActive,
  useUpdateCategory,
} from '@/features/products/hooks/useProducts';
import type { CategoryRow } from '@/features/products/services/productsService';
import { formatNumberInput, parseDecimalInput } from '@/features/shared/lib/format';
import { Alert } from '@/features/shared/components/ui/Alert';
import { Badge } from '@/features/shared/components/ui/Badge';
import { Button } from '@/features/shared/components/ui/Button';
import { ConfirmDialog } from '@/features/shared/components/ui/ConfirmDialog';
import { Input } from '@/features/shared/components/ui/Input';
import { Label } from '@/features/shared/components/ui/Label';
import { Modal } from '@/features/shared/components/ui/Modal';

interface CategoryManagerModalProps {
  open: boolean;
  onClose: () => void;
  categories: CategoryRow[];
}

export function CategoryManagerModal({ open, onClose, categories }: CategoryManagerModalProps) {
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const toggleActive = useToggleCategoryActive();

  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<CategoryRow | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: '', default_alert_threshold: '' },
  });

  const handleClose = () => {
    setEditing(null);
    setFeedbackError(null);
    reset({ name: '', default_alert_threshold: '' });
    onClose();
  };

  const startEdit = (category: CategoryRow) => {
    setEditing(category);
    setFeedbackError(null);
    reset({
      name: category.name,
      default_alert_threshold:
        category.default_alert_threshold === null
          ? ''
          : formatNumberInput(Number(category.default_alert_threshold), 3),
    });
  };

  const cancelEdit = () => {
    setEditing(null);
    setFeedbackError(null);
    reset({ name: '', default_alert_threshold: '' });
  };

  const onSubmit = async (values: CategoryFormValues) => {
    setFeedbackError(null);
    const parsedThreshold = values.default_alert_threshold.trim()
      ? parseDecimalInput(values.default_alert_threshold)
      : null;

    const payload = {
      name: values.name,
      default_alert_threshold: parsedThreshold,
    };

    try {
      if (editing) {
        await updateCategory.mutateAsync({ id: editing.id, input: payload });
        setEditing(null);
      } else {
        await createCategory.mutateAsync(payload);
      }
      reset({ name: '', default_alert_threshold: '' });
    } catch (error) {
      setFeedbackError(
        error instanceof Error ? error.message : 'Não foi possível salvar a categoria.',
      );
    }
  };

  const handleConfirmToggle = async () => {
    if (!confirmTarget) return;
    setFeedbackError(null);
    try {
      await toggleActive.mutateAsync({
        id: confirmTarget.id,
        active: !confirmTarget.active,
      });
      setConfirmTarget(null);
    } catch (error) {
      setFeedbackError(
        error instanceof Error ? error.message : 'Não foi possível alterar a categoria.',
      );
      setConfirmTarget(null);
    }
  };

  const isSaving = createCategory.isPending || updateCategory.isPending;

  return (
    <>
      <Modal
        open={open}
        onClose={handleClose}
        title="Categorias"
        description="Organize seus produtos e defina um limite padrão de estoque baixo."
      >
        <div className="space-y-5">
          {feedbackError && (
            <Alert variant="destructive" role="alert">
              {feedbackError}
            </Alert>
          )}

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-3 rounded-xl border border-border bg-muted/35 p-3.5"
            noValidate
          >
            <p className="text-sm font-bold text-foreground">
              {editing ? `Editando: ${editing.name}` : 'Nova categoria'}
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="category-name">Nome da categoria</Label>
              <Input
                id="category-name"
                placeholder="Ex.: Bebidas"
                disabled={isSaving}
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
              <Label htmlFor="category-threshold">Limite padrão de alerta (opcional)</Label>
              <Input
                id="category-threshold"
                inputMode="decimal"
                placeholder="Ex.: 5"
                disabled={isSaving}
                aria-invalid={Boolean(errors.default_alert_threshold)}
                {...register('default_alert_threshold')}
              />
              {errors.default_alert_threshold && (
                <p className="text-sm font-medium text-destructive" role="alert">
                  {errors.default_alert_threshold.message}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={isSaving}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isSaving ? 'Salvando...' : editing ? 'Salvar categoria' : 'Adicionar categoria'}
                </span>
              </Button>
              {editing && (
                <Button variant="outline" size="sm" onClick={cancelEdit} disabled={isSaving}>
                  Cancelar edição
                </Button>
              )}
            </div>
          </form>

          <div className="space-y-2">
            {categories.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                Nenhuma categoria cadastrada ainda.
              </p>
            ) : (
              categories.map((category) => (
                <div
                  key={category.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold text-foreground">{category.name}</p>
                      {!category.active && <Badge variant="muted">Inativa</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {category.default_alert_threshold !== null
                        ? `Alerta padrão: ${formatNumberInput(Number(category.default_alert_threshold), 3)}`
                        : 'Sem alerta padrão'}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => startEdit(category)}
                      aria-label={`Editar categoria ${category.name}`}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setConfirmTarget(category)}
                      aria-label={
                        category.active
                          ? `Desativar categoria ${category.name}`
                          : `Reativar categoria ${category.name}`
                      }
                    >
                      <Power className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmToggle}
        title={confirmTarget?.active ? 'Desativar categoria?' : 'Reativar categoria?'}
        description={
          confirmTarget?.active
            ? `A categoria "${confirmTarget.name}" não aparecerá em novos produtos, mas os produtos já cadastrados continuam no histórico.`
            : `A categoria "${confirmTarget?.name ?? ''}" voltará a aparecer no cadastro de produtos.`
        }
        confirmLabel={confirmTarget?.active ? 'Desativar' : 'Reativar'}
        variant={confirmTarget?.active ? 'destructive' : 'default'}
        isPending={toggleActive.isPending}
      />
    </>
  );
}
