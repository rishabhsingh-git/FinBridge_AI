'use client';

import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { ApiResponse, LoginResponse } from '@fin-bridge/types';
import { config } from './config';
import { useAuthStore } from './auth-store';

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const { refreshToken, setSession, clearSession, user } = useAuthStore.getState();
  if (!refreshToken) return null;

  try {
    const res = await axios.post<{ ok: true; data: LoginResponse }>(
      `${config.apiBaseUrl}/v1/auth/refresh`,
      { refreshToken },
      { headers: { 'Content-Type': 'application/json' } },
    );
    const data = res.data.data;
    setSession({
      user: data.user ?? user!,
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    return data.accessToken;
  } catch {
    clearSession();
    return null;
  }
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: `${config.apiBaseUrl}/v1`,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use((req) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    req.headers.Authorization = `Bearer ${token}`;
  }
  return req;
});

apiClient.interceptors.response.use(
  (res) => res,
  async (error: AxiosError<ApiResponse<unknown>>) => {
    const original = error.config as RetryableConfig | undefined;
    if (!original || original._retry) return Promise.reject(error);

    const isAuthEndpoint =
      original.url?.includes('/auth/login') ||
      original.url?.includes('/auth/refresh');
    if (error.response?.status === 401 && !isAuthEndpoint) {
      original._retry = true;
      refreshInFlight ||= refreshAccessToken().finally(() => {
        refreshInFlight = null;
      });
      const newToken = await refreshInFlight;
      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(original);
      }
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

export async function apiGet<T>(path: string): Promise<T> {
  const res = await apiClient.get<{ ok: true; data: T }>(path);
  return res.data.data;
}

export async function apiPost<T, B = unknown>(path: string, body?: B): Promise<T> {
  const res = await apiClient.post<{ ok: true; data: T }>(path, body);
  return res.data.data;
}

export async function apiPatch<T, B = unknown>(path: string, body?: B): Promise<T> {
  const res = await apiClient.patch<{ ok: true; data: T }>(path, body);
  return res.data.data;
}

export async function apiDelete<T>(path: string): Promise<T> {
  const res = await apiClient.delete<{ ok: true; data: T }>(path);
  return res.data.data;
}

export function extractApiError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as ApiResponse<unknown> | undefined;
    if (data && !data.ok) return data.error.message;
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong';
}
