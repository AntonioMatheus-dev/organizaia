import { request } from './client';
import type { DocumentRecord, DocumentSummaryResponse, MessageResponse, Task } from '../types';

export const documentsApi = {
  summarize: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<DocumentSummaryResponse>({
      method: 'post',
      url: '/documents/summarize',
      data: formData,
    });
  },
  list: () => request<DocumentRecord[]>({ method: 'get', url: '/documents' }),
  get: (id: string) => request<DocumentRecord>({ method: 'get', url: `/documents/${id}` }),
  remove: (id: string) =>
    request<MessageResponse & { id: string }>({ method: 'delete', url: `/documents/${id}` }),
  createTask: (id: string, action: string) =>
    request<Task>({ method: 'post', url: `/documents/${id}/actions`, data: { action } }),
};
