import { request } from './client';
import type { GeneratedDraft, MessageResponse } from '../types';

export const generatedContentApi = {
  list: () => request<GeneratedDraft[]>({ method: 'get', url: '/generated-content' }),
  get: (id: string) => request<GeneratedDraft>({ method: 'get', url: `/generated-content/${id}` }),
  remove: (id: string) =>
    request<MessageResponse & { id: string }>({ method: 'delete', url: `/generated-content/${id}` }),
};
