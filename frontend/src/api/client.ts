import axios, { AxiosError, AxiosRequestConfig } from 'axios';

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3001',
  timeout: 15000,
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('organizaia:token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string | string[] }>) => {
    const url = error.config?.url ?? '';
    if (error.response?.status === 401 && !url.includes('/auth/login')) {
      localStorage.removeItem('organizaia:token');
    }

    const raw = error.response?.data?.message;
    const message = Array.isArray(raw)
      ? raw.join(', ')
      : raw ?? 'Não foi possível comunicar com o servidor. Tente novamente.';
    return Promise.reject(new ApiError(message, error.response?.status));
  },
);

export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await client.request<T>(config);
  const payload = response.data as unknown as { success?: boolean; data?: T };
  return (payload && payload.success ? (payload.data as T) : response.data) as unknown as T;
}

export function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Erro inesperado';
}
