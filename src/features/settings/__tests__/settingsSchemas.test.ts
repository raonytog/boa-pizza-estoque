import { describe, expect, it } from 'vitest';
import { expirySettingsSchema } from '@/features/settings/schemas/settingsSchemas';

describe('expirySettingsSchema', () => {
  it('aceita inteiros entre 1 e 365 dias', () => {
    expect(expirySettingsSchema.safeParse({ expiry_alert_days: '1' }).success).toBe(true);
    expect(expirySettingsSchema.safeParse({ expiry_alert_days: '7' }).success).toBe(true);
    expect(expirySettingsSchema.safeParse({ expiry_alert_days: '365' }).success).toBe(true);
  });

  it('rejeita zero, negativo, decimal ou acima de 365', () => {
    expect(expirySettingsSchema.safeParse({ expiry_alert_days: '0' }).success).toBe(false);
    expect(expirySettingsSchema.safeParse({ expiry_alert_days: '-5' }).success).toBe(false);
    expect(expirySettingsSchema.safeParse({ expiry_alert_days: '7.5' }).success).toBe(false);
    expect(expirySettingsSchema.safeParse({ expiry_alert_days: '400' }).success).toBe(false);
  });
});
