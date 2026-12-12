export type UserRole = 'field_worker' | 'admin_kabupaten';
export type ActivityStatus = 'draft' | 'active' | 'closed' | 'cancelled';
export type UploadStatus = 'initiated' | 'uploaded' | 'failed';
export type VerificationStatus = 'pending' | 'accepted' | 'rejected';

export interface AuthUser {
  id: string;
  googleEmail: string;
  name: string;
  role: UserRole;
  mitraId: string | null;
  honorSheetName: string | null;
  satkerCode: string;
  satkerName: string;
  isActive: boolean;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
  error?: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

export interface DashboardData {
  kpis: {
    totalActivities: number;
    activeActivities: number;
    totalRegisteredWorkers: number;
    assignedWorkers: number;
    totalUploadedPhotos: number;
    pendingReviewPhotos: number;
    acceptedPhotos: number;
    rejectedPhotos: number;
  };
  recentPhotos: Array<{
    id: string;
    activityCode: string;
    activityName: string;
    workerName: string;
    mitraId: string | null;
    capturedAt: string;
    latitude: number;
    longitude: number;
    gpsAccuracy: number;
    verificationStatus: VerificationStatus;
    thumbnailUrl: string;
  }>;
  activities: Array<{
    id: string;
    activityCode: string;
    name: string;
    status: ActivityStatus;
    startDate: string;
    endDate: string;
    workerCount: number;
    photoCount: number;
  }>;
}

export interface AssignedWorkerSummary {
  id: string;
  name: string;
  googleEmail: string;
  mitraId: string | null;
  isActive: boolean;
}

export interface ActivityItem {
  id: string;
  activityCode: string;
  name: string;
  description: string | null;
  startDate: string;
  endDate: string;
  satkerCode: string;
  status: ActivityStatus;
  photoCount: number;
  workerCount: number;
  assignedWorkers: AssignedWorkerSummary[];
}

export interface ManagedUser {
  id: string;
  googleEmail: string;
  username: string | null;
  hasPassword: boolean;
  googleSubBound: boolean;
  name: string;
  role: UserRole;
  mitraId: string | null;
  honorSheetName: string | null;
  satkerCode: string;
  isActive: boolean;
  createdAt: string;
  activeAssignmentsCount: number;
  uploadedPhotosCount: number;
}

export interface PhotoReviewItem {
  id: string;
  status: VerificationStatus;
  notes: string | null;
  reviewedAt: string;
  reviewer: {
    id: string;
    name: string;
    googleEmail?: string;
  };
}

export interface AdminPhotoItem {
  id: string;
  userId: string;
  activityId: string;
  latitude: number;
  longitude: number;
  gpsAccuracy: number;
  capturedAt: string;
  serverReceivedAt: string | null;
  deviceTimezone: string;
  deviceIdentifier: string;
  fileHash: string;
  fileSize: number;
  mimeType: string;
  uploadStatus: UploadStatus;
  verificationStatus: VerificationStatus;
  metadata: Record<string, unknown>;
  originalUrl: string | null;
  watermarkedUrl: string | null;
  thumbnailUrl: string | null;
  user: {
    id: string;
    name: string;
    googleEmail: string;
    mitraId: string | null;
  };
  activity: {
    id: string;
    activityCode: string;
    name: string;
  };
  reviews: PhotoReviewItem[];
}

export interface MapPoint {
  id: string;
  latitude: number;
  longitude: number;
  gpsAccuracy: number;
  capturedAt: string;
  verificationStatus: VerificationStatus;
  workerName: string;
  mitraId: string | null;
  activityId: string;
  activityCode: string;
  activityName: string;
  thumbnailUrl: string;
}

export interface ReportSummary {
  satkerCode: string;
  satkerName: string;
  generatedAt: string;
  statusTotals: {
    total: number;
    pending: number;
    accepted: number;
    rejected: number;
  };
  byActivity: Array<{
    activityId: string;
    activityCode: string;
    activityName: string;
    status: ActivityStatus;
    startDate: string;
    endDate: string;
    assignedWorkers: number;
    totalPhotos: number;
    pending: number;
    accepted: number;
    rejected: number;
  }>;
  byWorker: Array<{
    userId: string;
    mitraId: string | null;
    name: string;
    email: string;
    isActive: boolean;
    totalPhotos: number;
    pending: number;
    accepted: number;
    rejected: number;
  }>;
  recentRows: Array<{
    id: string;
    activityCode: string;
    activityName: string;
    workerName: string;
    mitraId: string | null;
    capturedAt: string;
    latitude: number;
    longitude: number;
    gpsAccuracy: number;
    verificationStatus: VerificationStatus;
    lastReviewNote: string | null;
  }>;
}

export interface HonorariumActivityItem {
  name: string;
  volume: number;
  nominal: number;
  honorPerActivity: number;
}

export interface HonorariumConfigData {
  satkerCode: string;
  publishedSheetBaseUrl: string;
  monthlyLimit: number;
  activeYear: number;
  monthGids: Record<string, string>;
}

export interface AdminHonorariumMitraItem {
  nama: string;
  email: string | null;
  totalHonor: number;
  totalKegiatan: number;
  status: 'AMAN' | 'MELEBIHI';
  remainingQuota: number;
  excessAmount: number;
  activities: HonorariumActivityItem[];
  linkedUser: {
    id: string;
    name: string;
    googleEmail: string;
    mitraId: string | null;
    honorSheetName: string | null;
  } | null;
}

export interface AdminHonorariumSummary {
  totalMitra: number;
  activeMitra: number;
  totalBudget: number;
  averageHonor: number;
  exceedingCount: number;
  safeCount: number;
  linkedAccountCount: number;
  emailColumnCount: number;
}

export interface SyncHonorariumUsersResult {
  month: string;
  totalWithEmail: number;
  createdCount: number;
  linkedCount: number;
  alreadySyncedCount: number;
  skippedCount: number;
  activitiesCreated: number;
  activitiesExisting: number;
  assignmentsCreated: number;
  assignmentsExisting: number;
}

export interface AdminHonorariumResponse {
  month: string;
  year: number;
  monthlyLimit: number;
  isFutureMonth: boolean;
  availableMonths: Array<{ key: string; isFuture: boolean }>;
  summary: AdminHonorariumSummary;
  items: AdminHonorariumMitraItem[];
  sheetError: string | null;
}
