import { request } from './client';
import type { AuthResponse, MessageResponse, User } from '../types';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  token: string;
  password: string;
}

export interface UpdateProfileInput {
  name?: string;
  email?: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export const authApi = {
  register: (data: RegisterInput) =>
    request<AuthResponse>({ method: 'post', url: '/auth/register', data }),
  login: (data: LoginInput) =>
    request<AuthResponse>({ method: 'post', url: '/auth/login', data }),
  me: () => request<User>({ method: 'get', url: '/auth/me' }),
  updateProfile: (data: UpdateProfileInput) =>
    request<User>({ method: 'patch', url: '/users/me', data }),
  changePassword: (data: ChangePasswordInput) =>
    request<MessageResponse>({ method: 'patch', url: '/users/me/password', data }),
  forgotPassword: (data: ForgotPasswordInput) =>
    request<MessageResponse>({ method: 'post', url: '/auth/forgot-password', data }),
  resetPassword: (data: ResetPasswordInput) =>
    request<MessageResponse>({ method: 'post', url: '/auth/reset-password', data }),
};
