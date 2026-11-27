import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tasksApi } from '../api/tasks';
import { AuthProvider } from '../context/AuthContext';
import type { DashboardData } from '../types';
import { Dashboard } from './Dashboard';

vi.mock('../api/tasks', () => ({
  tasksApi: { dashboard: vi.fn(), list: vi.fn(), create: vi.fn(), update: vi.fn(), updateStatus: vi.fn(), updatePriority: vi.fn(), remove: vi.fn(), get: vi.fn() },
}));

vi.mock('../api/auth', () => ({
  authApi: { me: vi.fn().mockResolvedValue(null), login: vi.fn(), register: vi.fn(), updateProfile: vi.fn(), changePassword: vi.fn(), forgotPassword: vi.fn(), resetPassword: vi.fn() },
}));

const data: DashboardData = {
  total: 7,
  pending: 3,
  inProgress: 2,
  completed: 2,
  overdue: 1,
  upcoming: [],
  recent: [],
  weeklyProductivity: Array.from({ length: 7 }, (_, i) => ({ date: `2026-11-${20 + i}`, completed: i % 2 })),
};

describe('Dashboard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('exibe indicadores calculados pela API', async () => {
    vi.mocked(tasksApi.dashboard).mockResolvedValue(data);

    render(
      <MemoryRouter>
        <AuthProvider>
          <Dashboard />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Total de tarefas')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('Atrasadas')).toBeInTheDocument();
    expect(screen.getByText('Produtividade nos últimos 7 dias')).toBeInTheDocument();
    expect(tasksApi.dashboard).toHaveBeenCalledTimes(1);
  });
});
