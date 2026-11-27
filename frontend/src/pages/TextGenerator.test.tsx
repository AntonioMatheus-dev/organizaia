import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { aiApi } from '../api/ai';
import { generatedContentApi } from '../api/generated-content';
import { AuthProvider } from '../context/AuthContext';
import { TextGenerator } from './TextGenerator';

vi.mock('../api/ai', () => ({
  aiApi: { chat: vi.fn(), sendMessage: vi.fn(), classify: vi.fn(), generate: vi.fn(), confirmTask: vi.fn(), updateDraft: vi.fn() },
}));
vi.mock('../api/generated-content', () => ({
  generatedContentApi: { list: vi.fn().mockResolvedValue([]), get: vi.fn(), remove: vi.fn() },
}));
vi.mock('../api/auth', () => ({
  authApi: { me: vi.fn().mockResolvedValue(null), login: vi.fn(), register: vi.fn(), updateProfile: vi.fn(), changePassword: vi.fn(), forgotPassword: vi.fn(), resetPassword: vi.fn() },
}));

const draft = {
  id: 'draft-1',
  title: 'Informações sobre reunião',
  type: 'EMAIL_PROFISSIONAL' as const,
  content: 'Prezados, segue o texto gerado.',
  status: 'RASCUNHO' as const,
  createdAt: '2026-11-27T12:00:00.000Z',
  updatedAt: '2026-11-27T12:00:00.000Z',
};

describe('TextGenerator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(generatedContentApi.list).mockResolvedValue([]);
  });

  it('gera um rascunho e salva o texto editado', async () => {
    vi.mocked(aiApi.generate).mockResolvedValue({ content: draft.content, draft });
    vi.mocked(aiApi.updateDraft).mockResolvedValue({ message: 'Rascunho atualizado com sucesso.' });

    render(
      <MemoryRouter>
        <AuthProvider>
          <TextGenerator />
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('Assunto'), { target: { value: 'Informações sobre reunião' } });
    fireEvent.change(screen.getByLabelText('Objetivo da mensagem'), { target: { value: 'Pedir confirmação' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gerar texto' }));

    const textarea = await screen.findByLabelText('Texto gerado');
    expect(textarea).toHaveValue(draft.content);

    fireEvent.change(textarea, { target: { value: 'Texto revisado pelo usuario.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() =>
      expect(aiApi.updateDraft).toHaveBeenCalledWith('draft-1', 'Texto revisado pelo usuario.'),
    );
  });
});
