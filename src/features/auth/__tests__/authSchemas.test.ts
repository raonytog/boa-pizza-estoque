import { describe, expect, it } from 'vitest';
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
} from '@/features/auth/schemas/authSchemas';

describe('authSchemas', () => {
  it('valida login com e-mail válido e senha com 10+ caracteres', () => {
    const result = loginSchema.safeParse({
      email: 'dono@example.com',
      password: 'senha-segura-123',
    });
    expect(result.success).toBe(true);
  });

  it('rejeita senha com menos de 10 caracteres no login', () => {
    const result = loginSchema.safeParse({
      email: 'dono@example.com',
      password: 'curta',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain('10 caracteres');
    }
  });

  it('rejeita e-mail inválido em esqueci minha senha', () => {
    const result = forgotPasswordSchema.safeParse({ email: 'invalido' });
    expect(result.success).toBe(false);
  });

  it('rejeita confirmação de senha diferente em redefinir senha', () => {
    const result = resetPasswordSchema.safeParse({
      password: 'nova-senha-123',
      confirmPassword: 'outra-senha-123',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe('As senhas não conferem.');
    }
  });
});
