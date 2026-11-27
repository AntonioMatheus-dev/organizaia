import { request } from './client';
import type {
  ChatResponse,
  GenerateResponse,
  GenerationParams,
  Intent,
  MessageResponse,
  Task,
} from '../types';

export const aiApi = {
  chat: (message: string, conversationId?: string) =>
    request<ChatResponse>({
      method: 'post',
      url: '/ai/chat',
      data: { message, ...(conversationId ? { conversationId } : {}) },
    }),
  sendMessage: (conversationId: string, message: string) =>
    request<ChatResponse>({
      method: 'post',
      url: `/conversations/${conversationId}/messages`,
      data: { message },
    }),
  classify: (message: string) =>
    request<{ intent: Intent; confidence: number }>({
      method: 'post',
      url: '/ai/classify-request',
      data: { message },
    }),
  generate: (params: GenerationParams) =>
    request<GenerateResponse>({ method: 'post', url: '/ai/generate-content', data: params }),
  confirmTask: (token: string) =>
    request<Task>({ method: 'post', url: '/ai/confirm-task', data: { token } }),
  updateDraft: (id: string, content: string) =>
    request<MessageResponse>({ method: 'patch', url: `/generated-content/${id}`, data: { content } }),
};
