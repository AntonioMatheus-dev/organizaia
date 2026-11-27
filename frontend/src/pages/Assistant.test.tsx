import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { aiApi } from '../api/ai';
import { conversationsApi } from '../api/conversations';
import { AuthProvider } from '../context/AuthContext';
import type { ChatResponse } from '../types';
import { Assistant } from './Assistant';

vi.mock('../api/ai', () => ({
  aiApi: { chat: vi.fn(), sendMessage: vi.fn(), classify: vi.fn(), generate: vi.fn(), confirmTask: vi.fn(), updateDraft: vi.fn() },
}));
vi.mock('../api/conversations', () => ({
  conversationsApi: { create: vi.fn(), list: vi.fn().mockResolvedValue([]), get: vi.fn(), remove: vi.fn() },
}));
vi.mock('../api/auth', () => ({
  authApi: { me: vi.fn().mockResolvedValue(null), login: vi.fn(), register: vi.fn(), updateProfile: vi.fn(), changePassword: vi.fn(), forgotPassword: vi.fn(), resetPassword: vi.fn() },
}));

const chatResponse: ChatResponse = {
  conversationId: 'conv-1',
  message: { id: 'm1', role: 'ASSISTANT', content: 'Confirme a tarefa.', createdAt: '2026-11-27T12:00:00.000Z' },
  intent: 'CRIAR_TAREFA',
  preview: {
    intent: 'CRIAR_TAREFA',
    task: { title: 'Entregar relatório', priority: 'ALTA' },
    confirmationToken: 'token-confirmacao',
  },
};

describe('Assistant', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(conversationsApi.list).mockResolvedValue([]);
  });

  it('mostra prévia e cria a tarefa somente após confirmação', async () => {
    vi.mocked(aiApi.chat).mockResolvedValue(chatResponse);
    vi.mocked(aiApi.confirmTask).mockResolvedValue({
      id: 'task-1', userId: 'u1', title: 'Entregar relatório', description: null, category: null,
      priority: 'ALTA', status: 'PENDENTE', dueDate: null, completedAt: null,
      createdAt: '', updatedAt: '', isOverdue: false,
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <Assistant />
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('Mensagem para o assistente'), {
      target: { value: 'Crie uma tarefa para entregar o relatório' },
    });
    fireEvent.click(screen.getByLabelText('Enviar mensagem'));

    expect(await screen.findByText('Prévia da tarefa — confirme para salvar')).toBeInTheDocument();
    expect(aiApi.confirmTask).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar criação' }));
    await waitFor(() => expect(aiApi.confirmTask).toHaveBeenCalledWith('token-confirmacao'));
    expect(await screen.findByText(/Tarefa criada com sucesso/)).toBeInTheDocument();
  });

  it('exibe erro quando a IA não está configurada', async () => {
    vi.mocked(aiApi.chat).mockRejectedValue(new Error('Integração com IA não configurada. Defina GEMINI_API_KEY no ambiente do backend.'));

    render(
      <MemoryRouter>
        <AuthProvider>
          <Assistant />
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('Mensagem para o assistente'), { target: { value: 'Olá' } });
    fireEvent.click(screen.getByLabelText('Enviar mensagem'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Integração com IA não configurada');
  });
});
