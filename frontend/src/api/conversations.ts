import { request } from './client';
import type { Conversation, MessageResponse } from '../types';

export const conversationsApi = {
  create: (title?: string) =>
    request<Conversation>({ method: 'post', url: '/conversations', data: { title } }),
  list: () => request<Conversation[]>({ method: 'get', url: '/conversations' }),
  get: (id: string) => request<Conversation>({ method: 'get', url: `/conversations/${id}` }),
  remove: (id: string) =>
    request<MessageResponse & { id: string }>({ method: 'delete', url: `/conversations/${id}` }),
};
