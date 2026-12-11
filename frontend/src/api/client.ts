import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '../stores/authStore';
import { ApiEnvelope, AuthUser } from '../types/api';

<<<<<<< HEAD
function normalizeApiBaseUrl(raw?: string): string {
  const clean = (raw || 'https://lapro7208.vercel.app/api/v1').trim().replace(/\/+$/, '');
  return clean.endsWith('/api/v1') ? clean : `${clean}/api/v1`;
}

export const API_BASE_URL = normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
=======
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://lapro7208.vercel.app';
>>>>>>> bc25d1894f7f6b3d78deba22c073caf0f18460ca

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiEnvelope<unknown>>) => {
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/')
    ) {
      originalRequest._retry = true;
      const refreshToken = useAuthStore.getState().refreshToken;
      if (!refreshToken) {
        useAuthStore.getState().clearSession();
        return Promise.reject(error);
      }

      if (!refreshPromise) {
        refreshPromise = axios
          .post<ApiEnvelope<{ accessToken: string; refreshToken: string; user: AuthUser }>>(
            `${API_BASE_URL}/auth/refresh`,
            { refreshToken },
          )
          .then((res) => {
            const data = res.data.data;
            useAuthStore.getState().setSession(data);
            return data.accessToken;
          })
          .catch(() => {
            useAuthStore.getState().clearSession();
            return null;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const newToken = await refreshPromise;
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      }
    }

    return Promise.reject(error);
  },
);

export function extractErrorMessage(err: unknown): string {
  if (axios.isAxiosError<ApiEnvelope<unknown>>(err)) {
    const serverMsg = err.response?.data?.error?.message;
    if (serverMsg) return serverMsg;
    if (err.message) return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'Terjadi kesalahan saat menghubungi server';
}
