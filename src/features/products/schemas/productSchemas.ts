import { z } from 'zod';
import { parseDecimalInput, type ProductUnit } from '@/features/shared/lib/format';

export const PRODUCT_UNITS: ProductUnit[] = ['kg', 'l', 'unidade'];

export function suggestUnitForCategory(categoryName: string): ProductUnit | null {
  const normalized = categoryName.trim().toLowerCase();
  if (normalized === 'bebidas' || normalized.includes('bebida')) {
    return 'l';
  }
  return null;
}

const optionalThresholdSchema = z
  .string()
  .trim()
  .superRefine((value, ctx) => {
    if (!value) return;
    const parsed = parseDecimalInput(value);
    if (parsed === null || parsed < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Informe um número maior ou igual a zero.',
      });
    }
  });

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Informe o nome da categoria.')
    .max(100, 'O nome pode ter no máximo 100 caracteres.'),
  default_alert_threshold: optionalThresholdSchema,
});

export type CategoryFormValues = z.infer<typeof categorySchema>;

export const productSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Informe o nome do produto.')
    .max(120, 'O nome pode ter no máximo 120 caracteres.'),
  category_id: z.string().trim().min(1, 'Escolha uma categoria.'),
  unit: z.enum(['kg', 'l', 'unidade'], {
    message: 'Escolha a unidade do produto.',
  }),
  tracks_expiry: z.boolean(),
  alert_threshold: optionalThresholdSchema,
});

export type ProductFormValues = z.infer<typeof productSchema>;
