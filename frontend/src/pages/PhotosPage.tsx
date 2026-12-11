import { useState } from 'react';
import { useActivities, useAdminPhotos, useUsers } from '../api/hooks';
import { AdminLayout } from '../components/AdminLayout';
import { PhotoDetailModal } from '../components/PhotoDetailModal';
import { VerificationBadge } from '../components/StatusBadge';
import { UploadStatus, VerificationStatus } from '../types/api';

export function PhotosPage() {
  const [activityId, setActivityId] = useState('');
  const [userId, setUserId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [uploadStatus, setUploadStatus] = useState<UploadStatus | ''>('');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus | ''>('');
  const [page, setPage] = useState(1);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);

  const { data: activitiesRes } = useActivities({ page: 1 });
  const { data: workers } = useUsers({ role: 'field_worker' });
  const { data: photosRes, isLoading } = useAdminPhotos({
    activityId: activityId || undefined,
    userId: userId || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    uploadStatus: uploadStatus || undefined,
    verificationStatus: verificationStatus || undefined,
    page,
    limit: 12,
  });

  const totalPages = photosRes?.meta?.totalPages ?? 1;

  return (
    <AdminLayout
      title="Galeri Dokumentasi"
      subtitle="Telusuri dokumentasi lapangan dengan filter server-side, perbandingan foto asli vs watermark, dan metadata GPS."
    >
      <div className="space-y-4">
        <div className="bg-white border border-[#d4dad6] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <select
            value={activityId}
            onChange={(e) => {
              setActivityId(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2 bg-white"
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
            onChange={(e) => {
              setUserId(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2 bg-white"
          >
            <option value="">Semua Petugas</option>
            {workers?.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Dari tanggal"
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="Sampai tanggal"
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2"
          />

          <select
            value={uploadStatus}
            onChange={(e) => {
              setUploadStatus(e.target.value as UploadStatus | '');
              setPage(1);
            }}
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2 bg-white"
          >
            <option value="">Semua Status Upload</option>
            <option value="uploaded">Tersinkron</option>
            <option value="initiated">Inisiasi</option>
            <option value="failed">Gagal</option>
          </select>

          <select
            value={verificationStatus}
            onChange={(e) => {
              setVerificationStatus(e.target.value as VerificationStatus | '');
              setPage(1);
            }}
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2 bg-white"
          >
            <option value="">Semua Pemeriksaan</option>
            <option value="pending">Menunggu Periksa</option>
            <option value="accepted">Diterima</option>
            <option value="rejected">Ditolak</option>
          </select>
        </div>

        {isLoading ? (
          <div className="p-8 bg-white border border-[#d4dad6] rounded-xl text-xs text-[#424a45]">
            Memuat dokumentasi...
          </div>
        ) : photosRes?.data.length === 0 ? (
          <div className="p-8 bg-white border border-[#d4dad6] rounded-xl text-xs text-[#424a45] text-center">
            Tidak ada dokumentasi yang cocok dengan kriteria filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {photosRes?.data.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPhotoId(p.id)}
                className="text-left bg-white border border-[#d4dad6] rounded-xl overflow-hidden hover:border-[#0066a1] transition-colors flex flex-col"
              >
                <div className="h-44 bg-[#eceee9] overflow-hidden">
                  {p.thumbnailUrl ? (
                    <img
                      src={p.thumbnailUrl}
                      alt={p.activity.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#424a45]">
                      Belum diunggah
                    </div>
                  )}
                </div>
                <div className="p-4 space-y-1.5 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono-tabular font-semibold text-[#0066a1]">
                      {p.activity.activityCode}
                    </span>
                    <VerificationBadge status={p.verificationStatus} />
                  </div>
                  <div className="text-xs font-semibold text-[#141a17] truncate">
                    {p.user.name}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#424a45]">
                    {new Date(p.capturedAt).toLocaleString('id-ID')}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#424a45]">
                    {p.latitude.toFixed(5)}, {p.longitude.toFixed(5)} (±{p.gpsAccuracy.toFixed(1)}m)
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between bg-white border border-[#d4dad6] rounded-xl px-4 py-3 text-xs">
            <span>
              Halaman {page} dari {totalPages} ({photosRes?.meta?.total ?? 0} item)
            </span>
            <div className="space-x-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1 rounded border border-[#d4dad6] disabled:opacity-50"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 rounded border border-[#d4dad6] disabled:opacity-50"
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>

      <PhotoDetailModal photoId={selectedPhotoId} onClose={() => setSelectedPhotoId(null)} />
    </AdminLayout>
  );
}
