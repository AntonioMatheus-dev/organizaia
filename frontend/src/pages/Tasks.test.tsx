import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tasksApi } from '../api/tasks';
import type { Task, TaskList } from '../types';
import { Tasks } from './Tasks';

vi.mock('../api/tasks', () => ({
  tasksApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateStatus: vi.fn(),
    updatePriority: vi.fn(),
    remove: vi.fn(),
    get: vi.fn(),
    dashboard: vi.fn(),
  },
}));

const task: Task = {
  id: 'task-1',
  userId: 'user-1',
  title: 'Entregar relatório',
  description: 'Relatório de novembro',
  category: 'Relatórios',
  priority: 'ALTA',
  status: 'PENDENTE',
  dueDate: '2026-12-01T17:00:00.000Z',
  completedAt: null,
  createdAt: '2026-11-27T10:00:00.000Z',
  updatedAt: '2026-11-27T10:00:00.000Z',
  isOverdue: false,
};

const list: TaskList = { items: [task], total: 1, page: 1, limit: 10, totalPages: 1 };

describe('Tasks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(tasksApi.list).mockResolvedValue(list);
  });

  it('carrega e exibe as tarefas retornadas pela API', async () => {
    render(
      <MemoryRouter>
        <Tasks />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Entregar relatório')).toBeInTheDocument();
    expect(screen.getByText('Relatório de novembro')).toBeInTheDocument();
    expect(tasksApi.list).toHaveBeenCalled();
  });

  it('exibe estado vazio quando não há tarefas', async () => {
    vi.mocked(tasksApi.list).mockResolvedValue({ ...list, items: [], total: 0, totalPages: 0 });

    render(
      <MemoryRouter>
        <Tasks />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Nenhuma tarefa encontrada')).toBeInTheDocument();
  });

  it('cria uma tarefa pelo formulário', async () => {
    vi.mocked(tasksApi.create).mockResolvedValue(task);

    render(
      <MemoryRouter>
        <Tasks />
      </MemoryRouter>,
    );
    await screen.findByText('Entregar relatório');

    fireEvent.click(screen.getByRole('button', { name: 'Nova tarefa' }));
    const form = await screen.findByRole('form', { name: 'Formulário de tarefa' });
    fireEvent.change(screen.getByPlaceholderText('O que precisa ser feito?'), {
      target: { value: 'Nova tarefa criada' },
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Criar tarefa' }));

    await waitFor(() =>
      expect(tasksApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Nova tarefa criada', priority: 'MEDIA', status: 'PENDENTE' }),
      ),
    );
  });
});
