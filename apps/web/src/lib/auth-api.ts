'use client';

import type {
  AuthUser,
  LoginRequest,
  LoginResponse,
} from '@fin-bridge/types';
import { apiGet, apiPost } from './api-client';

export const authApi = {
  login: (body: LoginRequest) => apiPost<LoginResponse, LoginRequest>('/auth/login', body),
  me: () => apiGet<AuthUser>('/auth/me'),
  logout: (refreshToken: string) =>
    apiPost<{ success: boolean }>('/auth/logout', { refreshToken }),
};
