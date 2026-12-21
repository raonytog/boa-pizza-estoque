import { z } from 'zod';
import { parseDecimalInput } from '@/features/shared/lib/format';
import type { Enums } from '@/features/shared/types/database.types';

export type MovementReason = Enums<'movement_reason'>;

export const MOVEMENT_REASONS: MovementReason[] = ['uso', 'vencimento_descarte', 'outro'];

export function formatMovementReason(reason: MovementReason): string {
  if (reason === 'uso') return 'Uso na cozinha';
  if (reason === 'vencimento_descarte') return 'Vencimento / descarte';
  return 'Outro';
}

export function formatMovementReasonShort(reason: MovementReason): string {
  if (reason === 'uso') return 'Uso';
  if (reason === 'vencimento_descarte') return 'Vencimento/descarte';
  return 'Outro';
}

export const exitFormSchema = z.object({
  product_id: z.string().trim().min(1, 'Escolha um produto.'),
  quantity: z
    .string()
    .trim()
    .min(1, 'Informe a quantidade da baixa.')
    .superRefine((value, ctx) => {
      const parsed = parseDecimalInput(value);
      if (parsed === null || parsed <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'A quantidade deve ser maior que zero.',
        });
      }
    }),
  reason: z.enum(['uso', 'vencimento_descarte', 'outro'], {
    message: 'Escolha o motivo da baixa.',
  }),
  note: z.string().trim().max(500, 'A observação pode ter no máximo 500 caracteres.'),
});

export type ExitFormValues = z.infer<typeof exitFormSchema>;
