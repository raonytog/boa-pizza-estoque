import { describe, expect, it, vi } from 'vitest';

const updateUserMock = vi.fn();
const insertMock = vi.fn();
const fromMock = vi.fn<(table: string) => { insert: typeof insertMock }>(() => ({
  insert: insertMock,
}));

vi.mock('@/features/shared/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      updateUser: (...args: unknown[]) => updateUserMock(...args),
    },
    from: (table: string) => fromMock(table),
  },
}));

import { updateUserPassword } from '@/features/auth/services/authService';

describe('updateUserPassword', () => {
  it('registra evento PASSWORD_CHANGE em audit_log sem gravar a senha', async () => {
    updateUserMock.mockResolvedValue({
      data: { user: { id: 'user-admin-1' } },
      error: null,
    });
    insertMock.mockResolvedValue({ error: null });

    await updateUserPassword('senha-super-secreta-99');

    expect(updateUserMock).toHaveBeenCalledWith({ password: 'senha-super-secreta-99' });
    expect(fromMock).toHaveBeenCalledWith('audit_log');
    expect(insertMock).toHaveBeenCalledWith({
      user_id: 'user-admin-1',
      action: 'PASSWORD_CHANGE',
      table_name: 'auth.users',
      record_id: 'user-admin-1',
      old_data: null,
      new_data: { event: 'password_updated' },
    });

    const serialized = JSON.stringify(insertMock.mock.calls[0]);
    expect(serialized).not.toContain('senha-super-secreta-99');
  });
});
