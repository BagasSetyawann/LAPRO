import { useState } from 'react';
import { useActivities, useMapPoints, useUsers } from '../api/hooks';
import { AdminLayout } from '../components/AdminLayout';
import { LeafletMap } from '../components/LeafletMap';
import { PhotoDetailModal } from '../components/PhotoDetailModal';
import { VerificationStatus } from '../types/api';

export function MapPage() {
  const [activityId, setActivityId] = useState('');
  const [userId, setUserId] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus | ''>('');
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);

  const { data: activitiesRes } = useActivities({ page: 1 });
  const { data: workers } = useUsers({ role: 'field_worker' });
  const { data: points, isLoading } = useMapPoints({
    activityId: activityId || undefined,
    userId: userId || undefined,
    verificationStatus: verificationStatus || undefined,
  });

  return (
    <AdminLayout
      title="Peta Sebaran Dokumentasi"
      subtitle="Sebaran titik GPS dokumentasi lapangan (Leaflet + OpenStreetMap) Satker 7208."
    >
      <div className="space-y-4">
        <div className="bg-white border border-[#d4dad6] rounded-xl p-4 flex flex-wrap gap-3 items-center justify-between text-xs">
          <div className="flex flex-wrap gap-3">
            <select
              value={activityId}
              onChange={(e) => setActivityId(e.target.value)}
              className="rounded-lg border border-[#d4dad6] px-3 py-2 bg-white"
            >
              <option value="">Semua Kegiatan</option>
              {activitiesRes?.data.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.activityCode} — {a.name}
                </option>
              ))}
            </select>
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="rounded-lg border border-[#d4dad6] px-3 py-2 bg-white"
            >
              <option value="">Semua Petugas</option>
              {workers?.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <select
              value={verificationStatus}
              onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus | '')}
              className="rounded-lg border border-[#d4dad6] px-3 py-2 bg-white"
            >
              <option value="">Semua Status</option>
              <option value="pending">Menunggu Periksa</option>
              <option value="accepted">Diterima</option>
              <option value="rejected">Ditolak</option>
            </select>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-[#424a45]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16a34a]" /> Diterima
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#d97706]" /> Pending
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#dc2626]" /> Ditolak
            </span>
            <span className="font-mono-tabular font-semibold text-[#141a17]">
              {points?.length ?? 0} titik
            </span>
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 bg-white border border-[#d4dad6] rounded-xl text-xs text-[#424a45]">
            Memuat koordinat peta...
          </div>
        ) : (
          <LeafletMap points={points ?? []} onSelectPhoto={(id) => setSelectedPhotoId(id)} />
        )}
      </div>

      <PhotoDetailModal photoId={selectedPhotoId} onClose={() => setSelectedPhotoId(null)} />
    </AdminLayout>
  );
}
