import { ActivityStatus, UploadStatus, VerificationStatus } from '../types/api';

const VERIFICATION_STYLES: Record<VerificationStatus, { label: string; cls: string }> = {
  pending: {
    label: 'Menunggu Periksa',
    cls: 'bg-[#fef3c7] text-[#92400e] border-[#f59e0b]/40',
  },
  accepted: {
    label: 'Diterima',
    cls: 'bg-[#dcfce7] text-[#14532d] border-[#22c55e]/40',
  },
  rejected: {
    label: 'Ditolak',
    cls: 'bg-[#fee2e2] text-[#7f1d1d] border-[#ef4444]/40',
  },
};

const ACTIVITY_STYLES: Record<ActivityStatus, { label: string; cls: string }> = {
  draft: {
    label: 'Draf',
    cls: 'bg-[#eceee9] text-[#374151] border-[#d4dad6]',
  },
  active: {
    label: 'Aktif',
    cls: 'bg-[#dbeafe] text-[#004c7a] border-[#0066a1]/30',
  },
  closed: {
    label: 'Ditutup',
    cls: 'bg-[#f3f4f6] text-[#374151] border-[#d1d5db]',
  },
  cancelled: {
    label: 'Dibatalkan',
    cls: 'bg-[#fee2e2] text-[#7f1d1d] border-[#ef4444]/40',
  },
};

const UPLOAD_STYLES: Record<UploadStatus, { label: string; cls: string }> = {
  initiated: {
    label: 'Inisiasi',
    cls: 'bg-[#fef3c7] text-[#92400e] border-[#f59e0b]/40',
  },
  uploaded: {
    label: 'Tersinkron',
    cls: 'bg-[#dcfce7] text-[#14532d] border-[#22c55e]/40',
  },
  failed: {
    label: 'Gagal',
    cls: 'bg-[#fee2e2] text-[#7f1d1d] border-[#ef4444]/40',
  },
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const cfg = VERIFICATION_STYLES[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function ActivityStatusBadge({ status }: { status: ActivityStatus }) {
  const cfg = ACTIVITY_STYLES[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function UploadStatusBadge({ status }: { status: UploadStatus }) {
  const cfg = UPLOAD_STYLES[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}
