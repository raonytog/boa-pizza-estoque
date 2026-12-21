import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Session, User } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '@/features/auth/components/ProtectedRoute';
import { AuthContext } from '@/features/auth/hooks/useAuth';
import { ThemeProvider } from '@/features/shared/theme/ThemeProvider';

function renderWithSession(session: Session | null) {
  const user = session?.user ?? null;
  return render(
    <ThemeProvider>
      <AuthContext.Provider
        value={{
          session,
          user,
          isLoading: false,
          isRecoveryMode: false,
          signIn: vi.fn().mockResolvedValue(undefined),
          signOut: vi.fn().mockResolvedValue(undefined),
          clearRecoveryMode: vi.fn(),
        }}
      >
        <MemoryRouter initialEntries={['/produtos']}>
          <Routes>
            <Route path="/login" element={<div>Tela de login</div>} />
            <Route
              path="/produtos"
              element={
                <ProtectedRoute>
                  <div>Conteúdo protegido de produtos</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </ThemeProvider>,
  );
}

describe('ProtectedRoute', () => {
  it('redireciona para /login quando não há sessão ativa', () => {
    renderWithSession(null);
    expect(screen.getByText('Tela de login')).toBeInTheDocument();
    expect(screen.queryByText('Conteúdo protegido de produtos')).not.toBeInTheDocument();
  });

  it('permite acesso quando há sessão válida e exibe navegação principal', () => {
    const fakeSession = {
      access_token: 'token',
      token_type: 'bearer',
      expires_in: 3600,
      refresh_token: 'refresh',
      user: { id: 'user-1', email: 'admin@example.com' } as User,
    } as Session;

    renderWithSession(fakeSession);
    expect(screen.getByText('Conteúdo protegido de produtos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair da conta' })).toBeInTheDocument();
  });
});
