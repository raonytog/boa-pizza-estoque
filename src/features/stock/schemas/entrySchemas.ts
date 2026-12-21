import { z } from 'zod';
import { parseDecimalInput } from '@/features/shared/lib/format';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function createEntrySchema(tracksExpiry: boolean) {
  return z.object({
    product_id: z.string().trim().min(1, 'Escolha um produto.'),
    quantity: z
      .string()
      .trim()
      .min(1, 'Informe a quantidade comprada.')
      .superRefine((value, ctx) => {
        const parsed = parseDecimalInput(value);
        if (parsed === null || parsed <= 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'A quantidade deve ser maior que zero.',
          });
        }
      }),
    total_cost: z
      .string()
      .trim()
      .min(1, 'Informe o valor total pago ou o preço por unidade.')
      .superRefine((value, ctx) => {
        const parsed = parseDecimalInput(value);
        if (parsed === null || parsed < 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Informe um valor válido (zero ou maior).',
          });
        }
      }),
    unit_cost: z
      .string()
      .trim()
      .min(1, 'Informe o preço por unidade ou o valor total pago.')
      .superRefine((value, ctx) => {
        const parsed = parseDecimalInput(value);
        if (parsed === null || parsed < 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Informe um preço válido (zero ou maior).',
          });
        }
      }),
    purchased_at: z
      .string()
      .trim()
      .regex(ISO_DATE_REGEX, 'Informe uma data de compra válida.'),
    expires_at: z
      .string()
      .trim()
      .superRefine((value, ctx) => {
        if (tracksExpiry && !value) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Data de validade é obrigatória para este produto.',
          });
          return;
        }
        if (value && !ISO_DATE_REGEX.test(value)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Informe uma data de validade válida.',
          });
        }
      }),
    note: z.string().trim().max(500, 'A observação pode ter no máximo 500 caracteres.'),
  });
}

export type EntryFormValues = z.infer<ReturnType<typeof createEntrySchema>>;
