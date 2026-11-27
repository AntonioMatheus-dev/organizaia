import { request } from './client';
import type { DashboardData, MessageResponse, Task, TaskInput, TaskList, TaskQuery } from '../types';

export const tasksApi = {
  list: (query: TaskQuery = {}) =>
    request<TaskList>({ method: 'get', url: '/tasks', params: query }),
  get: (id: string) => request<Task>({ method: 'get', url: `/tasks/${id}` }),
  create: (data: TaskInput) => request<Task>({ method: 'post', url: '/tasks', data }),
  update: (id: string, data: Partial<TaskInput>) =>
    request<Task>({ method: 'patch', url: `/tasks/${id}`, data }),
  updateStatus: (id: string, status: Task['status']) =>
    request<Task>({ method: 'patch', url: `/tasks/${id}/status`, data: { status } }),
  updatePriority: (id: string, priority: Task['priority']) =>
    request<Task>({ method: 'patch', url: `/tasks/${id}/priority`, data: { priority } }),
  remove: (id: string) =>
    request<MessageResponse & { id: string }>({ method: 'delete', url: `/tasks/${id}` }),
  dashboard: () => request<DashboardData>({ method: 'get', url: '/tasks/stats' }),
};
