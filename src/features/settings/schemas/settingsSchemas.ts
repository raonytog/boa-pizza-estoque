import { z } from 'zod';

export const expirySettingsSchema = z.object({
  expiry_alert_days: z
    .string()
    .trim()
    .min(1, 'Informe a quantidade de dias.')
    .superRefine((value, ctx) => {
      if (!/^\d+$/.test(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Informe um número inteiro de dias.',
        });
        return;
      }
      const num = Number(value);
      if (num < 1 || num > 365) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Escolha um valor entre 1 e 365 dias.',
        });
      }
    }),
});

export type ExpirySettingsFormValues = z.infer<typeof expirySettingsSchema>;
