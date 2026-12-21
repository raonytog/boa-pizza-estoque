import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { AuthContext } from '@/features/auth/hooks/useAuth';
import { ThemeProvider } from '@/features/shared/theme/ThemeProvider';

function renderLogin(signInMock = vi.fn().mockResolvedValue(undefined)) {
  return {
    signInMock,
    ...render(
      <ThemeProvider>
        <AuthContext.Provider
          value={{
            session: null,
            user: null,
            isLoading: false,
            isRecoveryMode: false,
            signIn: signInMock,
            signOut: vi.fn().mockResolvedValue(undefined),
            clearRecoveryMode: vi.fn(),
          }}
        >
          <MemoryRouter initialEntries={['/login']}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/" element={<div>Área privada inicial</div>} />
              <Route path="/esqueci-senha" element={<div>Recuperação de senha</div>} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </ThemeProvider>,
    ),
  };
}

describe('LoginPage', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('não exibe opção de criar conta ou cadastro público', () => {
    renderLogin();
    expect(screen.queryByText(/criar conta/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/cadastre-se/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /esqueci minha senha/i })).toBeInTheDocument();
  });

  it('permite mostrar e ocultar a senha digitada', async () => {
    const user = userEvent.setup();
    renderLogin();

    const passwordInput = screen.getByLabelText('Senha');
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Mostrar senha' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: 'Ocultar senha' }));
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('exibe erros de validação em português quando campos são inválidos', async () => {
    const user = userEvent.setup();
    const { signInMock } = renderLogin();

    await user.type(screen.getByLabelText('E-mail'), 'nao-e-email');
    await user.type(screen.getByLabelText('Senha'), '12345');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Digite um e-mail válido.')).toBeInTheDocument();
    expect(screen.getByText('A senha deve ter pelo menos 10 caracteres.')).toBeInTheDocument();
    expect(signInMock).not.toHaveBeenCalled();
  });

  it('realiza login e redireciona para a área privada', async () => {
    const user = userEvent.setup();
    const { signInMock } = renderLogin();

    await user.type(screen.getByLabelText('E-mail'), 'admin@example.com');
    await user.type(screen.getByLabelText('Senha'), 'senha-forte-123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => {
      expect(signInMock).toHaveBeenCalledWith('admin@example.com', 'senha-forte-123');
    });
    expect(await screen.findByText('Área privada inicial')).toBeInTheDocument();
  });

  it('bloqueia temporariamente após 5 tentativas falhas', async () => {
    const user = userEvent.setup();
    const signInMock = vi.fn().mockRejectedValue(new Error('E-mail ou senha incorretos.'));
    renderLogin(signInMock);

    await user.type(screen.getByLabelText('E-mail'), 'admin@example.com');
    await user.type(screen.getByLabelText('Senha'), 'senha-errada-123');

    const submitButton = screen.getByRole('button', { name: 'Entrar' });
    for (let i = 0; i < 5; i++) {
      await user.click(submitButton);
    }

    expect(await screen.findByText(/Muitas tentativas seguidas/i)).toBeInTheDocument();
    expect(submitButton).toBeDisabled();
  });
});
