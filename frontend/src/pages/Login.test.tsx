import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '../api/auth';
import { AuthProvider } from '../context/AuthContext';
import { Login } from './Login';

const navigateMock = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock };
});

vi.mock('../api/auth', () => ({
  authApi: {
    login: vi.fn(),
    me: vi.fn(),
    register: vi.fn(),
    updateProfile: vi.fn(),
    changePassword: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
  },
}));

describe('Login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('autentica o usuário e navega para o dashboard', async () => {
    vi.mocked(authApi.login).mockResolvedValue({
      user: { id: '1', name: 'Maria', email: 'maria@email.com', createdAt: '', updatedAt: '' },
      accessToken: 'token',
      tokenType: 'Bearer',
      expiresIn: '1d',
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'maria@email.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'Senha@123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(authApi.login).toHaveBeenCalledWith({ email: 'maria@email.com', password: 'Senha@123' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/'));
    expect(localStorage.getItem('organizaia:token')).toBe('token');
  });

  it('exibe mensagem de erro quando as credenciais falham', async () => {
    vi.mocked(authApi.login).mockRejectedValue(new Error('E-mail ou senha inválidos'));

    render(
      <MemoryRouter>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'maria@email.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'errada' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha inválidos');
    expect(navigateMock).not.toHaveBeenCalled();
  });
});
