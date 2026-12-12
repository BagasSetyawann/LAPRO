import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../stores/authStore';
import {
  ActivityItem,
  ActivityStatus,
  AdminHonorariumResponse,
  AdminPhotoItem,
  ApiEnvelope,
  AuthUser,
  DashboardData,
  HonorariumConfigData,
  ManagedUser,
  MapPoint,
  ReportSummary,
  SyncHonorariumUsersResult,
  UploadStatus,
  UserRole,
  VerificationStatus,
} from '../types/api';
import { apiClient } from './client';

export interface AuthConfigResponse {
  devLoginEnabled: boolean;
  googleClientId: string;
  accounts: Array<{
    id: string;
    googleEmail: string;
    name: string;
    role: UserRole;
    satkerCode: string;
    mitraId: string | null;
  }>;
}

export function useAuthConfig() {
  return useQuery({
    queryKey: ['auth-config'],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<AuthConfigResponse>>('/auth/config');
      return res.data.data;
    },
  });
}

export function useGoogleLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: async (idToken: string) => {
      const res = await apiClient.post<
        ApiEnvelope<{ accessToken: string; refreshToken: string; user: AuthUser }>
      >('/auth/google', {
        idToken,
        platform: 'web',
        deviceIdentifier: 'web-admin-browser',
        deviceName: navigator.userAgent.slice(0, 120),
      });
      return res.data.data;
    },
    onSuccess: (data) => {
      setSession(data);
    },
  });
}

export function useDevLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: async (email: string) => {
      const res = await apiClient.post<
        ApiEnvelope<{ accessToken: string; refreshToken: string; user: AuthUser }>
      >('/auth/dev-login', {
        email,
        platform: 'web',
        deviceIdentifier: 'dev-web-browser',
        deviceName: 'Development Web Console',
      });
      return res.data.data;
    },
    onSuccess: (data) => {
      setSession(data);
    },
  });
}

export function useLogout() {
  const clearSession = useAuthStore((s) => s.clearSession);
  return useMutation({
    mutationFn: async () => {
      await apiClient.post('/auth/logout');
    },
    onSettled: () => {
      clearSession();
    },
  });
}

export function useDashboard() {
  return useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<DashboardData>>('/admin/dashboard');
      return res.data.data;
    },
  });
}

export function useActivities(filters: { status?: ActivityStatus; search?: string; page?: number }) {
  return useQuery({
    queryKey: ['admin-activities', filters],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<ActivityItem[]>>('/admin/activities', {
        params: filters,
      });
      return res.data;
    },
  });
}

export function useCreateActivity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      activityCode: string;
      name: string;
      description?: string;
      startDate: string;
      endDate: string;
      status: ActivityStatus;
    }) => {
      const res = await apiClient.post<ApiEnvelope<ActivityItem>>('/admin/activities', payload);
      return res.data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-activities'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
  });
}

export function useUpdateActivity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<{
        activityCode: string;
        name: string;
        description: string;
        startDate: string;
        endDate: string;
        status: ActivityStatus;
      }>;
    }) => {
      const res = await apiClient.put<ApiEnvelope<ActivityItem>>(
        `/admin/activities/${id}`,
        payload,
      );
      return res.data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-activities'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
  });
}

export function useAssignWorkers() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      activityId,
      userIds,
      revokeUserIds,
    }: {
      activityId: string;
      userIds: string[];
      revokeUserIds: string[];
    }) => {
      const res = await apiClient.post<ApiEnvelope<ActivityItem>>(
        `/admin/activities/${activityId}/assignments`,
        { userIds, revokeUserIds },
      );
      return res.data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-activities'] });
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
  });
}

export function useUsers(filters: { role?: UserRole; search?: string }) {
  return useQuery({
    queryKey: ['admin-users', filters],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<ManagedUser[]>>('/admin/users', {
        params: { ...filters, limit: 100 },
      });
      return res.data.data;
    },
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      googleEmail: string;
      name: string;
      role: UserRole;
      mitraId?: string;
      honorSheetName?: string;
      username?: string;
      password?: string;
      isActive: boolean;
    }) => {
      const res = await apiClient.post<ApiEnvelope<ManagedUser>>('/admin/users', payload);
      return res.data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      void qc.invalidateQueries({ queryKey: ['admin-honorarium'] });
    },
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<{
        name: string;
        mitraId: string | null;
        honorSheetName: string | null;
        username: string | null;
        password: string;
        isActive: boolean;
        role: UserRole;
      }>;
    }) => {
      const res = await apiClient.patch<ApiEnvelope<ManagedUser>>(`/admin/users/${id}`, payload);
      return res.data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      void qc.invalidateQueries({ queryKey: ['admin-honorarium'] });
    },
  });
}

export interface PhotoFilters {
  activityId?: string;
  userId?: string;
  dateFrom?: string;
  dateTo?: string;
  uploadStatus?: UploadStatus;
  verificationStatus?: VerificationStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export function useAdminPhotos(filters: PhotoFilters) {
  return useQuery({
    queryKey: ['admin-photos', filters],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<AdminPhotoItem[]>>('/admin/photos', {
        params: filters,
      });
      return res.data;
    },
  });
}

export function useAdminPhotoDetail(photoId: string | null) {
  return useQuery({
    queryKey: ['admin-photo-detail', photoId],
    enabled: Boolean(photoId),
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<AdminPhotoItem>>(`/admin/photos/${photoId}`);
      return res.data.data;
    },
  });
}

export function useReviewPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      photoId,
      status,
      notes,
    }: {
      photoId: string;
      status: 'accepted' | 'rejected';
      notes?: string;
    }) => {
      const res = await apiClient.post<ApiEnvelope<unknown>>(`/admin/photos/${photoId}/review`, {
        status,
        notes,
      });
      return res.data.data;
    },
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ['admin-photos'] });
      void qc.invalidateQueries({ queryKey: ['admin-photo-detail', vars.photoId] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      void qc.invalidateQueries({ queryKey: ['admin-map-points'] });
      void qc.invalidateQueries({ queryKey: ['admin-reports'] });
    },
  });
}

export function useMapPoints(filters: {
  activityId?: string;
  userId?: string;
  verificationStatus?: VerificationStatus;
}) {
  return useQuery({
    queryKey: ['admin-map-points', filters],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<MapPoint[]>>('/admin/map/points', {
        params: filters,
      });
      return res.data.data;
    },
  });
}

export function useReports(filters: {
  activityId?: string;
  userId?: string;
  verificationStatus?: VerificationStatus;
  dateFrom?: string;
  dateTo?: string;
  month?: string;
}) {
  return useQuery({
    queryKey: ['admin-reports', filters],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<ReportSummary>>('/admin/reports', {
        params: { ...filters, format: 'json' },
      });
      return res.data.data;
    },
  });
}

export function useAdminHonorarium(month?: string, refreshTick = 0) {
  return useQuery({
    queryKey: ['admin-honorarium', month || 'default', refreshTick],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<AdminHonorariumResponse>>('/admin/honorarium', {
        params: {
          ...(month ? { month } : {}),
          ...(refreshTick > 0 ? { refresh: 'true' } : {}),
        },
      });
      return res.data.data;
    },
  });
}

export function useHonorariumConfig() {
  return useQuery({
    queryKey: ['admin-honorarium-config'],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<HonorariumConfigData>>('/admin/honorarium/config');
      return res.data.data;
    },
  });
}

export function useUpdateHonorariumConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      publishedSheetBaseUrl: string;
      monthlyLimit: number;
      activeYear: number;
    }) => {
      const res = await apiClient.put<ApiEnvelope<HonorariumConfigData>>(
        '/admin/honorarium/config',
        payload,
      );
      return res.data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-honorarium-config'] });
      void qc.invalidateQueries({ queryKey: ['admin-honorarium'] });
    },
  });
}

export function useSyncHonorariumUsers() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { month?: string }) => {
      const res = await apiClient.post<ApiEnvelope<SyncHonorariumUsersResult>>(
        '/admin/honorarium/sync-users',
        payload,
      );
      return res.data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-honorarium'] });
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
      void qc.invalidateQueries({ queryKey: ['admin-activities'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
  });
}
