import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { documentsApi } from '../api/documents';
import { AuthProvider } from '../context/AuthContext';
import type { DocumentSummaryResponse } from '../types';
import { Documents } from './Documents';

vi.mock('../api/documents', () => ({
  documentsApi: {
    summarize: vi.fn(),
    list: vi.fn().mockResolvedValue([]),
    get: vi.fn(),
    remove: vi.fn(),
    createTask: vi.fn(),
  },
}));
vi.mock('../api/auth', () => ({
  authApi: { me: vi.fn().mockResolvedValue(null), login: vi.fn(), register: vi.fn(), updateProfile: vi.fn(), changePassword: vi.fn(), forgotPassword: vi.fn(), resetPassword: vi.fn() },
}));

const analysis: DocumentSummaryResponse = {
  id: 'doc-1',
  userId: 'u1',
  originalName: 'ata.txt',
  mimeType: 'text/plain',
  fileSize: 100,
  summary: 'Resumo da reunião.',
  status: 'CONCLUIDO',
  createdAt: '2026-11-27T12:00:00.000Z',
  analysis: {
    resumo: 'Resumo da reunião.',
    principaisInformacoes: ['Pauta: relatório'],
    datasPrazos: ['Sexta-feira'],
    acoesNecessarias: ['Enviar o relatório'],
  },
};

describe('Documents', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(documentsApi.list).mockResolvedValue([]);
  });

  it('envia arquivo, apresenta as seções e cria tarefa a partir de uma ação', async () => {
    vi.mocked(documentsApi.summarize).mockResolvedValue(analysis);
    vi.mocked(documentsApi.createTask).mockResolvedValue({
      id: 'task-1', userId: 'u1', title: 'Enviar o relatório', description: null, category: null,
      priority: 'MEDIA', status: 'PENDENTE', dueDate: null, completedAt: null,
      createdAt: '', updatedAt: '', isOverdue: false,
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <Documents />
        </AuthProvider>
      </MemoryRouter>,
    );

    const input = screen.getByLabelText('Arquivo PDF ou TXT');
    const file = new File(['Ata da reunião'], 'ata.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Analisar documento' }));

    expect(await screen.findByText('Resumo da reunião.')).toBeInTheDocument();
    expect(screen.getByText('Sexta-feira')).toBeInTheDocument();
    expect(screen.getByText('Pauta: relatório')).toBeInTheDocument();
    expect(documentsApi.summarize).toHaveBeenCalledWith(file);

    fireEvent.click(screen.getByRole('button', { name: 'Criar tarefa' }));
    await waitFor(() => expect(documentsApi.createTask).toHaveBeenCalledWith('doc-1', 'Enviar o relatório'));
  });

  it('exibe erro de formato retornado pela API', async () => {
    vi.mocked(documentsApi.summarize).mockRejectedValue(new Error('Formato não aceito. Envie um arquivo PDF ou TXT.'));

    render(
      <MemoryRouter>
        <AuthProvider>
          <Documents />
        </AuthProvider>
      </MemoryRouter>,
    );

    const file = new File(['x'], 'virus.exe', { type: 'application/octet-stream' });
    fireEvent.change(screen.getByLabelText('Arquivo PDF ou TXT'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Analisar documento' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Formato não aceito');
  });
});
